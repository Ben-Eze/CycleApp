import { StyleSheet, Text, View } from 'react-native';

import type { Pin, TrackPoint } from '@/storage/rides';
import { colors } from '@/theme';

// Web preview: the map uses Apple Maps, which only exists in the iOS app.
export function RideMap({ track, pins, height = 260 }: { track: TrackPoint[]; pins: Pin[]; height?: number }) {
  return (
    <View style={[styles.placeholder, { height }]}>
      <Text style={{ color: colors.muted, textAlign: 'center' }}>
        Map with the route ({track.length} points) and {pins.length} pins.{'\n'}Shown in the iOS app.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
    padding: 16,
  },
});
