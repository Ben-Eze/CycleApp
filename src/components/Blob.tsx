import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

// The wavy "cloud" button from the sketches: a circle with seven soft lobes.
function blobPath(size: number, lobes = 7, wobble = 0.09): string {
  const c = size / 2;
  const r = size * 0.42;
  const steps = 140;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + wobble * Math.sin(lobes * a));
    pts.push(`${i ? 'L' : 'M'}${(c + rr * Math.cos(a)).toFixed(1)},${(c + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ') + ' Z';
}

type Props = {
  size?: number;
  label?: string;
  sublabel?: string;
  color?: string; // fill; white when idle
  pulsing?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
};

export function Blob({ size = 260, label, sublabel, color, pulsing, onPress, onLongPress, accessibilityLabel }: Props) {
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
        Animated.timing(scale, { toValue: 1.05, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const rotate = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true }));
    pulse.start();
    rotate.start();
    return () => {
      pulse.stop();
      rotate.stop();
    };
  }, [pulsing, scale, spin]);

  const filled = !!color;
  const textColor = filled ? '#fff' : colors.ink;
  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={700}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [{ width: size, height: size, opacity: pressed ? 0.85 : 1 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }, { rotate: rotation }] }]}>
        <Svg width={size} height={size}>
          <Path d={path} fill={color ?? colors.bg} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <View style={styles.labels} pointerEvents="none">
        {label ? <Text style={[styles.label, { color: textColor }]}>{label}</Text> : null}
        {sublabel ? <Text style={[styles.sublabel, { color: textColor }]}>{sublabel}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  labels: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: '22%' },
  label: { fontSize: 20, fontWeight: '700', textAlign: 'center', letterSpacing: 1, textTransform: 'uppercase' },
  sublabel: { marginTop: 6, fontSize: 14, textAlign: 'center', opacity: 0.9 },
});
