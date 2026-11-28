import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, pastel, radius, shadow, space } from '@/theme';
import { Icon, type IconName } from './Icon';

const ITEMS: { label: string; icon: IconName; tint: string; href: '/notes' | '/plan' | '/settings' }[] = [
  { label: 'Notes', icon: 'notes', tint: pastel.peach, href: '/notes' },
  { label: 'Plan ride', icon: 'plan', tint: pastel.sage, href: '/plan' },
  { label: 'Settings', icon: 'settings', tint: pastel.sky, href: '/settings' },
];

// The menu revealed by the handle on the home screen: a floating, rounded dock.
export function Tray() {
  return (
    <View style={styles.dock}>
      {ITEMS.map((item) => (
        <Pressable
          key={item.href}
          onPress={() => router.push(item.href)}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] }]}
        >
          <View style={[styles.iconTile, { backgroundColor: item.tint }]}>
            <Icon name={item.icon} size={28} color={colors.ink} />
          </View>
          <Text style={styles.label}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.xl,
    backgroundColor: pastel.lavender,
    ...shadow,
  },
  item: { alignItems: 'center', gap: 6, minWidth: 84 },
  iconTile: { width: 60, height: 60, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
});
