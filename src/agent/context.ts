import { File } from 'expo-file-system';

import { currentRide } from '@/ride/live';
import { describePosition } from '@/storage/places';
import { isTextFile, type Plan } from '@/storage/plan';
import { lastPosition } from './notebook';

// What the agent knows about the ride right now: time, how long riding, where, how fast.
export function situation(): string {
  const ride = currentRide();
  const now = new Date();
  const parts = [now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })];
  if (ride) parts.push(`${Math.round((Date.now() - ride.startedAt) / 60000)} min into the ride`);
  const pos = lastPosition();
  if (pos) {
    const where = describePosition(pos);
    if (where) parts.push(where);
    if (pos.speed != null && pos.speed >= 0) parts.push(`${Math.round(pos.speed * 3.6)} km/h`);
  } else {
    parts.push('no GPS fix');
  }
  return parts.join(' · ');
}

// The plan's typed text plus the contents of its text files, as one string.
export function planText(plan: Plan | null): string {
  if (!plan) return '';
  const parts = plan.text.trim() ? [plan.text.trim()] : [];
  for (const f of plan.files) {
    if (!isTextFile(f)) continue;
    try {
      parts.push(`--- ${f.name} ---\n${new File(f.uri).textSync().trim()}`);
    } catch {
      parts.push(`--- ${f.name} --- (could not be read)`);
    }
  }
  return parts.join('\n\n');
}
