import { AppleMaps } from 'expo-maps';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { usePlaces } from '@/storage/places';
import type { Pin, TrackPoint } from '@/storage/rides';
import { colors } from '@/theme';

const PIN_SYMBOL: Record<Pin['kind'], string> = {
  note: 'mappin',
  safety: 'exclamationmark.triangle.fill',
  research: 'lightbulb.fill',
};
const PIN_TINT: Record<Pin['kind'], string> = { note: colors.awake, safety: colors.danger, research: '#eab308' };

// Centre and zoom that fit every point.
function camera(points: { latitude: number; longitude: number }[]) {
  if (!points.length) return undefined;
  const lats = points.map((p) => p.latitude);
  const lons = points.map((p) => p.longitude);
  const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lons) - Math.min(...lons), 0.004);
  return {
    coordinates: { latitude: (Math.max(...lats) + Math.min(...lats)) / 2, longitude: (Math.max(...lons) + Math.min(...lons)) / 2 },
    zoom: Math.max(3, Math.min(17, Math.log2(360 / span) - 0.6)),
  };
}

// The ride's route (red line), where notes were made (pins) and the rider's saved places (tree icon in the sketch).
export function RideMap({ track, pins, height = 260 }: { track: TrackPoint[]; pins: Pin[]; height?: number }) {
  const places = usePlaces();

  if (Platform.OS !== 'ios') {
    return (
      <View style={[styles.placeholder, { height }]}>
        <Text style={{ color: colors.muted }}>Maps are available on iOS.</Text>
      </View>
    );
  }
  if (track.length === 0 && pins.length === 0) {
    return (
      <View style={[styles.placeholder, { height }]}>
        <Text style={{ color: colors.muted }}>No route recorded for this ride.</Text>
      </View>
    );
  }

  const markers = [
    ...pins.map((p) => ({
      id: p.id,
      coordinates: { latitude: p.latitude, longitude: p.longitude },
      title: p.label,
      systemImage: PIN_SYMBOL[p.kind],
      tintColor: PIN_TINT[p.kind],
    })),
    ...places.map((p) => ({
      id: `place-${p.id}`,
      coordinates: { latitude: p.latitude, longitude: p.longitude },
      title: p.name,
      systemImage: 'tree.fill',
      tintColor: colors.riding,
    })),
  ];

  return (
    <View style={[styles.frame, { height }]}>
      <AppleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={camera([...track, ...pins])}
        markers={markers}
        polylines={track.length > 1 ? [{ id: 'route', coordinates: track, color: colors.danger, width: 4 }] : []}
        uiSettings={{ compassEnabled: false, myLocationButtonEnabled: false }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: colors.ink },
  placeholder: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
  },
});
