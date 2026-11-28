import LiveAudioStream from '@fugood/react-native-audio-pcm-stream';
import { initWhisper, type WhisperContext } from 'whisper.rn/index';

import type { SpeechInput, SpeechInputEvents } from './types';

// Always-on speech input: microphone (16 kHz 16-bit PCM) → voice activity detection → Whisper → text.
// Ported from LocalScribe's web mic.js; the VAD is a simple energy gate over an adaptive noise floor,
// which copes with wind noise better than a fixed threshold.

const RATE = 16000;
const SILENCE_TO_END_MS = 800; // a pause this long ends a segment
const MIN_SPEECH_MS = 300; // ignore bumps and clicks
const MAX_SEGMENT_MS = 20000; // force a cut during long monologues
const PREROLL_MS = 300; // keep a little audio from before speech was detected

function decodeBase64(b64: string): Int16Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer, 0, bytes.length >> 1);
}

function rms(samples: Int16Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] / 32768;
    sum += s * s;
  }
  return Math.sqrt(sum / Math.max(1, samples.length));
}

function concat(chunks: Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

// Whisper invents text like "[BLANK_AUDIO]" or "(wind blowing)" for non-speech; drop those.
const cleanTranscript = (text: string) =>
  text
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export async function createWhisperInput(modelPath: string, events: SpeechInputEvents): Promise<SpeechInput> {
  const ctx: WhisperContext = await initWhisper({ filePath: modelPath, useGpu: true });

  let muted = false;
  let running = false;
  let listenerAttached = false;

  // ---- Transcription queue ----
  const queue: { audio: Int16Array; startAt: number; endAt: number }[] = [];
  let busy = false;

  async function processQueue() {
    if (busy || queue.length === 0) return;
    busy = true;
    const item = queue.shift()!;
    try {
      const { promise } = ctx.transcribeData(item.audio.buffer as ArrayBuffer, { language: 'en', maxThreads: 4 });
      const result = await promise;
      const text = cleanTranscript(result.result);
      if (text && !result.isAborted) events.onSegment({ text, startAt: item.startAt, endAt: item.endAt });
    } catch (e) {
      events.onStatus?.(`Transcription failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      busy = false;
      processQueue();
    }
  }

  // ---- Voice activity detection ----
  let noiseFloor = 0.005;
  let segment: Int16Array[] | null = null;
  let segmentStartAt = 0;
  let preroll: Int16Array[] = [];
  let speechMs = 0;
  let silenceMs = 0;

  function onChunk(b64: string) {
    if (!running || muted) return;
    const samples = decodeBase64(b64);
    if (!samples.length) return;
    const chunkMs = (samples.length / RATE) * 1000;
    const level = rms(samples);
    const isSpeech = level > Math.max(0.01, noiseFloor * 3);
    // Track background noise only between utterances, so the threshold adapts to wind and traffic.
    if (!isSpeech) noiseFloor = noiseFloor * 0.95 + level * 0.05;

    if (!segment) {
      preroll.push(samples);
      while (preroll.length * chunkMs > PREROLL_MS) preroll.shift();
      if (isSpeech) {
        segment = [...preroll];
        segmentStartAt = Date.now() - preroll.length * chunkMs;
        preroll = [];
        speechMs = chunkMs;
        silenceMs = 0;
      }
      return;
    }

    segment.push(samples);
    if (isSpeech) {
      speechMs += chunkMs;
      silenceMs = 0;
    } else {
      silenceMs += chunkMs;
    }

    if (silenceMs >= SILENCE_TO_END_MS || segment.length * chunkMs >= MAX_SEGMENT_MS) {
      if (speechMs >= MIN_SPEECH_MS) {
        queue.push({ audio: concat(segment), startAt: segmentStartAt, endAt: Date.now() - silenceMs });
        processQueue();
      }
      segment = null;
    }
  }

  async function stop() {
    if (!running) return;
    running = false;
    segment = null;
    preroll = [];
    await LiveAudioStream.stop();
  }

  return {
    async start() {
      if (running) return;
      // 128 ms chunks. The stream sets the audio session to play-and-record, routed to Bluetooth when connected.
      LiveAudioStream.init({ sampleRate: RATE, channels: 1, bitsPerSample: 16, audioSource: 6, bufferSize: 4096, wavFile: '' });
      if (!listenerAttached) {
        LiveAudioStream.on('data', onChunk);
        listenerAttached = true;
      }
      LiveAudioStream.start();
      running = true;
    },
    stop,
    setMuted(value) {
      muted = value;
      segment = null;
      preroll = [];
    },
    get hearing() {
      return segment !== null || busy || queue.length > 0;
    },
    async release() {
      await stop();
      queue.length = 0;
      await ctx.release();
    },
  };
}
