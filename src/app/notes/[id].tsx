import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RideMap } from '@/components/RideMap';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button, Muted, SectionTitle } from '@/components/ui';
import { runResearch } from '@/agent/after-ride';
import { useSession } from '@/ride/session';
import { useSettings } from '@/storage/settings';
import { loadRide, noteFile, rideBundleFile, rideGpxFile, transcriptText, useRidesIndex, type Note } from '@/storage/rides';
import { colors, space } from '@/theme';

async function share(uri: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert('Sharing is not available on this device.');
    return;
  }
  await Sharing.shareAsync(uri, { mimeType, UTI: mimeType === 'text/markdown' ? 'net.daringfireball.markdown' : undefined });
}

export default function RideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const index = useRidesIndex(); // re-read the ride whenever it is saved (e.g. research finishing after the ride)
  const ride = useMemo(
    () => (session.ride?.id === id ? session.ride : loadRide(id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, index, session.ride],
  );
  const [copied, setCopied] = useState(false);
  const [researching, setResearching] = useState(false);
  const settings = useSettings();

  if (!ride) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Ride" />
        <Muted style={{ padding: space.lg }}>This ride could not be found.</Muted>
      </View>
    );
  }

  const transcript = transcriptText(ride);

  async function copyTranscript() {
    await Clipboard.setStringAsync(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const shareNote = (note: Note) => share(noteFile(ride.id, note).uri, 'text/markdown');
  const shareAll = () => share(rideBundleFile(ride).uri, 'text/markdown');
  function shareGpx() {
    const gpx = rideGpxFile(ride!);
    if (gpx) share(gpx.uri, 'application/gpx+xml');
  }

  const pending = ride.research.filter((r) => r.status !== 'done');
  const canResearch = !!ride.endedAt && pending.length > 0 && settings.agentProvider === 'claude' && !researching;

  async function researchNow() {
    setResearching(true);
    try {
      await runResearch(ride!.id, { retryFailed: true });
    } finally {
      setResearching(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={ride.title} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]}>
        <SectionTitle
          right={
            <Pressable onPress={copyTranscript} style={styles.iconButton} accessibilityLabel="Copy transcript" hitSlop={8}>
              <SymbolView name={copied ? 'checkmark' : 'doc.on.doc'} size={20} tintColor={colors.ink} />
            </Pressable>
          }
        >
          Transcript
        </SectionTitle>
        <ScrollView style={styles.transcript} nestedScrollEnabled>
          <Text style={styles.transcriptText} selectable>
            {transcript || 'Nothing was said on this ride.'}
          </Text>
        </ScrollView>

        <SectionTitle
          right={
            ride.notes.length ? (
              <Pressable onPress={shareAll} style={styles.shareAll} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.shareAllText}>Share all</Text>
                <SymbolView name="square.and.arrow.up" size={18} tintColor={colors.ink} />
              </Pressable>
            ) : null
          }
        >
          Files
        </SectionTitle>
        {ride.notes.length ? (
          <View style={styles.files}>
            {ride.notes.map((note) => (
              <Pressable key={note.name} onPress={() => shareNote(note)} style={styles.file} accessibilityLabel={`Share ${note.name}`}>
                <SymbolView name="square.and.arrow.up" size={16} tintColor={colors.awake} style={styles.fileShare} />
                <Text style={styles.fileName} numberOfLines={2}>
                  {note.name}
                </Text>
                <Text style={styles.fileExt}>.md</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Muted>The agent did not write any files on this ride.</Muted>
        )}
        {pending.length ? (
          <View style={{ marginTop: space.md, gap: space.sm }}>
            {pending.map((r) => (
              <Muted key={r.at}>
                {r.status === 'failed' ? '⚠ ' : '… '}Research: {r.topic}
                {r.note ? ` (${r.note})` : ''}
              </Muted>
            ))}
            {researching ? <Muted>Researching…</Muted> : null}
            {canResearch ? <Button title="Research now" kind="secondary" onPress={researchNow} /> : null}
          </View>
        ) : null}

        <SectionTitle
          right={
            ride.track.length > 1 ? (
              <Pressable onPress={shareGpx} style={styles.shareAll} hitSlop={8}>
                <Text style={styles.shareAllText}>GPX</Text>
                <SymbolView name="square.and.arrow.up" size={18} tintColor={colors.ink} />
              </Pressable>
            ) : null
          }
        >
          Map
        </SectionTitle>
        <RideMap track={ride.track} pins={ride.pins} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.md },
  iconButton: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 6, padding: 6 },
  transcript: { maxHeight: 220, backgroundColor: colors.panel, borderWidth: 1.5, borderColor: colors.ink, padding: space.md },
  transcriptText: { fontSize: 14, lineHeight: 20, fontFamily: 'Menlo' },
  shareAll: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shareAllText: { fontSize: 15, fontWeight: '700', textTransform: 'uppercase' },
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  file: {
    width: 96,
    height: 96,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 14,
    padding: space.sm,
    justifyContent: 'center',
  },
  fileShare: { position: 'absolute', top: 6, right: 6 },
  fileName: { fontSize: 13, fontWeight: '600' },
  fileExt: { fontSize: 12, color: colors.muted },
});
