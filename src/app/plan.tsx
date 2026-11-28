import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Blob } from '@/components/Blob';
import { Icon } from '@/components/Icon';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Muted, PillButton, SectionTitle } from '@/components/ui';
import { confirm, notify } from '@/lib/dialog';
import { startRide, useSession } from '@/ride/session';
import { addPlanFile, clearPlan, isPdf, isTextFile, planIsEmpty, removePlanFile, setPlanText, usePlan } from '@/storage/plan';
import { useSettings } from '@/storage/settings';
import { blob, colors, pastel, pastelCycle, radius, shadow, space } from '@/theme';

// Prepare context for a ride (an agenda, a reading, questions to think through), then start the ride with it.
export default function PlanRide() {
  const plan = usePlan();
  const settings = useSettings();
  const session = useSession();
  const insets = useSafeAreaInsets();
  const riding = session.phase !== 'idle';

  async function pickFiles() {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: ['text/*', 'application/pdf', 'application/json', 'public.text'],
    });
    if (result.canceled) return;
    for (const asset of result.assets) addPlanFile(asset);
  }

  async function confirmClearAll() {
    if (await confirm('Clear the plan?', 'This removes all files and the text.', 'Clear all', true)) clearPlan();
  }

  async function start() {
    if (riding) {
      notify('A ride is already in progress', 'End it from the home screen first.');
      return;
    }
    await startRide({ withPlan: true });
    router.dismissTo('/');
  }

  const unreadable = plan.files.filter((f) => !isTextFile(f) && !(isPdf(f) && settings.agentProvider === 'claude'));

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScreenHeader
        title="Plan ride"
        right={planIsEmpty(plan) ? null : <PillButton label="Clear all" tint={pastel.rose} onPress={confirmClearAll} />}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]} keyboardShouldPersistTaps="handled">
        <Muted>Add what you want to think about. The agent can use it during the ride.</Muted>
        <View style={styles.blob}>
          <Blob
            size={200}
            color={blob.idle}
            label={planIsEmpty(plan) ? 'Start ride' : 'Start ride with plan'}
            onPress={start}
            accessibilityLabel="Start a ride with this plan"
          />
        </View>

        <SectionTitle>Files</SectionTitle>
        <Pressable
          onPress={pickFiles}
          style={({ pressed }) => [styles.drop, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel="Add files"
        >
          <View style={styles.dropIcon}>
            <Icon name="addFile" size={24} color={colors.ink} />
          </View>
          <Text style={styles.dropText}>Add files</Text>
          <Muted>Text, Markdown or PDF</Muted>
        </Pressable>
        {plan.files.length ? (
          <View style={styles.fileList}>
            {plan.files.map((f, i) => (
              <View key={f.id} style={styles.fileRow}>
                <View style={[styles.fileTile, { backgroundColor: pastelCycle[(i + 1) % pastelCycle.length] }]}>
                  <Icon name={isPdf(f) ? 'pdf' : 'textFile'} size={18} color={colors.ink} />
                </View>
                <Text style={styles.fileName} numberOfLines={1}>
                  {f.name}
                </Text>
                <Pressable onPress={() => removePlanFile(f.id)} hitSlop={10} accessibilityLabel={`Remove ${f.name}`}>
                  <Icon name="remove" size={22} color={colors.inkSoft} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {unreadable.length ? (
          <Muted style={{ marginTop: space.sm }}>
            The on-device agent can only read text files; {unreadable.map((f) => f.name).join(', ')} will be used by the
            Claude agent only.
          </Muted>
        ) : null}

        <SectionTitle right={plan.text ? <PillButton label="Clear" tint={pastel.rose} onPress={() => setPlanText('')} accessibilityLabel="Clear text" /> : null}>
          Text
        </SectionTitle>
        <TextInput
          style={styles.text}
          value={plan.text}
          onChangeText={setPlanText}
          placeholder="What do you want to think about on this ride? Agenda, questions, reminders…"
          placeholderTextColor={colors.inkSoft}
          multiline
          textAlignVertical="top"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.md },
  blob: { alignItems: 'center', paddingVertical: space.lg },
  drop: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D9D1C3',
    backgroundColor: pastel.butter,
  },
  dropIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dropText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  fileList: {
    marginTop: space.sm + 4,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    ...shadow,
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, paddingVertical: space.sm + 4 },
  fileTile: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  fileName: { flex: 1, fontSize: 16, color: colors.ink },
  text: {
    minHeight: 180,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
});
