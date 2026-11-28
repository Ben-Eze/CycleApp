import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { blob, colors } from '@/theme';

// A soft, lopsided pebble: a circle pushed out of shape by a few overlapping waves of different
// sizes and phases, so it never looks like a regular geometric figure.
const WAVES = [
  { k: 2, amp: 0.06, phase: 0.6 },
  { k: 3, amp: 0.07, phase: 2.1 },
  { k: 5, amp: 0.035, phase: 4.0 },
  { k: 7, amp: 0.018, phase: 1.2 },
];

function blobPath(size: number): string {
  const c = size / 2;
  const r = size * 0.4;
  const steps = 160;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = WAVES.reduce((sum, w) => sum + w.amp * Math.sin(w.k * a + w.phase), 0);
    const rr = r * (1 + wobble);
    pts.push(`${i ? 'L' : 'M'}${(c + rr * Math.cos(a)).toFixed(1)},${(c + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ') + ' Z';
}

type Props = {
  size?: number;
  label?: string;
  sublabel?: string;
  pulsing?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
};

export function Blob({ size = 260, label, sublabel, pulsing, onPress, onLongPress, accessibilityLabel }: Props) {
  const path = useMemo(() => blobPath(size), [size]);
  const [scale] = useState(() => new Animated.Value(1));
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!pulsing) {
      scale.setValue(1);
      spin.setValue(0);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.07, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const rotate = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 30000, easing: Easing.linear, useNativeDriver: true }));
    pulse.start();
    rotate.start();
    return () => {
      pulse.stop();
      rotate.stop();
    };
  }, [pulsing, scale, spin]);

  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const fontSize = Math.round(size * 0.092);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={700}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [{ width: size, height: size, opacity: pressed ? 0.85 : 1 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.lift, { transform: [{ scale }, { rotate: rotation }] }]}>
        <Svg width={size} height={size}>
          <Path d={path} fill={blob.fill} stroke={blob.edge} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <View style={styles.labels} pointerEvents="none">
        {label ? <Text style={[styles.label, { fontSize, lineHeight: Math.round(fontSize * 1.15) }]}>{label}</Text> : null}
        {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A soft glow under the blob instead of an outline.
  lift: { shadowColor: '#7A4A26', shadowOpacity: 0.18, shadowRadius: 26, shadowOffset: { width: 0, height: 12 } },
  labels: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: '20%' },
  label: { fontFamily: blob.font, color: colors.ink, textAlign: 'center', letterSpacing: 0.5 },
  sublabel: { marginTop: 8, fontFamily: blob.fontLight, fontSize: 15, color: colors.ink, textAlign: 'center' },
});
