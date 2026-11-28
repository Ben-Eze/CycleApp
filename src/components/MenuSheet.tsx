import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, pastel, radius, shadow, space } from '@/theme';
import { Icon, type IconName } from './Icon';

const ITEMS: { label: string; icon: IconName; href: '/notes' | '/plan' | '/settings' }[] = [
  { label: 'Notes', icon: 'notes', href: '/notes' },
  { label: 'Start new ride', icon: 'plan', href: '/plan' },
  { label: 'Settings', icon: 'settings', href: '/settings' },
];

// Height of the always-visible bar with the arrow (above the home indicator), and of the menu it reveals.
export const MENU_BAR_HEIGHT = 44;
const PANEL_HEIGHT = 128;

// A bar along the bottom of the home screen. Swipe it up (or tap it) to slide out the menu;
// swipe it down (or tap again) to tuck it away.
export function MenuSheet() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const [sheet] = useState(() => {
    const y = new Animated.Value(PANEL_HEIGHT); // PANEL_HEIGHT = closed, 0 = open
    let from = PANEL_HEIGHT;
    let current = PANEL_HEIGHT;
    y.addListener(({ value }) => {
      current = value;
    });
    const settle = (toOpen: boolean) => {
      setOpen(toOpen);
      Animated.spring(y, { toValue: toOpen ? 0 : PANEL_HEIGHT, useNativeDriver: true, bounciness: 3, speed: 16 }).start();
    };
    const pan = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        y.stopAnimation();
        from = current;
      },
      onPanResponderMove: (_, g) => y.setValue(Math.min(PANEL_HEIGHT, Math.max(0, from + g.dy))),
      onPanResponderRelease: (_, g) => {
        const position = Math.min(PANEL_HEIGHT, Math.max(0, from + g.dy));
        settle(g.vy < -0.3 || (g.vy <= 0.3 && position < PANEL_HEIGHT / 2));
      },
      onPanResponderTerminate: () => settle(current < PANEL_HEIGHT / 2),
    });
    const itemsOpacity = y.interpolate({ inputRange: [0, PANEL_HEIGHT * 0.7, PANEL_HEIGHT], outputRange: [1, 0, 0] });
    return { y, pan, settle, itemsOpacity };
  });

  function go(href: (typeof ITEMS)[number]['href']) {
    sheet.settle(false);
    router.push(href);
  }

  return (
    <Animated.View
      {...sheet.pan.panHandlers}
      style={[
        styles.sheet,
        { height: MENU_BAR_HEIGHT + PANEL_HEIGHT + insets.bottom, paddingBottom: insets.bottom, transform: [{ translateY: sheet.y }] },
      ]}
    >
      <Pressable
        onPress={() => sheet.settle(!open)}
        style={styles.bar}
        accessibilityRole="button"
        accessibilityLabel={open ? 'Hide menu' : 'Show menu'}
        accessibilityState={{ expanded: open }}
      >
        <Icon name={open ? 'chevronDown' : 'chevronUp'} size={18} color={colors.ink} />
      </Pressable>
      {/* Fades out as the bar goes down, so no icons show above the home indicator when it is closed. */}
      <Animated.View style={[styles.items, { opacity: sheet.itemsOpacity }]} pointerEvents={open ? 'auto' : 'none'}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.href}
            onPress={() => go(item.href)}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] }]}
          >
            <View style={styles.iconTile}>
              <Icon name={item.icon} size={28} color={colors.ink} />
            </View>
            <Text style={styles.label}>{item.label}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: pastel.lavender,
    ...shadow,
  },
  bar: { height: MENU_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  items: { height: PANEL_HEIGHT, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start', paddingHorizontal: space.sm },
  item: { alignItems: 'center', gap: 6, width: 104 },
  iconTile: {
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, textAlign: 'center' },
});
