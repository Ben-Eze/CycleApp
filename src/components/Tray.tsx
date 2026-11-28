import { router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space } from '@/theme';

const ITEMS: { label: string; icon: SFSymbol; href: '/notes' | '/plan' | '/settings' }[] = [
  { label: 'Notes', icon: 'doc.text', href: '/notes' },
  { label: 'Plan ride', icon: 'plus.square', href: '/plan' },
  { label: 'Settings', icon: 'gearshape', href: '/settings' },
];

// The three buttons revealed by the "⋯" handle on the home screen.
export function Tray() {
  return (
    <View style={styles.tray}>
      {ITEMS.map((item) => (
        <Pressable
          key={item.href}
          onPress={() => router.push(item.href)}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.label}>{item.label}</Text>
          <View style={styles.iconBox}>
            <SymbolView name={item.icon} size={34} tintColor={colors.ink} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 2,
    borderTopColor: colors.ink,
    paddingTop: space.md,
    paddingHorizontal: space.md,
  },
  item: { alignItems: 'center', gap: space.xs },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  iconBox: { borderWidth: 2, borderColor: colors.ink, borderRadius: 8, padding: 10 },
});
