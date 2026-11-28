import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Muted } from '@/components/ui';
import { confirm } from '@/lib/dialog';
import { deleteRide, useRidesIndex, type RideSummary } from '@/storage/rides';
import { colors, pastelCycle, radius, shadow, space } from '@/theme';

function duration(r: RideSummary) {
  if (!r.endedAt) return 'in progress';
  const min = Math.round((r.endedAt - r.startedAt) / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

export default function NotesList() {
  const rides = useRidesIndex();

  async function confirmDelete(r: RideSummary) {
    if (await confirm(`Delete “${r.title}”?`, 'Its notes, transcript and route will be removed from this phone.', 'Delete', true)) {
      deleteRide(r.id);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Notes" />
      <FlatList
        data={rides}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={rides.length ? <Muted style={styles.hint}>Your rides, newest first. Hold one to delete it.</Muted> : undefined}
        ListEmptyComponent={<Muted style={styles.empty}>No rides yet. Start one from the home screen.</Muted>}
        renderItem={({ item, index }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/notes/[id]', params: { id: item.id } })}
            onLongPress={() => confirmDelete(item)}
            style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }], opacity: 0.9 }]}
          >
            <View style={[styles.tile, { backgroundColor: pastelCycle[index % pastelCycle.length] }]}>
              <Icon name="notes" size={22} color={colors.ink} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.meta}>
                {new Date(item.startedAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                {duration(item)} · {item.noteCount} {item.noteCount === 1 ? 'file' : 'files'}
              </Text>
            </View>
            <Icon name="chevron" size={14} color={colors.inkSoft} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: space.md, paddingBottom: space.xl, gap: space.sm + 4 },
  hint: { marginBottom: space.xs },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  tile: { width: 48, height: 48, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 3 },
  title: { fontSize: 17, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 14, color: colors.inkSoft },
  empty: { padding: space.lg, textAlign: 'center' },
});
