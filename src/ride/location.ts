import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { currentRide, updateRide } from './live';

// Route recording. Uses a background location task so the route keeps recording with the screen off.
// The task must be defined when the JS bundle loads (iOS can relaunch the app just to deliver locations),
// so this module is imported from the root layout.

const TASK = 'cycleapp-ride-location';
const MAX_ACCURACY_M = 50; // drop fixes worse than this; they zig-zag the route

function addLocations(locations: Location.LocationObject[]) {
  const good = locations.filter((l) => (l.coords.accuracy ?? 0) <= MAX_ACCURACY_M);
  if (!good.length) return;
  updateRide((r) => {
    for (const l of good) {
      r.track.push({ latitude: l.coords.latitude, longitude: l.coords.longitude, t: l.timestamp, speed: l.coords.speed });
    }
  });
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data) return;
  if (!currentRide()) {
    // No ride in memory (the app was relaunched in the background after being closed): stop tracking.
    await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
    return;
  }
  addLocations(data.locations);
});

let foregroundWatch: Location.LocationSubscription | null = null;

// Returns a problem description, or null when tracking started.
export async function startTracking(): Promise<string | null> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return 'location permission denied, so the route is not recorded';

  const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);
  if (bg?.granted) {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      activityType: Location.LocationActivityType.Fitness,
      distanceInterval: 8,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
    });
    return null;
  }

  // Without "Always" permission: record while the app is open only.
  foregroundWatch = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 8 },
    (l) => addLocations([l]),
  );
  return 'location is "While Using" only, so the route pauses when the app is in the background';
}

export async function stopTracking(): Promise<void> {
  foregroundWatch?.remove();
  foregroundWatch = null;
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
  }
}
