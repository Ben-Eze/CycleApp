import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme';

// Back arrow + title bar, as drawn at the top of every sub-screen in the sketches.
export function ScreenHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + space.sm }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
      >
        <SymbolView name="arrow.left" size={26} tintColor={colors.ink} weight="semibold" />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title ?? ''}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    backgroundColor: colors.bg,
  },
  back: { width: 44 },
  title: { flex: 1, fontSize: 24, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  right: { minWidth: 44, alignItems: 'flex-end' },
});
