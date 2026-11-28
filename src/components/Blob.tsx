import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { blob, colors } from '@/theme';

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

// React Native text has no outline, so the outline is the same text drawn in the outline colour,
// nudged in eight directions behind the real text.
const OUTLINE_OFFSETS = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
  [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7],
];

function OutlinedText({ children, style, outline, width }: { children: string; style: TextStyle; outline: string; width: number }) {
  return (
    <View>
      {OUTLINE_OFFSETS.map(([x, y], i) => (
        <Text
          key={i}
          aria-hidden
          style={[style, styles.outline, { color: outline, transform: [{ translateX: x * width }, { translateY: y * width }] }]}
        >
          {children}
        </Text>
      ))}
      <Text style={style}>{children}</Text>
    </View>
  );
}

type Props = {
  size?: number;
  label?: string;
  sublabel?: string;
  color: string; // fill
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
        Animated.timing(scale, { toValue: 1.07, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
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

  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const fontSize = Math.round(size * 0.092);
  const labelStyle: TextStyle = { ...styles.label, fontSize, lineHeight: Math.round(fontSize * 1.15) };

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
          <Path d={path} fill={color} stroke={blob.edge} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
      <View style={styles.labels} pointerEvents="none">
        {label ? (
          <OutlinedText style={labelStyle} outline={blob.labelOutline} width={Math.max(2, size / 90)}>
            {label}
          </OutlinedText>
        ) : null}
        {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A soft glow under the blob instead of an outline.
  lift: { shadowColor: '#5A4632', shadowOpacity: 0.16, shadowRadius: 26, shadowOffset: { width: 0, height: 12 } },
  labels: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: '20%' },
  label: { fontFamily: blob.font, color: colors.ink, textAlign: 'center', letterSpacing: 0.5 },
  outline: { position: 'absolute', top: 0, left: 0, right: 0 },
  sublabel: { marginTop: 8, fontFamily: blob.fontLight, fontSize: 15, color: colors.ink, textAlign: 'center' },
});
