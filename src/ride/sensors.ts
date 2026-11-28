import RideControls, { type RemoteGesture } from '../../modules/ride-controls';
import { settingsStore } from '@/storage/settings';
import { startTracking, stopTracking } from './location';
import { startSafetyMonitor } from './safety';

// Everything outside the voice pipeline that runs during a ride: route recording, the safety monitor
// and the headphone buttons. Started and stopped by the session.

export type SensorHandlers = {
  wake: () => void;
  toggleMute: () => void;
  safetyPause: (reason: string) => void;
};

const DEBOUNCE_MS = 400; // some headsets send both play and pause for one press

export async function startSensors(title: string, handlers: SensorHandlers): Promise<{ stop: () => Promise<void>; problems: string[] }> {
  const s = settingsStore.get();
  const problems: string[] = [];
  const stops: (() => void | Promise<void>)[] = [];

  if (s.locationTracking) {
    try {
      const problem = await startTracking();
      if (problem) problems.push(problem);
      stops.push(stopTracking);
    } catch (e) {
      problems.push(`location failed (${e instanceof Error ? e.message : e})`);
    }
  }

  stops.push(startSafetyMonitor(s.safetyLevel, handlers.safetyPause));

  if (RideControls) {
    let last = 0;
    const sub = RideControls.addListener('onRemoteCommand', ({ gesture }: { gesture: RemoteGesture }) => {
      const now = Date.now();
      if (now - last < DEBOUNCE_MS) return;
      last = now;
      const current = settingsStore.get();
      if (gesture === current.wakeButton) handlers.wake();
      else if (gesture === current.muteButton) handlers.toggleMute();
    });
    RideControls.startRemoteCommands(title);
    stops.push(() => {
      sub.remove();
      RideControls?.stopRemoteCommands();
    });
  } else if (s.wakeButton !== 'off' || s.muteButton !== 'off') {
    problems.push('headphone buttons need the native build');
  }

  return {
    problems,
    stop: async () => {
      for (const stop of stops.reverse()) await stop();
    },
  };
}
