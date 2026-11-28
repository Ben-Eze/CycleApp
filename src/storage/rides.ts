import { listFiles, readJson, remove, uriOf, writeJson, writeText } from '@/lib/fs';
import { slugify } from '@/lib/ids';
import { createStore, useStore } from '@/lib/store';
import type { Plan } from './plan';

// Everything said during a ride is kept, in order, before the agent does anything with it, so nothing
// is lost if the agent misunderstands or the app is interrupted.
export type TranscriptEntry =
  | { kind: 'speech'; text: string; startAt: number; endAt: number; echo?: boolean }
  | { kind: 'agent'; at: number; request: string; actions: string[] }
  | { kind: 'event'; at: number; text: string };

export type TrackPoint = { latitude: number; longitude: number; t: number; speed?: number | null };

export type PinKind = 'note' | 'safety' | 'research';
export type Pin = { id: string; latitude: number; longitude: number; t: number; label: string; kind: PinKind };

export type NoteLine = { text: string; bullet: boolean };
export type Note = { name: string; lines: NoteLine[]; updated: number };

// Something the rider asked to look into; researched with web search after the ride (cloud agent only).
export type ResearchItem = { topic: string; at: number; status: 'pending' | 'done' | 'failed'; note?: string };

export type Ride = {
  id: string;
  title: string;
  startedAt: number;
  endedAt: number | null;
  plan: Plan | null;
  transcript: TranscriptEntry[];
  track: TrackPoint[];
  pins: Pin[];
  notes: Note[];
  research: ResearchItem[];
};

// Lightweight entry for the Notes list, so the list never has to open every ride file.
export type RideSummary = { id: string; title: string; startedAt: number; endedAt: number | null; noteCount: number };

const rideDir = (id: string) => `rides/${id}`;
const rideFile = (id: string) => `${rideDir(id)}/ride.json`;
const INDEX = 'rides-index.json';

export const ridesIndexStore = createStore<RideSummary[]>(readJson(INDEX, []));
export const useRidesIndex = () => useStore(ridesIndexStore);

const summarize = (r: Ride): RideSummary => ({
  id: r.id,
  title: r.title,
  startedAt: r.startedAt,
  endedAt: r.endedAt,
  noteCount: r.notes.length,
});

export function defaultRideTitle(at: number): string {
  const d = new Date(at);
  const day = d.toLocaleDateString('en-GB', { weekday: 'long' });
  const h = d.getHours();
  const part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
  return `${day} ${part} ride`;
}

export function createRide(plan: Plan | null): Ride {
  const now = Date.now();
  return {
    id: String(now),
    title: defaultRideTitle(now),
    startedAt: now,
    endedAt: null,
    plan,
    transcript: [],
    track: [],
    pins: [],
    notes: [],
    research: [],
  };
}

export function loadRide(id: string): Ride | null {
  return readJson<Ride | null>(rideFile(id), null);
}

export function saveRide(ride: Ride): void {
  writeJson(rideFile(ride.id), ride);
  writeNoteFiles(ride);
  const others = ridesIndexStore.get().filter((r) => r.id !== ride.id);
  const index = [summarize(ride), ...others].sort((a, b) => b.startedAt - a.startedAt);
  ridesIndexStore.set(index);
  writeJson(INDEX, index);
}

export function deleteRide(id: string): void {
  remove(rideDir(id));
  const index = ridesIndexStore.get().filter((r) => r.id !== id);
  ridesIndexStore.set(index);
  writeJson(INDEX, index);
}

// ---- Markdown files (what the rider shares) ----

export function noteMarkdown(note: Note): string {
  const body = note.lines.map((l) => (l.bullet ? `- ${l.text}` : l.text)).join('\n');
  return `# ${note.name}\n\n${body}\n`;
}

const notesDir = (id: string) => `${rideDir(id)}/files`;
const noteFileName = (note: Note) => `${slugify(note.name)}.md`;

export const noteUri = (rideId: string, note: Note) => uriOf(`${notesDir(rideId)}/${noteFileName(note)}`);

// Rewrites the ride's .md files from its notes; removes files of notes that were renamed or deleted.
function writeNoteFiles(ride: Ride) {
  const dir = notesDir(ride.id);
  const wanted = new Set(ride.notes.map(noteFileName));
  for (const name of listFiles(dir)) {
    if (!wanted.has(name)) remove(`${dir}/${name}`);
  }
  for (const note of ride.notes) writeText(`${dir}/${noteFileName(note)}`, noteMarkdown(note));
}

const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// Plain-text transcript, for the copy button and for "share all".
export function transcriptText(ride: Ride): string {
  const lines: string[] = [];
  for (const e of ride.transcript) {
    if (e.kind === 'speech') lines.push(`[${clock(e.startAt)}] ${e.echo ? '(echo?) ' : ''}${e.text}`);
    else if (e.kind === 'agent') lines.push(`[${clock(e.at)}]   → agent: ${e.actions.join(' · ')}`);
    else lines.push(`[${clock(e.at)}]   (${e.text})`);
  }
  return lines.join('\n');
}

// One markdown file with every note and the transcript: what "Share all" sends.
export function rideBundleUri(ride: Ride): string {
  const date = new Date(ride.startedAt).toLocaleString('en-GB');
  const parts = [`# ${ride.title}`, `_${date}_`, ...ride.notes.map((n) => noteMarkdown(n).replace(/^# /, '## '))];
  if (ride.transcript.length) parts.push('## Transcript', '```', transcriptText(ride), '```');
  const path = `${rideDir(ride.id)}/${slugify(ride.title)}.md`;
  writeText(path, parts.join('\n\n') + '\n');
  return uriOf(path);
}

// GPX track, for uploading the route to Strava or any other ride tracker.
export function rideGpxUri(ride: Ride): string | null {
  if (ride.track.length < 2) return null;
  const pts = ride.track
    .map((p) => `      <trkpt lat="${p.latitude}" lon="${p.longitude}"><time>${new Date(p.t).toISOString()}</time></trkpt>`)
    .join('\n');
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="CycleApp" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${ride.title.replace(/[<&>]/g, '')}</name>
    <type>cycling</type>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
  const path = `${rideDir(ride.id)}/${slugify(ride.title)}.gpx`;
  writeText(path, gpx);
  return uriOf(path);
}
