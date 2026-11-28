import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Blob } from '@/components/Blob';
import { Icon } from '@/components/Icon';
import { confirm } from '@/lib/dialog';
import { Tray } from '@/components/Tray';
import { endRide, startRide, toggleMute, useSession, wake, type Phase } from '@/ride/session';
import { blob, colors, fonts, pastel, radius, shadow, space } from '@/theme';

const BLOB: Record<Phase, { color: string; label: string }> = {
  idle: { color: blob.idle, label: 'Tap to start ride' },
  loading: { color: blob.loading, label: 'Starting…' },
  listening: { color: blob.listening, label: 'Tap or use wake button' },
  awake: { color: blob.awake, label: 'Listening…' },
  thinking: { color: blob.thinking, label: 'Thinking…' },
  speaking: { color: blob.thinking, label: 'Speaking' },
  muted: { color: blob.muted, label: 'Muted' },
  safety: { color: blob.safety, label: 'Paused' },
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
  const look = BLOB[session.phase];

  function onPress() {
    if (!riding) startRide();
    else if (session.phase === 'muted') toggleMute();
    else wake();
  }

  async function confirmEnd() {
    if (!riding) return;
    if (!(await confirm('End ride?', 'Your notes, transcript and route will be saved.', 'End ride', true))) return;
    const id = await endRide();
    if (id) router.push({ pathname: '/notes/[id]', params: { id } });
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
          label={look.label}
          sublabel={riding ? 'Hold to end ride' : undefined}
          color={look.color}
          pulsing={session.phase === 'listening' || session.phase === 'awake'}
          onPress={onPress}
          onLongPress={confirmEnd}
          accessibilityLabel={riding ? `${look.label}. Double tap to talk, hold to end the ride.` : 'Start ride'}
        />
        <View style={styles.live}>
          {session.status ? <Text style={styles.status}>{session.status}</Text> : null}
          {session.heard ? (
            <View style={[styles.bubble, { backgroundColor: pastel.lavender }]}>
              <Text style={styles.heard}>“{session.heard}”</Text>
            </View>
          ) : null}
          {session.said ? (
            <View style={[styles.bubble, styles.saidBubble]}>
              <Icon name="speaker" size={16} color={colors.ink} />
              <Text style={styles.said}>{session.said}</Text>
            </View>
          ) : null}
        </View>
        {riding ? (
          <Pressable
            onPress={toggleMute}
            style={({ pressed }) => [styles.mute, session.phase === 'muted' && { backgroundColor: pastel.rose }, pressed && { opacity: 0.75 }]}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Icon name={session.phase === 'muted' ? 'micOff' : 'mic'} size={20} color={colors.ink} />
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
  top: { alignItems: 'center', minHeight: 72, paddingTop: space.md },
  timer: { fontFamily: fonts.title, fontSize: 40, color: colors.ink, fontVariant: ['tabular-nums'] },
  title: { color: colors.inkSoft, fontSize: 15, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  live: { minHeight: 110, marginTop: space.lg, alignItems: 'center', gap: space.sm, alignSelf: 'stretch' },
  status: { color: colors.inkSoft, fontSize: 15, textAlign: 'center' },
  bubble: { maxWidth: '100%', paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.md },
  saidBubble: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: pastel.peach },
  heard: { fontSize: 16, fontStyle: 'italic', color: colors.ink, textAlign: 'center' },
  said: { fontSize: 16, color: colors.ink, flexShrink: 1 },
  mute: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow,
  },
  muteText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  handle: { alignItems: 'center', paddingVertical: space.md },
  handlePill: { borderRadius: radius.pill, paddingHorizontal: 20, paddingVertical: 6, backgroundColor: pastel.lavender },
  handleDots: { fontSize: 14, fontWeight: '900', letterSpacing: 3, color: colors.ink },
});
