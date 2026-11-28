import type { LocalLlm } from '@/llm/local';
import { currentRide } from '@/ride/live';
import type { Chattiness } from '@/storage/settings';
import { planText, situation } from './context';
import * as nb from './notebook';
import type { Observation, Option, Section } from './observation';
import { TurnAborted, type RideAgent, type TurnOptions } from './types';

// The on-device agent: a small model drives the ride's notes one option at a time (LocalScribe's design).
// Screens: home (list of notes) → a note with a cursor line → writing free text.

const LOG_SHOWN = 12;
const MAX_STEPS = 10; // actions per turn before only [done] is offered
const PLAN_CHARS = 900; // the small model's context is short; a plan excerpt only
const MAX_TOKENS = { add: 40, edit: 40, rename: 8, pin: 10, research: 16, reply: 30 } as const;
type WriteKind = keyof typeof MAX_TOKENS;

const SYSTEM = [
  'You are a hands-free notes assistant for a cyclist. They cannot look at a screen: they speak, and they hear what you [reply].',
  'You control the ride\'s notes one step at a time. Each step shows the LOG (what the rider said and what you did), the RIDE',
  '(time, place, speed), the PLAN they prepared, your LOCATION, the NOTE (">" marks the cursor line) and the OPTIONS.',
  'Choose exactly one option.',
  'Rules:',
  "- Carry out the rider's latest request step by step, then [reply] with a short confirmation if replies are offered, then [done].",
  '- To write in a note: open or create it, choose [add], then write one line. Each list item goes on its own line.',
  '- To change or delete a line, first move the cursor to it with [up] or [down].',
  '- [pin] marks the current spot on the map (a pothole, a view, a café). [research] saves a topic to look up after the ride.',
  '- Never repeat an action the LOG shows is already done.',
  '- If the rider did not ask for anything, choose [done].',
  'Example: rider: "start a shopping list with eggs and milk" → [create] → [rename] "Shopping" → [add] "eggs" → [add] "milk"',
  '→ [reply] "Started a shopping list with eggs and milk." → [done]',
].join('\n');

const quote = (s: string) => JSON.stringify(s);

export class LocalAgent implements RideAgent {
  readonly name = 'on-device';
  private open: string | null = null; // name of the open note
  private cursor = 0;
  private writing: WriteKind | null = null;
  private steps = 0;
  private log: { kind: 'user' | 'action'; text: string }[] = [];

  constructor(private llm: LocalLlm) {}

  private note() {
    return this.open ? nb.findNote(this.open) ?? null : null;
  }

  private options(chattiness: Chattiness): Option[] {
    const done = { name: 'done', description: 'finished; wait for the rider to speak again' };
    if (this.steps >= MAX_STEPS) return [{ name: 'done', description: 'step limit reached; end this turn' }];
    const reply = chattiness === 'silent' ? null : { name: 'reply', description: 'say something out loud to the rider' };
    const common = [
      { name: 'pin', description: 'drop a labelled pin on the map where the rider is now' },
      { name: 'research', description: 'save a topic to research after the ride' },
      reply,
      done,
    ];
    const f = this.note();
    if (!f) {
      return [
        { name: 'create', description: 'create a new note and open it' },
        ...nb.notes().slice(0, 9).map((n, i) => ({ name: String(i + 1), description: `open ${quote(n.name)}` })),
        ...common,
      ].filter(Boolean) as Option[];
    }
    const hasLines = f.lines.length > 0;
    return [
      this.cursor > 0 && { name: 'up', description: 'move cursor up one line' },
      this.cursor < f.lines.length - 1 && { name: 'down', description: 'move cursor down one line' },
      { name: 'add', description: hasLines ? 'new line below the cursor, then write it' : 'write the first line' },
      hasLines && { name: 'edit', description: 'rewrite the current line' },
      hasLines && { name: 'del', description: 'delete the current line' },
      hasLines && { name: 'bullet', description: 'toggle a bullet point on the current line' },
      { name: 'rename', description: 'rename this note' },
      { name: 'home', description: 'back to the list of notes' },
      ...common,
    ].filter(Boolean) as Option[];
  }

  private observe(chattiness: Chattiness): Observation {
    const sections: Section[] = [];
    const log = this.log.slice(-LOG_SHOWN).map((e) => (e.kind === 'user' ? `rider: ${quote(e.text)}` : `  → ${e.text}`));
    sections.push({ heading: 'LOG', lines: log.length ? log : ['(nothing yet)'] });
    sections.push({ heading: 'RIDE', lines: [situation()] });
    const plan = planText(currentRide()?.plan ?? null);
    if (plan) sections.push({ heading: 'PLAN', lines: [plan.length > PLAN_CHARS ? `${plan.slice(0, PLAN_CHARS)}…` : plan] });

    const f = this.note();
    if (!f) {
      sections.push({ heading: 'LOCATION', lines: ['home'] });
      const list = nb.notes().slice(0, 9).map((n, i) => `${i + 1}. ${n.name} (${n.lines.length} lines)`);
      sections.push({ heading: 'NOTES', lines: list.length ? list : ['(no notes yet)'] });
    } else {
      const where = f.lines.length ? ` · line ${this.cursor + 1} of ${f.lines.length}` : ' · empty';
      sections.push({ heading: 'LOCATION', lines: [`notes/${f.name}${this.writing ? '/write' : ''}${where}`] });
      sections.push(
        f.lines.length
          ? { heading: 'NOTE', lines: f.lines.map((l, i) => `${i + 1} ${l.bullet ? '• ' : ''}${l.text}`), cursor: this.cursor }
          : { heading: 'NOTE', lines: ['(empty note)'] },
      );
    }

    if (this.writing) {
      const kind = this.writing;
      let instruction: string;
      let initial = '';
      if (kind === 'reply') instruction = 'what to say out loud to the rider (keep it short)';
      else if (kind === 'pin') instruction = 'a short label for the map pin';
      else if (kind === 'research') instruction = 'the topic to research after the ride';
      else if (kind === 'add') instruction = f && f.lines.length ? `text for a new line below line ${this.cursor + 1}` : 'text for the first line';
      else if (kind === 'edit') {
        instruction = `replacement text for line ${this.cursor + 1} (currently ${quote(f!.lines[this.cursor].text)})`;
        initial = f!.lines[this.cursor].text;
      } else {
        instruction = `new name for this note (currently ${quote(f!.name)})`;
        initial = f!.name;
      }
      const maxTokens = kind === 'reply' && chattiness === 'chatty' ? 60 : MAX_TOKENS[kind];
      return { sections, mode: 'write', write: { instruction, initial, maxTokens } };
    }
    return { sections, mode: 'choose', options: this.options(chattiness) };
  }

  private act(name: string, chattiness: Chattiness): string {
    if (!this.options(chattiness).some((o) => o.name === name)) return `[${name}] is not available here`;
    this.steps++;
    const f = this.note();
    if (name === 'done') return '[done]';
    if (name === 'create') {
      const result = nb.createNote('Note');
      this.open = nb.notes()[0].name;
      this.cursor = 0;
      return `[create] ${result} and opened it`;
    }
    if (/^\d$/.test(name)) {
      const n = nb.notes()[Number(name) - 1];
      this.open = n.name;
      this.cursor = Math.max(0, n.lines.length - 1);
      return `[${name}] opened ${quote(n.name)}`;
    }
    if (name === 'home') {
      this.open = null;
      return `[home] closed ${quote(f?.name ?? '')}`;
    }
    if (f && (name === 'up' || name === 'down')) {
      this.cursor += name === 'up' ? -1 : 1;
      return `[${name}] cursor on line ${this.cursor + 1}: ${quote(f.lines[this.cursor].text)}`;
    }
    if (f && name === 'del') {
      const result = nb.deleteLine(f.name, this.cursor);
      this.cursor = Math.max(0, Math.min(this.cursor, f.lines.length - 1));
      return `[del] ${result}`;
    }
    if (f && name === 'bullet') return `[bullet] ${nb.toggleBullet(f.name, this.cursor)}`;
    this.writing = name as WriteKind; // add / edit / rename / pin / research / reply: recorded once the text arrives
    return '';
  }

  private write(raw: string, say: (t: string) => void): string {
    const kind = this.writing!;
    this.writing = null;
    const text = raw.split('\n')[0].trim();
    if (!text) return `[${kind}] cancelled (no text)`;
    const f = this.note();
    switch (kind) {
      case 'reply':
        say(text);
        return `[reply] said ${quote(text)}`;
      case 'pin':
        return `[pin] ${nb.dropPin(text)}`;
      case 'research':
        return `[research] ${nb.queueResearch(text)}`;
      case 'add': {
        if (!f) return '[add] no note open';
        // New lines inherit the bullet of the line above, so lists keep going naturally.
        const bullet = f.lines[this.cursor]?.bullet ?? false;
        const at = f.lines.length ? this.cursor + 1 : 0;
        const result = nb.addLine(f.name, text, bullet, at);
        this.cursor = at;
        return `[add] ${result}`;
      }
      case 'edit':
        return f ? `[edit] ${nb.editLine(f.name, this.cursor, text)}` : '[edit] no note open';
      case 'rename': {
        if (!f) return '[rename] no note open';
        const result = nb.renameNote(f.name, text);
        if (nb.findNote(text)) this.open = text.trim();
        return `[rename] ${result}`;
      }
    }
  }

  async runTurn(utterance: string, { signal, chattiness, say, trace }: TurnOptions): Promise<string[]> {
    this.log.push({ kind: 'user', text: utterance });
    this.steps = 0;
    this.writing = null;
    const actions: string[] = [];
    const record = (text: string) => {
      if (!text) return;
      actions.push(text);
      this.log.push({ kind: 'action', text });
      trace?.(text);
    };
    const onAbort = () => this.llm.stop();
    signal.addEventListener('abort', onAbort);
    try {
      for (let step = 0; step < MAX_STEPS * 2; step++) {
        if (signal.aborted) throw new TurnAborted();
        const obs = this.observe(chattiness);
        if (obs.mode === 'write') {
          const text = await this.llm.write(SYSTEM, obs);
          if (signal.aborted) throw new TurnAborted();
          record(this.write(text, say));
        } else {
          const choice = await this.llm.choose(SYSTEM, obs);
          if (signal.aborted) throw new TurnAborted();
          record(this.act(choice.name, chattiness));
          if (choice.name === 'done') break;
        }
      }
    } finally {
      signal.removeEventListener('abort', onAbort);
      this.writing = null;
    }
    return actions.filter((a) => a !== '[done]');
  }

  async release() {
    // The model is owned by the session, which releases it.
  }
}
