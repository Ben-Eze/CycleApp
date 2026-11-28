import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Blob } from '@/components/Blob';
import { Icon } from '@/components/Icon';
import { confirm, notify } from '@/lib/dialog';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Muted, SectionTitle } from '@/components/ui';
import { startRide, useSession } from '@/ride/session';
import { addPlanFile, clearPlan, isPdf, isTextFile, planIsEmpty, removePlanFile, setPlanText, usePlan } from '@/storage/plan';
import { useSettings } from '@/storage/settings';
import { blob, colors, space } from '@/theme';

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
        right={
          planIsEmpty(plan) ? null : (
            <Pressable onPress={confirmClearAll} hitSlop={10} accessibilityRole="button">
              <Text style={styles.clear}>Clear all</Text>
            </Pressable>
          )
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]} keyboardShouldPersistTaps="handled">
        <View style={styles.blob}>
          <Blob
            size={200}
            color={blob.idle}
            label={planIsEmpty(plan) ? 'Start ride' : 'Start ride with plan'}
            onPress={start}
            accessibilityLabel="Start a ride with this plan"
          />
        </View>

        <SectionTitle>Upload files</SectionTitle>
        <Pressable onPress={pickFiles} style={styles.drop} accessibilityRole="button" accessibilityLabel="Add files">
          <Icon name="addFile" size={28} color={colors.muted} />
          <Muted>Text, Markdown or PDF</Muted>
        </Pressable>
        {plan.files.map((f) => (
          <View key={f.id} style={styles.fileRow}>
            <Icon name={isPdf(f) ? 'pdf' : 'textFile'} size={20} color={colors.ink} />
            <Text style={styles.fileName} numberOfLines={1}>
              {f.name}
            </Text>
            <Pressable onPress={() => removePlanFile(f.id)} hitSlop={10} accessibilityLabel={`Remove ${f.name}`}>
              <Icon name="remove" size={20} color={colors.muted} />
            </Pressable>
          </View>
        ))}
        {unreadable.length ? (
          <Muted style={{ marginTop: space.sm }}>
            The on-device agent can only read text files; {unreadable.map((f) => f.name).join(', ')} will be used by the
            Claude agent only.
          </Muted>
        ) : null}

        <SectionTitle
          right={
            plan.text ? (
              <Pressable onPress={() => setPlanText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear text">
                <Text style={styles.clear}>Clear</Text>
              </Pressable>
            ) : null
          }
        >
          Text
        </SectionTitle>
        <TextInput
          style={styles.text}
          value={plan.text}
          onChangeText={setPlanText}
          placeholder="What do you want to think about on this ride? Agenda, questions, reminders…"
          placeholderTextColor={colors.muted}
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
  blob: { alignItems: 'center', paddingVertical: space.md, borderBottomWidth: 2, borderBottomColor: colors.ink, marginHorizontal: -space.md },
  drop: {
    height: 90,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.ink,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  fileName: { flex: 1, fontSize: 16 },
  clear: { fontSize: 15, fontWeight: '600', color: colors.danger },
  text: { minHeight: 180, borderWidth: 1.5, borderColor: colors.ink, padding: space.md, fontSize: 16, lineHeight: 22 },
});
