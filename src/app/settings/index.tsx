import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button, Choice, Muted } from '@/components/ui';
import { modelById } from '@/models/catalog';
import { useModelStatus } from '@/models/files';
import { usePlaces } from '@/storage/places';
import {
  CLAUDE_MODELS,
  getApiKey,
  setApiKey,
  updateSettings,
  useSettings,
  type ButtonGesture,
} from '@/storage/settings';
import { colors, fonts, pastel, radius, shadow, space } from '@/theme';

const GESTURES: { value: ButtonGesture; label: string }[] = [
  { value: 'single', label: '1 press' },
  { value: 'double', label: '2 presses' },
  { value: 'off', label: 'Off' },
];

// One setting: a soft card with a pastel icon tile, a title, a hint and its controls.
function Item({ title, hint, icon, tint, children }: { title: string; hint?: string; icon: IconName; tint: string; children?: ReactNode }) {
  return (
    <View style={styles.item}>
      <View style={styles.itemHead}>
        <View style={[styles.tile, { backgroundColor: tint }]}>
          <Icon name={icon} size={18} color={colors.ink} />
        </View>
        <Text style={styles.itemTitle}>{title}</Text>
      </View>
      {hint ? <Muted style={styles.hint}>{hint}</Muted> : null}
      {children}
    </View>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <Text style={styles.group}>{children}</Text>;
}

function Phrase({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <TextInput
      style={styles.input}
      defaultValue={value}
      onEndEditing={(e) => onChange(e.nativeEvent.text.trim().toLowerCase())}
      placeholder={placeholder}
      placeholderTextColor={colors.inkSoft}
      autoCapitalize="none"
      autoCorrect={false}
    />
  );
}

function LinkRow({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]} accessibilityRole="button">
      <Text style={styles.linkText}>{label}</Text>
      {detail ? <Muted>{detail}</Muted> : null}
      <Icon name="chevron" size={14} color={colors.inkSoft} />
    </Pressable>
  );
}

function ApiKeyField() {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [draft, setDraft] = useState('');
  useEffect(() => {
    getApiKey().then((k) => setSaved(!!k));
  }, []);
  return (
    <View style={{ gap: space.sm, marginTop: space.sm }}>
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        placeholder={saved ? 'API key saved · paste to replace' : 'Paste your Anthropic API key'}
        placeholderTextColor={colors.inkSoft}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button
          title="Save key"
          disabled={!draft.trim()}
          onPress={async () => {
            await setApiKey(draft);
            setDraft('');
            setSaved(true);
          }}
        />
        {saved ? (
          <Button
            title="Remove key"
            kind="secondary"
            onPress={async () => {
              await setApiKey('');
              setSaved(false);
            }}
          />
        ) : null}
      </View>
      <Muted>Stored in the iOS keychain. Requests go straight from this phone to the Claude API.</Muted>
    </View>
  );
}

function VoicePicker() {
  const settings = useSettings();
  const [voices, setVoices] = useState<Speech.Voice[]>([]);
  useEffect(() => {
    Speech.getAvailableVoicesAsync().then((all) =>
      setVoices(all.filter((v) => v.language.startsWith('en')).sort((a, b) => a.name.localeCompare(b.name))),
    );
  }, []);
  const current = voices.find((v) => v.identifier === settings.voiceId);
  const cycle = () => {
    if (!voices.length) return;
    const i = voices.findIndex((v) => v.identifier === settings.voiceId);
    const next = voices[(i + 1) % voices.length];
    updateSettings({ voiceId: next.identifier });
    Speech.stop();
    Speech.speak('This is how I will sound on your ride.', { voice: next.identifier, rate: settings.speechRate });
  };
  return (
    <View style={{ gap: space.sm }}>
      <LinkRow label="Reply voice" detail={current ? `${current.name} (${current.language})` : 'System default'} onPress={cycle} />
      <Choice
        value={String(settings.speechRate)}
        options={[
          { value: '0.9', label: 'Slower' },
          { value: '1', label: 'Normal' },
          { value: '1.15', label: 'Faster' },
        ]}
        onChange={(v) => updateSettings({ speechRate: Number(v) })}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const s = useSettings();
  const places = usePlaces();
  const status = useModelStatus();
  const insets = useSafeAreaInsets();
  const ready = (id: string) => (status[id] === 'done' ? 'downloaded' : 'not downloaded');

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]} keyboardShouldPersistTaps="handled">
        <Group>During a ride</Group>
        <Item icon="tap" tint={pastel.lavender} title="Wake button / phrase" hint="Starts a request. Headphone presses use the play/pause button on AirPods or wired earphones.">
          <Choice value={s.wakeButton} options={GESTURES} onChange={(v) => updateSettings({ wakeButton: v })} />
          <Phrase value={s.wakePhrase} onChange={(v) => updateSettings({ wakePhrase: v || 'hey ride' })} placeholder="hey ride" />
        </Item>

        <Item icon="micOff" tint={pastel.rose} title="Mute button / phrase" hint="Turns the microphone off until you press the button again or tap the screen.">
          <Choice value={s.muteButton} options={GESTURES} onChange={(v) => updateSettings({ muteButton: v })} />
          <Phrase value={s.mutePhrase} onChange={(v) => updateSettings({ mutePhrase: v || 'stop listening' })} placeholder="stop listening" />
        </Item>

        <Item icon="ear" tint={pastel.sky} title="Listening" hint="With 'After wake' the agent ignores what you say until you wake it; everything is still transcribed.">
          <Choice
            value={s.listenMode}
            options={[
              { value: 'wake', label: 'After wake' },
              { value: 'always', label: 'Always' },
            ]}
            onChange={(v) => updateSettings({ listenMode: v })}
          />
        </Item>

        <Item
          icon="shield"
          tint={pastel.sage}
          title="Safety level"
          hint="Watches the phone and AirPods for sudden movement (hard braking, swerving, a fall). The agent stops talking and waits until you say the resume phrase or press the wake button."
        >
          <Choice
            value={s.safetyLevel}
            options={[
              { value: 'off', label: 'Off' },
              { value: 'high', label: 'High' },
              { value: 'very-high', label: 'Very high' },
            ]}
            onChange={(v) => updateSettings({ safetyLevel: v })}
          />
          <Phrase value={s.resumePhrase} onChange={(v) => updateSettings({ resumePhrase: v || 'continue' })} placeholder="continue" />
        </Item>

        <Item icon="chat" tint={pastel.peach} title="How chatty" hint="How much the agent talks back during the ride.">
          <Choice
            value={s.chattiness}
            options={[
              { value: 'silent', label: 'Silent' },
              { value: 'brief', label: 'Brief' },
              { value: 'chatty', label: 'Chatty' },
            ]}
            onChange={(v) => updateSettings({ chattiness: v })}
          />
        </Item>

        <Group>Agent and voice</Group>
        <Item icon="sparkle" tint={pastel.lavender} title="Agent" hint="Default: on-device. Claude needs signal but understands much more.">
          <Choice
            value={s.agentProvider}
            options={[
              { value: 'local', label: 'On-device' },
              { value: 'claude', label: 'Claude (cloud)' },
            ]}
            onChange={(v) => updateSettings({ agentProvider: v })}
          />
          {s.agentProvider === 'local' ? (
            <LinkRow
              label={modelById(s.localModelId)?.label ?? s.localModelId}
              detail={ready(s.localModelId)}
              onPress={() => router.push('/settings/models')}
            />
          ) : (
            <>
              <Choice value={s.claudeModel} options={CLAUDE_MODELS.map((m) => ({ value: m.id, label: m.label }))} onChange={(v) => updateSettings({ claudeModel: v })} />
              <ApiKeyField />
            </>
          )}
        </Item>

        <Item icon="waveform" tint={pastel.butter} title="Voice model">
          <LinkRow
            label={modelById(s.sttModelId)?.label ?? s.sttModelId}
            detail={ready(s.sttModelId)}
            onPress={() => router.push('/settings/models')}
          />
          <VoicePicker />
        </Item>

        <Group>More</Group>
        <Item icon="puzzle" tint={pastel.peach} title="Add-ons">
          <View style={styles.addon}>
            <Text style={styles.linkText}>Strava</Text>
            <Muted>Coming soon. For now, export a ride’s GPX from its map and upload it.</Muted>
          </View>
        </Item>

        <Item icon="location" tint={pastel.sky} title="Location tracking" hint="Records your route and pins notes to where you said them.">
          <Switch value={s.locationTracking} onValueChange={(v) => updateSettings({ locationTracking: v })} trackColor={{ true: '#9CCB9F', false: colors.line }} />
        </Item>

        <Item icon="place" tint={pastel.sage} title="Saved locations">
          <LinkRow label="Manage places" detail={`${places.length} saved`} onPress={() => router.push('/settings/places')} />
        </Item>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.md, gap: space.sm + 4 },
  group: { marginTop: space.md, fontFamily: fonts.title, fontSize: 21, color: colors.ink },
  item: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    gap: space.sm + 2,
    ...shadow,
  },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  tile: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, lineHeight: 19 },
  input: { backgroundColor: colors.sunken, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 16, color: colors.ink },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  linkText: { flex: 1, fontSize: 16, fontWeight: '500', color: colors.ink },
  addon: { gap: 2 },
});
