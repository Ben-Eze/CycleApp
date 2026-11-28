import { File } from 'expo-file-system';

import { dataDir, newId, readJson, writeJson } from '@/lib/fs';
import { createStore, useStore } from '@/lib/store';

// Named places (home, office, a favourite café). Shown on ride maps and given to the agent as context.
export type SavedPlace = { id: string; name: string; latitude: number; longitude: number };

const file = () => new File(dataDir(), 'places.json');

export const placesStore = createStore<SavedPlace[]>(readJson(file(), []));
export const usePlaces = () => useStore(placesStore);

function save(places: SavedPlace[]) {
  placesStore.set(places);
  writeJson(file(), places);
}

export const addPlace = (place: Omit<SavedPlace, 'id'>) => save([...placesStore.get(), { ...place, id: newId() }]);
export const removePlace = (id: string) => save(placesStore.get().filter((p) => p.id !== id));

// Great-circle distance in metres.
export function distanceM(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// "1.2 km from Home" style description of where the rider is, for the agent.
export function describePosition(pos: { latitude: number; longitude: number }): string | null {
  const places = placesStore.get();
  if (!places.length) return null;
  const nearest = places
    .map((p) => ({ p, d: distanceM(pos, p) }))
    .sort((a, b) => a.d - b.d)[0];
  if (nearest.d < 150) return `at ${nearest.p.name}`;
  const dist = nearest.d < 1000 ? `${Math.round(nearest.d)} m` : `${(nearest.d / 1000).toFixed(1)} km`;
  return `${dist} from ${nearest.p.name}`;
}
