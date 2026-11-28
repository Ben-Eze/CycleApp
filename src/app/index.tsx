import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Blob } from '@/components/Blob';
import { Tray } from '@/components/Tray';
import { endRide, startRide, toggleMute, useSession, wake, type Phase } from '@/ride/session';
import { colors, space } from '@/theme';

const BLOB: Record<Phase, { color?: string; label: string }> = {
  idle: { label: 'Tap to start ride' },
  loading: { color: colors.paused, label: 'Starting…' },
  listening: { color: colors.riding, label: 'Tap or use wake button' },
  awake: { color: colors.awake, label: 'Listening…' },
  thinking: { color: colors.thinking, label: 'Thinking…' },
  speaking: { color: colors.thinking, label: 'Speaking' },
  muted: { color: colors.paused, label: 'Muted' },
  safety: { color: colors.danger, label: 'Paused' },
};

function useElapsed(since: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [since]);
  if (!since) return '';
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const hh = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return hh ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function Home() {
  const session = useSession();
  const [trayOpen, setTrayOpen] = useState(false);
  const riding = session.phase !== 'idle';
  const elapsed = useElapsed(session.ride?.startedAt ?? null);
  const blob = BLOB[session.phase];

  function onPress() {
    if (!riding) startRide();
    else if (session.phase === 'muted') toggleMute();
    else wake();
  }

  function confirmEnd() {
    if (!riding) return;
    Alert.alert('End ride?', 'Your notes, transcript and route will be saved.', [
      { text: 'Keep riding', style: 'cancel' },
      {
        text: 'End ride',
        style: 'destructive',
        onPress: async () => {
          const id = await endRide();
          if (id) router.push({ pathname: '/notes/[id]', params: { id } });
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        {riding ? (
          <>
            <Text style={styles.timer}>{elapsed}</Text>
            <Text style={styles.title} numberOfLines={1}>
              {session.ride?.title}
            </Text>
          </>
        ) : null}
      </View>

      <View style={styles.center}>
        <Blob
          label={blob.label}
          sublabel={riding ? 'Hold to end ride' : undefined}
          color={blob.color}
          pulsing={session.phase === 'listening' || session.phase === 'awake'}
          onPress={onPress}
          onLongPress={confirmEnd}
          accessibilityLabel={riding ? `${blob.label}. Double tap to talk, hold to end the ride.` : 'Start ride'}
        />
        <View style={styles.live}>
          {session.status ? <Text style={styles.status}>{session.status}</Text> : null}
          {session.heard ? <Text style={styles.heard}>“{session.heard}”</Text> : null}
          {session.said ? <Text style={styles.said}>🔊 {session.said}</Text> : null}
        </View>
        {riding ? (
          <Pressable onPress={toggleMute} style={styles.mute} accessibilityRole="button" hitSlop={8}>
            <SymbolView
              name={session.phase === 'muted' ? 'mic.slash.fill' : 'mic.fill'}
              size={22}
              tintColor={session.phase === 'muted' ? colors.danger : colors.ink}
            />
            <Text style={styles.muteText}>{session.phase === 'muted' ? 'Unmute' : 'Mute'}</Text>
          </Pressable>
        ) : null}
      </View>

      {trayOpen ? <Tray /> : null}
      <Pressable
        onPress={() => setTrayOpen((o) => !o)}
        style={styles.handle}
        accessibilityRole="button"
        accessibilityLabel={trayOpen ? 'Hide menu' : 'Show menu'}
        hitSlop={16}
      >
        <View style={styles.handlePill}>
          <Text style={styles.handleDots}>• • •</Text>
        </View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { alignItems: 'center', minHeight: 64, paddingTop: space.md },
  timer: { fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  title: { color: colors.muted, fontSize: 15 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  live: { minHeight: 96, marginTop: space.md, alignItems: 'center', gap: space.xs },
  status: { color: colors.muted, fontSize: 15 },
  heard: { fontSize: 17, fontStyle: 'italic', textAlign: 'center' },
  said: { fontSize: 16, textAlign: 'center' },
  mute: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm },
  muteText: { fontSize: 16, fontWeight: '600' },
  handle: { alignItems: 'center', paddingVertical: space.md },
  handlePill: { borderWidth: 2, borderColor: colors.ink, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 2 },
  handleDots: { fontSize: 16, fontWeight: '900', letterSpacing: 2 },
});
