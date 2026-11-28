import { DeviceMotion } from 'expo-sensors';

import RideControls from '../../modules/ride-controls';
import type { SafetyLevel } from '@/storage/settings';

// Watches for sudden movement (hard braking, swerving, a crash, a sharp head turn) and calls onTrigger.
// Sources: the phone's accelerometer (gravity removed) and, when available, AirPods head motion.
// "Very high" uses lower thresholds, so it pauses more readily. Road vibration on a handlebar mount
// produces short spikes, so a trigger needs two strong samples in a row.

const PHONE_G: Record<Exclude<SafetyLevel, 'off'>, number> = { high: 1.6, 'very-high': 1.0 };
const HEAD_G: Record<Exclude<SafetyLevel, 'off'>, number> = { high: 0.9, 'very-high': 0.6 };
const COOLDOWN_MS = 8000; // after a trigger, ignore motion for a while
const SAMPLE_MS = 50;

export function startSafetyMonitor(level: SafetyLevel, onTrigger: (reason: string) => void): () => void {
  if (level === 'off') return () => {};
  let lastTrigger = 0;
  const strikes = { phone: 0, head: 0 };

  const check = (source: 'phone' | 'head', g: number, threshold: number, reason: string) => {
    if (g < threshold) {
      strikes[source] = 0;
      return;
    }
    strikes[source]++;
    const now = Date.now();
    if (strikes[source] >= 2 && now - lastTrigger > COOLDOWN_MS) {
      lastTrigger = now;
      strikes[source] = 0;
      onTrigger(reason);
    }
  };

  DeviceMotion.setUpdateInterval(SAMPLE_MS);
  const phone = DeviceMotion.addListener((m) => {
    const a = m.acceleration; // m/s², gravity removed
    if (!a) return;
    const g = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) / 9.81;
    check('phone', g, PHONE_G[level], 'Sudden movement');
  });

  const head =
    RideControls && RideControls.isHeadphoneMotionAvailable()
      ? RideControls.addListener('onHeadphoneMotion', ({ g }) => check('head', g, HEAD_G[level], 'Sudden head movement'))
      : null;
  if (head) RideControls?.startHeadphoneMotion();

  return () => {
    phone.remove();
    head?.remove();
    if (head) RideControls?.stopHeadphoneMotion();
  };
}
