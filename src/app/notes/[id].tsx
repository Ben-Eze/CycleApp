import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { runResearch } from '@/agent/after-ride';
import { Icon } from '@/components/Icon';
import { RideMap } from '@/components/RideMap';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button, Card, Muted, PillButton, SectionTitle } from '@/components/ui';
import { notify, promptText } from '@/lib/dialog';
import { renameRide } from '@/ride/live';
import { useSession } from '@/ride/session';
import { loadRide, noteUri, rideBundleUri, rideGpxUri, transcriptText, useRidesIndex, type Note } from '@/storage/rides';
import { useSettings } from '@/storage/settings';
import { colors, pastel, pastelCycle, radius, shadow, space } from '@/theme';

async function share(uri: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync())) {
    notify('Sharing is not available on this device.');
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
  const started = new Date(ride.startedAt);
  const minutes = ride.endedAt ? Math.round((ride.endedAt - ride.startedAt) / 60000) : null;

  async function rename() {
    const title = await promptText('Rename ride', 'Give this ride a new title.', ride!.title);
    if (title?.trim()) renameRide(ride!.id, title);
  }

  async function copyTranscript() {
    await Clipboard.setStringAsync(transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const shareNote = (note: Note) => share(noteUri(ride.id, note), 'text/markdown');
  const shareAll = () => share(rideBundleUri(ride), 'text/markdown');
  function shareGpx() {
    const gpx = rideGpxUri(ride!);
    if (gpx) share(gpx, 'application/gpx+xml');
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
      <ScreenHeader
        title={ride.title}
        right={
          <Pressable onPress={rename} hitSlop={8} accessibilityRole="button" accessibilityLabel="Rename ride" style={styles.roundButton}>
            <Icon name="edit" size={18} color={colors.ink} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]}>
        <Muted>
          {started.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} ·{' '}
          {started.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          {minutes !== null ? ` · ${minutes} min` : ' · in progress'}
        </Muted>

        <SectionTitle
          right={
            <PillButton
              label={copied ? 'Copied' : 'Copy'}
              onPress={copyTranscript}
              icon={<Icon name={copied ? 'check' : 'copy'} size={15} color={colors.ink} />}
              accessibilityLabel="Copy transcript"
            />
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
              <PillButton label="Share all" tint={pastel.sky} onPress={shareAll} icon={<Icon name="share" size={15} color={colors.ink} />} />
            ) : null
          }
        >
          Files
        </SectionTitle>
        {ride.notes.length ? (
          <View style={styles.files}>
            {ride.notes.map((note, i) => (
              <Pressable
                key={note.name}
                onPress={() => shareNote(note)}
                accessibilityLabel={`Share ${note.name}`}
                style={({ pressed }) => [styles.file, { backgroundColor: pastelCycle[i % pastelCycle.length] }, pressed && { opacity: 0.8 }]}
              >
                <View style={styles.fileShare}>
                  <Icon name="share" size={14} color={colors.ink} />
                </View>
                <Text style={styles.fileName} numberOfLines={3}>
                  {note.name}
                </Text>
                <Text style={styles.fileExt}>{note.lines.length} lines · .md</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Muted>The agent did not write any files on this ride.</Muted>
        )}
        {pending.length ? (
          <Card tint={pastel.butter} style={{ marginTop: space.md, gap: space.sm }}>
            {pending.map((r) => (
              <Text key={r.at} style={styles.research}>
                {r.status === 'failed' ? 'Research failed: ' : 'Researching after the ride: '}
                {r.topic}
                {r.note ? ` (${r.note})` : ''}
              </Text>
            ))}
            {researching ? <Text style={styles.research}>Researching…</Text> : null}
            {canResearch ? <Button title="Research now" onPress={researchNow} /> : null}
          </Card>
        ) : null}

        <SectionTitle
          right={
            ride.track.length > 1 ? (
              <PillButton label="GPX" tint={pastel.sage} onPress={shareGpx} icon={<Icon name="share" size={15} color={colors.ink} />} />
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
  roundButton: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  transcript: { maxHeight: 240, backgroundColor: colors.sunken, borderRadius: radius.lg, padding: space.md },
  transcriptText: { fontSize: 13, lineHeight: 20, fontFamily: 'Menlo', color: colors.ink },
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm + 4 },
  file: { width: 104, height: 112, borderRadius: radius.lg, padding: space.sm + 4, justifyContent: 'flex-end', gap: 4 },
  fileShare: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: { fontSize: 14, fontWeight: '600', color: colors.ink },
  fileExt: { fontSize: 12, color: colors.inkSoft },
  research: { fontSize: 14, color: colors.ink },
});
