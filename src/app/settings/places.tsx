import * as Location from 'expo-location';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { notify } from '@/lib/dialog';
import { Button, Muted } from '@/components/ui';
import { addPlace, removePlace, usePlaces } from '@/storage/places';
import { colors, pastel, radius, shadow, space } from '@/theme';

// Saved locations: added where you stand, or by address.
export default function PlacesScreen() {
  const places = usePlaces();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);

  async function addHere() {
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Location permission was not granted.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      addPlace({ name: name.trim(), latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      setName('');
    } catch (e) {
      notify('Could not add place', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  async function addByAddress() {
    setBusy(true);
    try {
      const [hit] = await Location.geocodeAsync(address);
      if (!hit) throw new Error('Address not found.');
      addPlace({ name: name.trim() || address.trim(), latitude: hit.latitude, longitude: hit.longitude });
      setName('');
      setAddress('');
    } catch (e) {
      notify('Could not add place', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Saved places" />
      <FlatList
        data={places}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.body}
        ListHeaderComponent={
          <View style={styles.form}>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Name (Home, Office…)" placeholderTextColor={colors.inkSoft} />
            <Button title="Add where I am now" disabled={!name.trim() || busy} onPress={addHere} />
            <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="…or an address" placeholderTextColor={colors.inkSoft} />
            <Button title="Add address" kind="secondary" disabled={!address.trim() || busy} onPress={addByAddress} />
            <Muted>The agent knows how far you are from these places, and they show on ride maps.</Muted>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.tile}>
              <Icon name="place" size={18} color={colors.ink} />
            </View>
            <Text style={styles.name}>{item.name}</Text>
            <Pressable onPress={() => removePlace(item.id)} hitSlop={10} accessibilityLabel={`Remove ${item.name}`}>
              <Icon name="trash" size={18} color={colors.inkSoft} />
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: space.md },
  form: {
    gap: space.sm + 2,
    marginBottom: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    ...shadow,
  },
  input: { backgroundColor: colors.sunken, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    padding: space.sm + 4,
    marginBottom: space.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tile: { width: 36, height: 36, borderRadius: 13, backgroundColor: pastel.sage, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 17, color: colors.ink },
});
