import { createStore, useStore } from '@/lib/store';
import { loadRide, saveRide, type Ride, type TranscriptEntry } from '@/storage/rides';

// The live ride and what the home screen shows. Kept apart from the session logic so agents and sensors
// can read and update the ride without depending on the session (which depends on them).

export type Phase = 'idle' | 'loading' | 'listening' | 'awake' | 'thinking' | 'speaking' | 'muted' | 'safety';

export type SessionState = {
  phase: Phase;
  ride: Ride | null;
  heard: string; // words waiting for the agent
  said: string; // the agent's last spoken reply
  status: string;
};

export const IDLE: SessionState = { phase: 'idle', ride: null, heard: '', said: '', status: '' };

export const sessionStore = createStore<SessionState>(IDLE);
export const useSession = () => useStore(sessionStore);

export const patchSession = (p: Partial<SessionState>) => sessionStore.set((s) => ({ ...s, ...p }));

export function currentRide(): Ride | null {
  return sessionStore.get().ride;
}

// Mutates the live ride and saves it, debounced so a burst of GPS points or note edits is one write.
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function updateRide(change: (ride: Ride) => void, { immediate = false } = {}) {
  const ride = currentRide();
  if (!ride) return;
  change(ride);
  patchSession({ ride: { ...ride } });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (immediate) saveRide(ride);
  else saveTimer = setTimeout(() => saveRide(ride), 3000);
}

// Renames a ride, the live one or a finished one.
export function renameRide(id: string, title: string) {
  const clean = title.trim();
  if (!clean) return;
  if (currentRide()?.id === id) {
    updateRide((r) => (r.title = clean), { immediate: true });
    return;
  }
  const ride = loadRide(id);
  if (!ride) return;
  ride.title = clean;
  saveRide(ride);
}

export function flushRide() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  const ride = currentRide();
  if (ride) saveRide(ride);
}

// Transcript entries are saved immediately: speech is the one thing that must never be lost.
export function logEntry(entry: TranscriptEntry) {
  updateRide((r) => r.transcript.push(entry), { immediate: entry.kind === 'speech' });
}
