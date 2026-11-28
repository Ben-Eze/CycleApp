import { router } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/components/ScreenHeader';
import { Muted } from '@/components/ui';
import { deleteRide, useRidesIndex, type RideSummary } from '@/storage/rides';
import { colors, space } from '@/theme';

function duration(r: RideSummary) {
  if (!r.endedAt) return 'in progress';
  const min = Math.round((r.endedAt - r.startedAt) / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

export default function NotesList() {
  const rides = useRidesIndex();

  function confirmDelete(r: RideSummary) {
    Alert.alert(`Delete “${r.title}”?`, 'Its notes, transcript and route will be removed from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteRide(r.id) },
    ]);
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Notes" />
      <FlatList
        data={rides}
        keyExtractor={(r) => r.id}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={<Muted style={styles.empty}>No rides yet. Start one from the home screen.</Muted>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/notes/[id]', params: { id: item.id } })}
            onLongPress={() => confirmDelete(item)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.panel }]}
          >
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>
              {new Date(item.startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {duration(item)} ·{' '}
              {item.noteCount} {item.noteCount === 1 ? 'file' : 'files'}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { paddingHorizontal: space.md, paddingVertical: space.lg },
  sep: { height: 1.5, backgroundColor: colors.ink },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  meta: { marginTop: 4, color: colors.muted },
  empty: { padding: space.lg, textAlign: 'center' },
});
