import type { LocalLlm } from '@/llm/local';
import type { Observation } from './observation';

// Decides when the rider has finished a request, so the agent neither interrupts mid-sentence nor
// waits needlessly. Ported from LocalScribe's listener: the on-device model's confidence that a request
// is complete, plus a term that grows with silence. Without a local model, a timing heuristic is used.

const MIN_SILENCE_MS = 700; // never act while the rider is barely pausing
const SILENCE_WEIGHT = 2.5; // log-odds per second of silence
const SILENCE_PIVOT_S = 1.5; // silence at which timing is neutral
const RECHECK_AT_S = [1, 2, 3, 5, 8];

// Heuristic mode: words that mean the sentence is probably not over.
const TRAILING = new Set(['and', 'to', 'the', 'a', 'an', 'with', 'of', 'but', 'or', 'so', 'because', 'then', 'um', 'uh', 'like', 'for', 'about']);

const SYSTEM = [
  'You listen to a live transcript of a cyclist talking to their hands-free notes assistant.',
  'Decide whether they have finished saying a request that the assistant should carry out now.',
  'Choose [wait] if they are mid-sentence (for example the last word is "and", "to", "the" or "with") or have not asked for anything.',
  'Choose [act] if a complete request or note has been said.',
].join('\n');

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export class Listener {
  private words: { word: string; t: number }[] = [];
  private lastEval = { words: 0, silence: 0 };

  constructor(private llm: LocalLlm | null) {}

  // `at`: when the word was spoken (Date.now() ms).
  addWords(text: string, startAt: number, endAt: number) {
    // Whisper gives one time range per segment; spread its words evenly across it.
    const words = text.split(/\s+/).filter(Boolean);
    words.forEach((word, i) => this.words.push({ word, t: startAt + ((endAt - startAt) * (i + 1)) / words.length }));
  }

  get pendingText() {
    return this.words.map((w) => w.word).join(' ');
  }

  get pendingCount() {
    return this.words.length;
  }

  silenceMs() {
    return this.words.length ? Date.now() - this.words[this.words.length - 1].t : Infinity;
  }

  // Hands the pending words over as one utterance.
  take(): string {
    const text = this.pendingText;
    this.clear();
    return text;
  }

  clear() {
    this.words = [];
    this.lastEval = { words: 0, silence: 0 };
  }

  // Resolves true when the pending words should go to the agent now. Cheap to call often:
  // the model only runs when there are new words or the silence crosses a checkpoint.
  async shouldAct(): Promise<boolean> {
    if (!this.words.length) return false;
    const silenceMs = this.silenceMs();
    if (silenceMs < MIN_SILENCE_MS) return false;
    const silence = silenceMs / 1000;

    if (!this.llm) {
      const last = this.words[this.words.length - 1].word.toLowerCase().replace(/[^a-z']/g, '');
      return silence >= (TRAILING.has(last) ? 3.5 : 1.6);
    }

    const newWords = this.words.length !== this.lastEval.words;
    const crossed = RECHECK_AT_S.some((c) => silence >= c && this.lastEval.silence < c);
    if (!newWords && !crossed) return false;
    this.lastEval = { words: this.words.length, silence };

    const now = Date.now();
    const obs: Observation = {
      sections: [
        { heading: 'TRANSCRIPT (since the last action)', lines: this.words.map((w) => `[${secs(w.t - this.words[0].t)}] ${w.word}`) },
        { heading: 'SILENCE', lines: [`${secs(now - this.words[this.words.length - 1].t)} since the last word`] },
      ],
      mode: 'choose',
      options: [
        { name: 'wait', description: 'the rider is still speaking, or has not asked for anything' },
        { name: 'act', description: 'the rider has finished a request; act on it now' },
      ],
    };
    const r = await this.llm.choose(SYSTEM, obs);
    const semantic = Math.log((r.probs.act + 1e-6) / (r.probs.wait + 1e-6));
    return semantic + SILENCE_WEIGHT * (silence - SILENCE_PIVOT_S) > 0;
  }
}
