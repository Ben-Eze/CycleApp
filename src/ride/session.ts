import { createStore, useStore } from '@/lib/store';
import { planIsEmpty, planStore } from '@/storage/plan';
import { createRide, saveRide, type Ride, type TranscriptEntry } from '@/storage/rides';

// What the home screen shows. One session at a time, owned by this module so it survives screen changes
// and keeps running while the app is in the background.
export type Phase = 'idle' | 'listening' | 'awake' | 'thinking' | 'speaking' | 'muted' | 'safety';

export type SessionState = {
  phase: Phase;
  ride: Ride | null;
  heard: string; // words waiting for the agent
  said: string; // the agent's last spoken reply
  status: string;
};

const IDLE: SessionState = { phase: 'idle', ride: null, heard: '', said: '', status: '' };

export const sessionStore = createStore<SessionState>(IDLE);
export const useSession = () => useStore(sessionStore);

const patch = (p: Partial<SessionState>) => sessionStore.set((s) => ({ ...s, ...p }));

export function currentRide(): Ride | null {
  return sessionStore.get().ride;
}

// Mutates the live ride and saves it (debounced, so a burst of GPS points is one write).
let saveTimer: ReturnType<typeof setTimeout> | null = null;
export function updateRide(change: (ride: Ride) => void, { immediate = false } = {}) {
  const ride = currentRide();
  if (!ride) return;
  change(ride);
  patch({ ride: { ...ride } });
  if (saveTimer) clearTimeout(saveTimer);
  if (immediate) saveRide(ride);
  else saveTimer = setTimeout(() => saveRide(ride), 3000);
}

export function logEntry(entry: TranscriptEntry) {
  updateRide((r) => r.transcript.push(entry));
}

export async function startRide({ withPlan = false } = {}): Promise<void> {
  if (currentRide()) return;
  const plan = planStore.get();
  const ride = createRide(withPlan && !planIsEmpty(plan) ? structuredClone(plan) : null);
  saveRide(ride);
  sessionStore.set({ ...IDLE, phase: 'listening', ride, status: 'Ride started.' });
}

// Ends the ride and returns its id so the caller can open its page.
export async function endRide(): Promise<string | null> {
  const ride = currentRide();
  if (!ride) return null;
  if (saveTimer) clearTimeout(saveTimer);
  ride.endedAt = Date.now();
  saveRide(ride);
  sessionStore.set(IDLE);
  return ride.id;
}

export function toggleMute() {
  const { phase } = sessionStore.get();
  if (phase === 'idle') return;
  patch({ phase: phase === 'muted' ? 'listening' : 'muted', status: phase === 'muted' ? 'Listening.' : 'Muted.' });
}

// Tap on the blob or the headphone wake button during a ride.
export function wake() {
  const { phase } = sessionStore.get();
  if (phase === 'idle') return;
  patch({ phase: 'awake', status: 'Listening for a request…' });
}
