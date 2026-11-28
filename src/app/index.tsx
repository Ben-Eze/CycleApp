import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wheel } from '@/components/Wheel';
import { Icon } from '@/components/Icon';
import { MENU_BAR_HEIGHT, MenuSheet } from '@/components/MenuSheet';
import { confirm } from '@/lib/dialog';
import { endRide, startRide, toggleMute, useSession, wake, type Phase } from '@/ride/session';
import { colors, fonts, pastel, radius, shadow, space } from '@/theme';

// The wheel stays the same orange; its label says what is happening.
const LABEL: Record<Phase, string> = {
  idle: 'Tap to start ride',
  loading: 'Starting…',
  listening: 'Tap or use wake button',
  awake: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking',
  muted: 'Muted',
  safety: 'Paused',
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
  const insets = useSafeAreaInsets();
  const riding = session.phase !== 'idle';
  const elapsed = useElapsed(session.ride?.startedAt ?? null);
  const label = LABEL[session.phase];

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
    <SafeAreaView style={[styles.screen, { paddingBottom: MENU_BAR_HEIGHT + insets.bottom }]} edges={['top']}>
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
        <Wheel
          label={label}
          sublabel={riding ? 'Hold to end ride' : undefined}
          spinning={['listening', 'awake', 'thinking', 'speaking'].includes(session.phase)}
          onPress={onPress}
          onLongPress={confirmEnd}
          accessibilityLabel={riding ? `${label}. Double tap to talk, hold to end the ride.` : 'Start ride'}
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

      <MenuSheet />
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
});
