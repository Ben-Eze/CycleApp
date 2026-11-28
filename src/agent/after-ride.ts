import Anthropic from '@anthropic-ai/sdk';

import type { LocalLlm } from '@/llm/local';
import { loadRide, saveRide, type NoteLine, type Ride } from '@/storage/rides';
import { getApiKey, settingsStore } from '@/storage/settings';
import { claudeClient, fallbackParams } from './claude-agent';

// Work done once the ride is over: a better title, and the research the rider asked for.

function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}

function rideDigest(ride: Ride, maxChars = 3000): string {
  const notes = ride.notes.map((n) => `${n.name}: ${n.lines.map((l) => l.text).join('; ')}`).join('\n');
  const said = ride.transcript
    .filter((e) => e.kind === 'speech' && !e.echo)
    .map((e) => (e.kind === 'speech' ? e.text : ''))
    .join(' ');
  return `${notes}\n${said}`.slice(0, maxChars);
}

const cleanTitle = (t: string) => t.replace(/^["'“”\s]+|["'“”.\s]+$/g, '').slice(0, 60);

async function makeTitle(ride: Ride, llm: LocalLlm | null, client: Anthropic | null): Promise<string | null> {
  const digest = rideDigest(ride);
  if (!digest.trim()) return null;
  const weekday = new Date(ride.startedAt).toLocaleDateString('en-GB', { weekday: 'long' });
  const instruction = `Give this ride a short title (2 to 5 words) that starts with "${weekday}" and names what the rider talked about, e.g. "${weekday} morning meeting prep". Reply with the title only.`;
  if (client) {
    const model = settingsStore.get().claudeModel;
    const res = await client.beta.messages.create({
      model,
      max_tokens: 2000,
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: `${instruction}\n\nWhat was said and noted on the ride:\n${digest}` }],
      ...fallbackParams(model),
    });
    return res.stop_reason === 'refusal' ? null : cleanTitle(textOf(res.content)) || null;
  }
  if (llm) return cleanTitle(await llm.ask(instruction, digest.slice(0, 1500), 16)) || null;
  return null;
}

// Markdown → note lines ("- item" becomes a bullet).
function toLines(markdown: string): NoteLine[] {
  return markdown
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim())
    .map((l) => {
      const m = l.match(/^\s*[-*]\s+(.*)$/);
      return m ? { text: m[1], bullet: true } : { text: l, bullet: false };
    });
}

async function research(client: Anthropic, topic: string, ride: Ride): Promise<string> {
  const model = settingsStore.get().claudeModel;
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    {
      role: 'user',
      content: [
        'During a bike ride, a cyclist asked for this to be looked into afterwards:',
        `"${topic}"`,
        '',
        'Other things they said and noted on the ride, for context:',
        rideDigest(ride, 1500),
        '',
        'Research it on the web. Write a concise markdown brief (under 300 words): the answer first, then key points as "- " bullets, then a "Sources" list of URLs. No headings above level 3.',
      ].join('\n'),
    },
  ];
  // Server tools can pause a long turn; send the paused turn back to let it continue.
  for (let i = 0; i < 4; i++) {
    const res = await client.beta.messages.create(
      {
        model,
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 6 }],
        messages,
        ...fallbackParams(model),
      },
      { timeout: 300_000 },
    );
    if (res.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: res.content });
      continue;
    }
    if (res.stop_reason === 'refusal') throw new Error('Claude declined to research this topic.');
    return textOf(res.content);
  }
  throw new Error('Research did not finish.');
}

// Research every pending (or previously failed) item of a finished ride; each result becomes a note.
export async function runResearch(rideId: string, { retryFailed = false } = {}): Promise<void> {
  const apiKey = await getApiKey();
  if (!apiKey) return;
  const client = claudeClient(apiKey);
  const start = loadRide(rideId);
  if (!start) return;
  const todo = start.research.filter((r) => r.status === 'pending' || (r.status === 'failed' && retryFailed));
  for (const { topic, at } of todo) {
    let result: { brief: string } | { error: string };
    try {
      result = { brief: await research(client, topic, start) };
    } catch (e) {
      result = { error: e instanceof Error ? e.message : String(e) };
    }
    // Research takes a while: apply the result to the ride as it is now (it may have been renamed meanwhile).
    const ride = loadRide(rideId);
    const item = ride?.research.find((r) => r.at === at && r.topic === topic);
    if (!ride || !item) return;
    if ('brief' in result) {
      ride.notes.push({ name: `Research: ${topic}`.slice(0, 70), lines: toLines(result.brief), updated: Date.now() });
      item.status = 'done';
      item.note = undefined;
    } else {
      item.status = 'failed';
      item.note = result.error;
    }
    saveRide(ride);
  }
}

// Called when a ride ends. Best-effort: failures leave the default title and pending research in place.
export async function afterRide(rideId: string, llm: LocalLlm | null): Promise<void> {
  try {
    const ride = loadRide(rideId);
    if (!ride) return;
    const useClaude = settingsStore.get().agentProvider === 'claude';
    const apiKey = useClaude ? await getApiKey() : null;
    const client = apiKey ? claudeClient(apiKey) : null;
    try {
      const title = await makeTitle(ride, llm, client);
      // Only replace the automatic title: if the rider renamed the ride meanwhile, theirs stays.
      const latest = loadRide(rideId);
      if (title && latest && latest.title === ride.title) {
        latest.title = title;
        saveRide(latest);
      }
    } catch {
      // keep the default title
    }
    if (client && ride.research.some((r) => r.status === 'pending')) await runResearch(rideId);
  } finally {
    await llm?.release();
  }
}
