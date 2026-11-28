import { afterRide } from '@/agent/after-ride';
import { ClaudeAgent } from '@/agent/claude-agent';
import { Listener } from '@/agent/listener';
import { LocalAgent } from '@/agent/local-agent';
import { dropPin } from '@/agent/notebook';
import { TurnAborted, type RideAgent } from '@/agent/types';
import { LocalLlm } from '@/llm/local';
import { modelById } from '@/models/catalog';
import { isDownloaded, modelFile } from '@/models/files';
import { createWhisperInput } from '@/stt/whisper';
import type { SpeechInput, SpeechSegment } from '@/stt/types';
import { planIsEmpty, planStore } from '@/storage/plan';
import { createRide, saveRide } from '@/storage/rides';
import { getApiKey, settingsStore } from '@/storage/settings';
import { speak, stopSpeaking } from '@/tts/speaker';
import { currentRide, flushRide, IDLE, logEntry, patchSession, sessionStore, type Phase } from './live';
import { startSensors } from './sensors';

export { currentRide, useSession, type Phase } from './live';

// The ride session: microphone → transcript → (wake / mute / resume phrases) → listener → agent → voice.
// One at a time, owned by this module so it outlives screens and keeps running in the background.

const TICK_MS = 250;
const AWAKE_MS = 8000; // after a wake, how long to wait for the rider to start speaking
const FOLLOW_UP_MS = 6000; // after the agent replies, how long a follow-up is accepted without waking again

type Runtime = {
  input: SpeechInput | null;
  llm: LocalLlm | null;
  agent: RideAgent | null;
  listener: Listener;
  tick: ReturnType<typeof setInterval> | null;
  loading: boolean;
  muted: boolean;
  safety: string | null; // reason, while paused for safety
  turn: AbortController | null;
  deciding: boolean;
  speaking: number; // replies queued or playing
  awakeUntil: number;
  // What a safety pause interrupted, to pick up again on resume.
  interrupted: { utterance?: string; reply?: string } | null;
  replies: { words: Set<string>; start: number; end: number }[];
  sensors: { stop: () => Promise<void> } | null;
};

let rt: Runtime | null = null;

const settings = () => settingsStore.get();

function phase(): Phase {
  if (!rt) return 'idle';
  if (rt.loading) return 'loading';
  if (rt.muted) return 'muted';
  if (rt.safety) return 'safety';
  if (rt.turn) return 'thinking';
  if (rt.speaking > 0) return 'speaking';
  if (Date.now() < rt.awakeUntil) return 'awake';
  return 'listening';
}

const refresh = (extra: Partial<Parameters<typeof patchSession>[0]> = {}) => patchSession({ phase: phase(), ...extra });

const event = (text: string) => logEntry({ kind: 'event', at: Date.now(), text });

// ---- Phrases ----

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Index (in words) just after the phrase, or -1.
function phraseEnd(words: string[], phrase: string): number {
  const p = normalize(phrase).split(' ').filter(Boolean);
  if (!p.length) return -1;
  for (let i = 0; i + p.length <= words.length; i++) {
    if (p.every((w, j) => words[i + j] === w)) return i + p.length;
  }
  return -1;
}

// ---- Echo: the agent's own voice picked up by the microphone ----

const wordsOf = (text: string) => normalize(text).split(' ').filter(Boolean);

function isEcho(seg: SpeechSegment): boolean {
  const heard = wordsOf(seg.text);
  return (
    heard.length > 0 &&
    !!rt?.replies.some((r) => {
      if (seg.startAt > r.end + 1500 || seg.endAt < r.start - 500) return false;
      return heard.filter((w) => r.words.has(w)).length / heard.length >= 0.6;
    })
  );
}

// ---- Speaking ----

function say(text: string) {
  if (!rt || !text.trim()) return;
  if (rt.safety) {
    rt.interrupted = { ...rt.interrupted, reply: text };
    return;
  }
  const reply = { words: new Set(wordsOf(text)), start: Date.now(), end: Infinity };
  rt.replies.push(reply);
  if (rt.replies.length > 10) rt.replies.shift();
  rt.speaking++;
  refresh({ said: text });
  const s = settings();
  speak(text, { voice: s.voiceId, rate: s.speechRate }).finally(() => {
    reply.end = Date.now();
    if (!rt) return;
    rt.speaking = Math.max(0, rt.speaking - 1);
    refresh();
  });
}

// Short spoken cues ("Muted", "Yes?"), skipped when the rider asked for silence.
const cue = (text: string) => settings().chattiness !== 'silent' && say(text);

// ---- Agent turns ----

async function runTurn(utterance: string) {
  if (!rt) return;
  patchSession({ heard: '' });
  if (!rt.agent) {
    logEntry({ kind: 'agent', at: Date.now(), request: utterance, actions: ['(no agent available: transcribed only)'] });
    return;
  }
  const turn = new AbortController();
  rt.turn = turn;
  rt.awakeUntil = 0;
  refresh({ status: `${rt.agent.name} is working…` });
  try {
    const actions = await rt.agent.runTurn(utterance, {
      signal: turn.signal,
      chattiness: settings().chattiness,
      say,
      trace: (t) => patchSession({ status: t }),
    });
    logEntry({ kind: 'agent', at: Date.now(), request: utterance, actions });
    if (rt) rt.interrupted = null;
  } catch (e) {
    if (e instanceof TurnAborted || turn.signal.aborted) {
      if (rt?.safety) rt.interrupted = { ...rt.interrupted, utterance };
      event(`agent interrupted: "${utterance}"`);
    } else {
      const message = e instanceof Error ? e.message : String(e);
      event(`agent error: ${message}`);
      patchSession({ status: `Agent error: ${message}` });
      cue("Sorry, I couldn't do that. It's saved in the transcript.");
    }
  } finally {
    if (rt && rt.turn === turn) {
      rt.turn = null;
      // In wake mode a follow-up is accepted for a few seconds without waking again.
      if (settings().listenMode === 'wake' && !rt.safety) rt.awakeUntil = Date.now() + FOLLOW_UP_MS;
      refresh({ status: rt.safety ? rt.safety : 'Listening.' });
    }
  }
}

async function tick() {
  if (!rt || rt.deciding || rt.turn || rt.loading || rt.muted || rt.safety) return;
  if (rt.awakeUntil && Date.now() > rt.awakeUntil && sessionStore.get().phase === 'awake') refresh();
  if (rt.input?.hearing || rt.listener.pendingCount === 0) return;
  rt.deciding = true;
  try {
    if (await rt.listener.shouldAct()) await runTurn(rt.listener.take());
  } catch (e) {
    patchSession({ status: `Listener error: ${e instanceof Error ? e.message : e}` });
  } finally {
    if (rt) rt.deciding = false;
  }
}

function onSegment(seg: SpeechSegment) {
  if (!rt || rt.muted) return;
  const echo = isEcho(seg);
  logEntry({ kind: 'speech', text: seg.text, startAt: seg.startAt, endAt: seg.endAt, ...(echo ? { echo: true } : {}) });
  if (echo) return;

  const s = settings();
  const words = wordsOf(seg.text);

  if (phraseEnd(words, s.mutePhrase) >= 0) {
    setMuted(true);
    return;
  }
  if (rt.safety) {
    if (phraseEnd(words, s.resumePhrase) >= 0 || phraseEnd(words, s.wakePhrase) >= 0) resume();
    return;
  }

  let text = seg.text;
  const wakeEnd = phraseEnd(words, s.wakePhrase);
  if (wakeEnd >= 0) {
    rt.awakeUntil = Date.now() + AWAKE_MS;
    text = words.slice(wakeEnd).join(' ');
  }
  const awake = Date.now() < rt.awakeUntil;
  if (s.listenMode === 'wake' && !awake) {
    refresh();
    return;
  }
  if (text.trim()) {
    rt.listener.addWords(text, seg.startAt, seg.endAt);
    if (awake) rt.awakeUntil = Date.now() + AWAKE_MS;
  }
  refresh({ heard: rt.listener.pendingText });
}

// ---- Public controls ----

// Tap on the wheel, or the wake button / phrase.
export function wake(source: 'tap' | 'button' = 'tap') {
  if (!rt) return;
  if (rt.muted) return setMuted(false);
  if (rt.safety) return resume();
  rt.awakeUntil = Date.now() + AWAKE_MS;
  refresh({ status: 'Listening for a request…' });
  if (source === 'button') cue('Yes?');
}

export function setMuted(muted: boolean) {
  if (!rt || rt.muted === muted) return;
  if (muted) cue('Muted.');
  rt.muted = muted;
  rt.input?.setMuted(muted);
  rt.listener.clear();
  event(muted ? 'muted' : 'unmuted');
  refresh({ heard: '', status: muted ? 'Muted: nothing is being recorded.' : 'Listening.' });
  if (!muted) cue('Listening.');
}

export const toggleMute = () => rt && setMuted(!rt.muted);

// Sudden movement: stop talking and stop working until the rider says it is OK to continue.
export function safetyPause(reason: string) {
  if (!rt || rt.safety || rt.loading) return;
  rt.safety = reason;
  if (rt.speaking > 0) {
    const said = sessionStore.get().said;
    if (said) rt.interrupted = { ...rt.interrupted, reply: said };
  }
  stopSpeaking();
  rt.speaking = 0;
  rt.turn?.abort();
  rt.listener.clear();
  event(`safety pause: ${reason}`);
  dropPin(reason, 'safety');
  refresh({ heard: '', status: `${reason}. Say "${settings().resumePhrase}" or press the wake button to carry on.` });
}

export function resume() {
  if (!rt?.safety) return;
  rt.safety = null;
  event('resumed');
  const interrupted = rt.interrupted;
  rt.interrupted = null;
  refresh({ status: 'Listening.' });
  if (interrupted?.utterance) runTurn(interrupted.utterance);
  else if (interrupted?.reply) say(interrupted.reply);
  else cue('Carrying on.');
}

async function loadVoice(r: Runtime): Promise<string[]> {
  const problems: string[] = [];
  const s = settings();

  const llmModel = modelById(s.localModelId);
  if (llmModel && isDownloaded(llmModel)) {
    patchSession({ status: 'Loading the on-device model…' });
    try {
      r.llm = await LocalLlm.load(modelFile(llmModel).uri);
      r.listener = new Listener(r.llm);
    } catch (e) {
      problems.push(`on-device model failed to load (${e instanceof Error ? e.message : e})`);
    }
  }

  if (s.agentProvider === 'claude') {
    const key = await getApiKey();
    if (key) r.agent = new ClaudeAgent(key, s.claudeModel);
    else problems.push('no Claude API key (Settings › Agent)');
  }
  if (!r.agent && r.llm) r.agent = new LocalAgent(r.llm);
  if (!r.agent) problems.push('no agent: download the on-device model or add a Claude key');

  const sttModel = modelById(s.sttModelId);
  if (!sttModel || !isDownloaded(sttModel)) {
    problems.push('speech model not downloaded (Settings › Voice model)');
    return problems;
  }
  patchSession({ status: 'Loading speech recognition…' });
  r.input = await createWhisperInput(modelFile(sttModel).uri, {
    onSegment,
    onStatus: (m) => patchSession({ status: m }),
  });
  await r.input.start();
  return problems;
}

export async function startRide({ withPlan = false } = {}): Promise<void> {
  if (rt || currentRide()) return;
  const plan = planStore.get();
  const ride = createRide(withPlan && !planIsEmpty(plan) ? (JSON.parse(JSON.stringify(plan)) as typeof plan) : null);
  saveRide(ride);
  const r: Runtime = {
    input: null,
    llm: null,
    agent: null,
    listener: new Listener(null),
    tick: null,
    loading: true,
    muted: false,
    safety: null,
    turn: null,
    deciding: false,
    speaking: 0,
    awakeUntil: 0,
    interrupted: null,
    replies: [],
    sensors: null,
  };
  rt = r;
  sessionStore.set({ ...IDLE, phase: 'loading', ride, status: 'Starting…' });

  let problems: string[];
  try {
    problems = await loadVoice(r);
  } catch (e) {
    problems = [`voice failed to start (${e instanceof Error ? e.message : e})`];
  }
  // Sensors start after the microphone: the headphone-button support plays into its audio session.
  let notes: string[] = [];
  if (rt === r) {
    try {
      const sensors = await startSensors(ride.title, { wake: () => wake('button'), toggleMute, safetyPause });
      r.sensors = sensors;
      notes = sensors.problems;
    } catch (e) {
      notes = [`sensors failed (${e instanceof Error ? e.message : e})`];
    }
  }
  if (rt !== r) {
    // The ride ended while starting: free what was loaded.
    await r.sensors?.stop().catch(() => {});
    await r.input?.release().catch(() => {});
    await r.llm?.release().catch(() => {});
    return;
  }

  r.loading = false;
  r.tick = setInterval(tick, TICK_MS);
  if (problems.length || notes.length) event(`started with problems: ${[...problems, ...notes].join('; ')}`);
  const wakeHint = settings().listenMode === 'wake' ? ` Say "${settings().wakePhrase}" or tap to talk.` : '';
  const status = problems.length ? `Recording only: ${problems.join('; ')}.` : `Ride started.${wakeHint}`;
  refresh({ status: notes.length ? `${status} Note: ${notes.join('; ')}.` : status });
  if (!problems.length) cue('Ride started.');
}

// Ends the ride and returns its id so the caller can open its page. Title and research continue after.
export async function endRide(): Promise<string | null> {
  const ride = currentRide();
  if (!ride || !rt) return null;
  const r = rt;
  rt = null;
  if (r.tick) clearInterval(r.tick);
  r.turn?.abort();
  stopSpeaking();
  await r.sensors?.stop().catch(() => {});
  await r.input?.release().catch(() => {});
  await r.agent?.release().catch(() => {});
  ride.endedAt = Date.now();
  flushRide();
  saveRide(ride);
  sessionStore.set(IDLE);
  const llm = r.llm;
  r.llm = null; // handed over: afterRide releases it when done
  afterRide(ride.id, llm);
  return ride.id;
}
