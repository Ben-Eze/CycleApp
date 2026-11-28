import Anthropic from '@anthropic-ai/sdk';
import { File } from 'expo-file-system';

import { currentRide } from '@/ride/live';
import { isPdf, type Plan } from '@/storage/plan';
import type { Chattiness } from '@/storage/settings';
import { planText, situation } from './context';
import * as nb from './notebook';
import { TurnAborted, type RideAgent, type TurnOptions } from './types';

// The cloud agent: Claude with tools over the ride's notebook, in one conversation per ride.
// The loop runs on the phone because every tool acts on local state (notes, GPS pins) mid-ride.

type MessageParam = Anthropic.Beta.BetaMessageParam;
type Tool = Anthropic.Beta.BetaTool;

const MAX_TOOL_ROUNDS = 8;

export function claudeClient(apiKey: string) {
  // The key is the rider's own, entered on their phone; there is no server in between.
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 });
}

// Server-side refusal fallbacks are available for Opus and Sonnet, not Haiku.
export function fallbackParams(model: string) {
  return model.startsWith('claude-haiku')
    ? {}
    : { betas: ['server-side-fallback-2026-07-01'] as Anthropic.Beta.AnthropicBeta[], fallbacks: 'default' as const };
}

const str = (description: string) => ({ type: 'string', description });
const int = (description: string) => ({ type: 'integer', description });

function tool(name: string, description: string, properties: Record<string, object>): Tool {
  return {
    name,
    description,
    strict: true,
    input_schema: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false },
  };
}

const NOTE_TOOLS: Tool[] = [
  tool('create_note', 'Create a new, empty note for this ride.', { title: str('Short title, e.g. "Thursday meeting prep"') }),
  tool('add_lines', 'Append lines to the end of a note.', {
    note: str('Exact title of the note'),
    lines: { type: 'array', items: { type: 'string' }, description: 'One line per item or sentence' },
    bullets: { type: 'boolean', description: 'Format the lines as bullet points' },
  }),
  tool('edit_line', 'Replace the text of one line.', { note: str('Exact title of the note'), line: int('1-based line number'), text: str('New text') }),
  tool('delete_line', 'Delete one line.', { note: str('Exact title of the note'), line: int('1-based line number') }),
  tool('rename_note', 'Rename a note.', { note: str('Exact current title'), new_title: str('New title') }),
  tool('drop_pin', 'Drop a labelled pin on the map at the rider\'s current position (a pothole, a view, somewhere to come back to).', {
    label: str('Short label'),
  }),
  tool('queue_research', 'Save a topic to research with web search after the ride ends; the result becomes a note.', {
    topic: str('What to research, phrased as a question or topic, with any context the rider gave'),
  }),
];

const SAY_TOOL = tool('say', 'Speak to the rider through their earphones. Keep it short: they are cycling.', {
  text: str('What to say'),
});

function systemPrompt(chattiness: Chattiness): string {
  const talk =
    chattiness === 'silent'
      ? 'The rider has asked for silence: never speak; just do the work.'
      : chattiness === 'brief'
        ? 'Use `say` once per request for a brief confirmation (under 15 words). Only answer questions in more detail if asked.'
        : 'Use `say` to confirm and to answer questions conversationally, but keep each reply under 40 words: they are cycling.';
  return [
    'You are a hands-free notes assistant for a cyclist on a ride. They speak; their words reach you through on-device speech recognition, which can mishear, so interpret generously.',
    'Each request comes with the ride situation (time, place, speed) and the current notes. Act on the request using the tools:',
    '- Put notes in well-named files. Reuse an existing note when the request fits it; create a new one for a new topic.',
    '- Write clean, concise lines, not a transcript. Fix obvious speech-recognition errors.',
    '- Use drop_pin when the rider refers to where they are ("here", "this junction", "this café").',
    '- Use queue_research for anything that needs looking up; you cannot browse during the ride.',
    '- Use the ride plan (first message) as background: agenda items, questions to think through, reading.',
    '- If the speech was not addressed to you or asks for nothing, do nothing.',
    talk,
    'Your plain text replies are never shown or spoken; only tool calls have an effect.',
  ].join('\n');
}

function planContent(plan: Plan | null): Anthropic.Beta.BetaContentBlockParam[] {
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (plan) {
    for (const f of plan.files.filter(isPdf)) {
      try {
        blocks.push({
          type: 'document',
          title: f.name,
          source: { type: 'base64', media_type: 'application/pdf', data: new File(f.uri).base64Sync() },
        });
      } catch {
        // unreadable file: skip it
      }
    }
  }
  const text = planText(plan);
  blocks.push({
    type: 'text',
    text: text ? `Ride plan the rider prepared before setting off:\n\n${text}` : 'The rider did not prepare a plan for this ride.',
    cache_control: { type: 'ephemeral' },
  });
  return blocks;
}

function notesSnapshot(): string {
  const notes = nb.notes();
  if (!notes.length) return '(no notes yet)';
  return notes
    .map((n) => [`## ${n.name}`, ...n.lines.map((l, i) => `${i + 1}. ${l.bullet ? '- ' : ''}${l.text}`)].join('\n'))
    .join('\n\n');
}

function runTool(name: string, input: Record<string, unknown>, say: (t: string) => void): string {
  const s = (k: string) => String(input[k] ?? '');
  const n = (k: string) => Number(input[k] ?? 0) - 1;
  switch (name) {
    case 'create_note':
      return nb.createNote(s('title'));
    case 'add_lines': {
      const lines = Array.isArray(input.lines) ? input.lines.map(String) : [];
      return lines.map((l) => nb.addLine(s('note'), l, input.bullets === true)).join('; ') || 'no lines given';
    }
    case 'edit_line':
      return nb.editLine(s('note'), n('line'), s('text'));
    case 'delete_line':
      return nb.deleteLine(s('note'), n('line'));
    case 'rename_note':
      return nb.renameNote(s('note'), s('new_title'));
    case 'drop_pin':
      return nb.dropPin(s('label'));
    case 'queue_research':
      return nb.queueResearch(s('topic'));
    case 'say':
      say(s('text'));
      return 'said';
    default:
      return `unknown tool ${name}`;
  }
}

export class ClaudeAgent implements RideAgent {
  readonly name = 'Claude';
  private client: Anthropic;
  private messages: MessageParam[] = [];

  constructor(
    apiKey: string,
    private model: string,
  ) {
    this.client = claudeClient(apiKey);
    this.messages.push({ role: 'user', content: planContent(currentRide()?.plan ?? null) });
  }

  async runTurn(utterance: string, { signal, chattiness, say, trace }: TurnOptions): Promise<string[]> {
    const actions: string[] = [];
    const turnStart = this.messages.length;
    this.messages.push({
      role: 'user',
      content: `<ride>${situation()}</ride>\n<notes>\n${notesSnapshot()}\n</notes>\nThe rider said: "${utterance}"`,
    });
    const tools = chattiness === 'silent' ? NOTE_TOOLS : [...NOTE_TOOLS, SAY_TOOL];

    try {
      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const res = await this.client.beta.messages.create(
          {
            model: this.model,
            max_tokens: 16000,
            system: systemPrompt(chattiness),
            tools,
            messages: this.messages,
            cache_control: { type: 'ephemeral' },
            output_config: { effort: 'low' }, // quick turns: the rider is waiting on a bike
            ...fallbackParams(this.model),
          },
          { signal },
        );
        this.messages.push({ role: 'assistant', content: res.content });

        if (res.stop_reason === 'refusal') {
          actions.push('Claude declined this request');
          break;
        }
        const calls = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
        if (res.stop_reason !== 'tool_use' || calls.length === 0) break;

        // Tools run synchronously, so the tool_use blocks above always get their results before any abort.
        const results: Anthropic.Beta.BetaToolResultBlockParam[] = calls.map((call) => {
          const result = runTool(call.name, (call.input ?? {}) as Record<string, unknown>, say);
          const action = call.name === 'say' ? `said ${JSON.stringify((call.input as { text?: string }).text ?? '')}` : result;
          actions.push(action);
          trace?.(action);
          return { type: 'tool_result', tool_use_id: call.id, content: result };
        });
        this.messages.push({ role: 'user', content: results });
      }
    } catch (e) {
      if (signal.aborted) {
        // Interrupted before Claude answered: drop the unanswered request so a retry doesn't repeat it.
        if (this.messages.length === turnStart + 1) this.messages.pop();
        throw new TurnAborted();
      }
      throw e;
    }
    return actions;
  }

  async release() {}
}
