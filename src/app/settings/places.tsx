import * as Location from 'expo-location';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ScreenHeader } from '@/components/ScreenHeader';
import { Button, Muted } from '@/components/ui';
import { addPlace, removePlace, usePlaces } from '@/storage/places';
import { colors, space } from '@/theme';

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
      Alert.alert('Could not add place', String(e instanceof Error ? e.message : e));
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
      Alert.alert('Could not add place', String(e instanceof Error ? e.message : e));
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
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Name (Home, Office…)" placeholderTextColor={colors.muted} />
            <Button title="Add where I am now" disabled={!name.trim() || busy} onPress={addHere} />
            <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="…or an address" placeholderTextColor={colors.muted} />
            <Button title="Add address" kind="secondary" disabled={!address.trim() || busy} onPress={addByAddress} />
            <Muted>The agent knows how far you are from these places, and they show on ride maps.</Muted>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <SymbolView name="tree.fill" size={20} tintColor={colors.riding} />
            <Text style={styles.name}>{item.name}</Text>
            <Pressable onPress={() => removePlace(item.id)} hitSlop={10} accessibilityLabel={`Remove ${item.name}`}>
              <SymbolView name="trash" size={18} tintColor={colors.muted} />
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
  form: { gap: space.sm, marginBottom: space.lg },
  input: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.faint },
  name: { flex: 1, fontSize: 17 },
});
