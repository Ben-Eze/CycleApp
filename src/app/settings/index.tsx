import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { colors, space } from '@/theme';

const GESTURES: { value: ButtonGesture; label: string }[] = [
  { value: 'single', label: '1 press' },
  { value: 'double', label: '2 presses' },
  { value: 'triple', label: '3 presses' },
  { value: 'off', label: 'Off' },
];

// One bullet of the settings list from the sketch.
function Item({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <View style={styles.item}>
      <Text style={styles.itemTitle}>• {title}</Text>
      {hint ? <Muted style={styles.hint}>{hint}</Muted> : null}
      {children}
    </View>
  );
}

function Phrase({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <TextInput
      style={styles.input}
      defaultValue={value}
      onEndEditing={(e) => onChange(e.nativeEvent.text.trim().toLowerCase())}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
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
      <SymbolView name="chevron.right" size={16} tintColor={colors.muted} />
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
        placeholderTextColor={colors.muted}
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
        <Item title="Wake button / phrase" hint="Starts a request. Headphone presses use the play/pause button on AirPods or wired earphones.">
          <Choice value={s.wakeButton} options={GESTURES} onChange={(v) => updateSettings({ wakeButton: v })} />
          <Phrase value={s.wakePhrase} onChange={(v) => updateSettings({ wakePhrase: v || 'hey ride' })} placeholder="hey ride" />
        </Item>

        <Item title="Mute button / phrase" hint="Turns the microphone off until you press the button again or tap the screen.">
          <Choice value={s.muteButton} options={GESTURES} onChange={(v) => updateSettings({ muteButton: v })} />
          <Phrase value={s.mutePhrase} onChange={(v) => updateSettings({ mutePhrase: v || 'stop listening' })} placeholder="stop listening" />
        </Item>

        <Item title="Listening" hint="With 'After wake' the agent ignores what you say until you wake it; everything is still transcribed.">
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

        <Item title="How chatty" hint="How much the agent talks back during the ride.">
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

        <Item title="Agent" hint="Default: on-device. Claude needs signal but understands much more.">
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

        <Item title="Voice model">
          <LinkRow
            label={modelById(s.sttModelId)?.label ?? s.sttModelId}
            detail={ready(s.sttModelId)}
            onPress={() => router.push('/settings/models')}
          />
          <VoicePicker />
        </Item>

        <Item title="Add-ons">
          <View style={styles.addon}>
            <Text style={styles.linkText}>Strava</Text>
            <Muted>Coming soon. For now, export a ride’s GPX from its map and upload it.</Muted>
          </View>
        </Item>

        <Item title="Turn on location tracking" hint="Records your route and pins notes to where you said them.">
          <Switch value={s.locationTracking} onValueChange={(v) => updateSettings({ locationTracking: v })} />
        </Item>

        <Item title="Saved locations">
          <LinkRow label="Manage places" detail={`${places.length} saved`} onPress={() => router.push('/settings/places')} />
        </Item>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.md },
  item: { paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.faint, gap: space.sm },
  itemTitle: { fontSize: 19, fontWeight: '600' },
  hint: { fontSize: 13 },
  input: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: space.md, paddingVertical: 10, fontSize: 16 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  linkText: { flex: 1, fontSize: 16, fontWeight: '500' },
  addon: { gap: 2 },
});
