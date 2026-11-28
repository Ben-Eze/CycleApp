import { newId } from '@/lib/ids';
import { currentRide, updateRide } from '@/ride/live';
import type { Note, PinKind } from '@/storage/rides';

// The operations either agent can perform on the live ride: write notes, drop map pins, queue research.
// Every operation returns a one-line description of what actually happened, which goes back to the agent
// (so it can see its own effects) and into the transcript.

const quote = (s: string) => JSON.stringify(s);

export function notes(): Note[] {
  return currentRide()?.notes ?? [];
}

export function findNote(name: string): Note | undefined {
  const wanted = name.trim().toLowerCase();
  return notes().find((n) => n.name.toLowerCase() === wanted);
}

export function createNote(title: string): string {
  let name = title.trim() || 'Note';
  let n = 2;
  while (findNote(name)) name = `${title.trim() || 'Note'} ${n++}`;
  updateRide((r) => r.notes.unshift({ name, lines: [], updated: Date.now() }));
  return `created note ${quote(name)}`;
}

function withNote(name: string, change: (note: Note) => string): string {
  const note = findNote(name);
  if (!note) return `no note called ${quote(name)}`;
  let result = '';
  updateRide(() => {
    result = change(note);
    note.updated = Date.now();
  });
  return result;
}

// at: 0-based index to insert at; defaults to the end.
export function addLine(name: string, text: string, bullet: boolean, at?: number): string {
  return withNote(name, (note) => {
    const i = at === undefined ? note.lines.length : Math.max(0, Math.min(at, note.lines.length));
    note.lines.splice(i, 0, { text: text.trim(), bullet });
    return `wrote line ${i + 1} of ${quote(note.name)}: ${quote(text.trim())}`;
  });
}

export function editLine(name: string, index: number, text: string): string {
  return withNote(name, (note) => {
    const line = note.lines[index];
    if (!line) return `${quote(note.name)} has no line ${index + 1}`;
    const old = line.text;
    line.text = text.trim();
    return `line ${index + 1} of ${quote(note.name)}: ${quote(old)} → ${quote(line.text)}`;
  });
}

export function deleteLine(name: string, index: number): string {
  return withNote(name, (note) => {
    const [removed] = note.lines.splice(index, 1);
    return removed ? `deleted line ${index + 1} of ${quote(note.name)}: ${quote(removed.text)}` : `${quote(note.name)} has no line ${index + 1}`;
  });
}

export function toggleBullet(name: string, index: number): string {
  return withNote(name, (note) => {
    const line = note.lines[index];
    if (!line) return `${quote(note.name)} has no line ${index + 1}`;
    line.bullet = !line.bullet;
    return `${line.bullet ? 'added bullet to' : 'removed bullet from'} line ${index + 1}`;
  });
}

export function renameNote(name: string, newName: string): string {
  if (findNote(newName)) return `a note called ${quote(newName)} already exists`;
  return withNote(name, (note) => {
    const old = note.name;
    note.name = newName.trim();
    return `renamed ${quote(old)} → ${quote(note.name)}`;
  });
}

export function lastPosition() {
  const track = currentRide()?.track ?? [];
  const p = track[track.length - 1];
  // Too old to say "here" about the rider's position (GPS lost, tracking off).
  return p && Date.now() - p.t < 2 * 60_000 ? p : null;
}

export function dropPin(label: string, kind: PinKind = 'note'): string {
  const pos = lastPosition();
  if (!pos) return `no GPS position, so ${quote(label)} was not pinned on the map`;
  updateRide((r) =>
    r.pins.push({ id: newId(), latitude: pos.latitude, longitude: pos.longitude, t: Date.now(), label: label.trim(), kind }),
  );
  return `pinned ${quote(label.trim())} on the map here`;
}

export function queueResearch(topic: string): string {
  updateRide((r) => r.research.push({ topic: topic.trim(), at: Date.now(), status: 'pending' }));
  const pin = dropPin(topic, 'research');
  return `will research ${quote(topic.trim())} after the ride (${pin})`;
}
