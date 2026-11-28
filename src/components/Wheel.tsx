import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, wheel } from '@/theme';

// Spokes laced like a real bike wheel: each runs from the hub to the rim at an angle (tangential),
// alternating direction, rather than straight out from the centre.
const SPOKES = 24;
const LACING = 0.7; // radians between a spoke's hub end and rim end

function spokesPath(c: number, hubR: number, rimR: number): string {
  const parts: string[] = [];
  for (let i = 0; i < SPOKES; i++) {
    const a = (i / SPOKES) * Math.PI * 2;
    const b = a + (i % 2 ? LACING : -LACING);
    parts.push(
      `M${(c + hubR * Math.cos(a)).toFixed(1)},${(c + hubR * Math.sin(a)).toFixed(1)}` +
        `L${(c + rimR * Math.cos(b)).toFixed(1)},${(c + rimR * Math.sin(b)).toFixed(1)}`,
    );
  }
  return parts.join(' ');
}

type Props = {
  size?: number;
  label?: string;
  sublabel?: string;
  spinning?: boolean; // spins slowly and pulses
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
};

// The main button: a bike wheel. While riding it turns slowly and gently pulses; the label stays upright.
export function Wheel({ size = 260, label, sublabel, spinning, onPress, onLongPress, accessibilityLabel }: Props) {
  const c = size / 2;
  const tyreR = size * 0.43;
  const tyreWidth = size * 0.075;
  const rimR = tyreR - tyreWidth / 2;
  const hubR = size * 0.05;
  const spokes = useMemo(() => spokesPath(c, hubR * 0.8, rimR - 1), [c, hubR, rimR]);

  const [scale] = useState(() => new Animated.Value(1));
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!spinning) {
      scale.setValue(1);
      spin.setValue(0);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.06, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const rotate = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    pulse.start();
    rotate.start();
    return () => {
      pulse.stop();
      rotate.stop();
    };
  }, [spinning, scale, spin]);

  const rotation = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const fontSize = Math.round(size * 0.088);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={700}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [{ width: size, height: size, opacity: pressed ? 0.85 : 1 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}>
        <View style={[StyleSheet.absoluteFill, styles.lift]}>
          <Svg width={size} height={size}>
            <Circle cx={c} cy={c} r={rimR} fill={wheel.face} />
          </Svg>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate: rotation }] }]}>
          <Svg width={size} height={size}>
            <Path d={spokes} stroke={wheel.spoke} strokeWidth={1.4} strokeLinecap="round" />
            <Circle cx={c} cy={c} r={tyreR} fill="none" stroke={wheel.tyre} strokeWidth={tyreWidth} />
            <Circle cx={c} cy={c} r={rimR} fill="none" stroke={wheel.rim} strokeWidth={1.5} />
            <Circle cx={c} cy={c} r={hubR} fill={wheel.hub} />
            <Circle cx={c} cy={c} r={hubR * 0.4} fill={wheel.tyre} />
          </Svg>
        </Animated.View>
      </Animated.View>
      <View style={styles.labels} pointerEvents="none">
        {label ? <Text style={[styles.label, { fontSize, lineHeight: Math.round(fontSize * 1.15) }]}>{label}</Text> : null}
        {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A soft glow under the wheel.
  lift: { borderRadius: 999, shadowColor: '#7A4A26', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } },
  labels: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: '22%' },
  label: { fontFamily: wheel.font, color: colors.ink, textAlign: 'center', letterSpacing: 0.5, marginTop: '18%' },
  sublabel: { marginTop: 4, fontFamily: wheel.fontLight, fontSize: 14, color: colors.ink, textAlign: 'center' },
});
