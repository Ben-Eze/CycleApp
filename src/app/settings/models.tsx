import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ScreenHeader';
import { notify } from '@/lib/dialog';
import { Button, Muted, SectionTitle } from '@/components/ui';
import { MODELS, type ModelInfo } from '@/models/catalog';
import { deleteModel, downloadModel, useModelStatus } from '@/models/files';
import { updateSettings, useSettings } from '@/storage/settings';
import { colors, pastel, radius, shadow, space } from '@/theme';

function ModelRow({ model, selected, onSelect }: { model: ModelInfo; selected: boolean; onSelect: () => void }) {
  const status = useModelStatus()[model.id];
  const downloading = typeof status === 'number';
  const done = status === 'done';

  async function download() {
    try {
      await downloadModel(model);
    } catch (e) {
      notify('Download failed', e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <View style={[styles.row, selected && styles.selected]}>
      <Text style={styles.label}>
        {selected ? '● ' : '○ '}
        {model.label}
      </Text>
      <Muted>
        {model.sizeMB >= 1000 ? `${(model.sizeMB / 1000).toFixed(1)} GB` : `${model.sizeMB} MB`}
        {downloading ? ` · downloading ${Math.round((status as number) * 100)}%` : done ? ' · on this phone' : ''}
      </Muted>
      <View style={styles.actions}>
        {!selected ? <Button title="Use" kind="secondary" onPress={onSelect} /> : null}
        {done ? (
          <Button title="Delete" kind="secondary" onPress={() => deleteModel(model)} />
        ) : (
          <Button title={downloading ? 'Downloading…' : 'Download'} disabled={downloading} onPress={download} />
        )}
      </View>
    </View>
  );
}

// Downloads and picks the on-device models. Use Wi-Fi: the files are large.
export default function ModelsScreen() {
  const s = useSettings();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <ScreenHeader title="Models" />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xl }]}>
        <Muted style={{ marginTop: space.md }}>Downloads are large; use Wi-Fi. Models stay on this phone.</Muted>
        <SectionTitle>Speech to text</SectionTitle>
        {MODELS.filter((m) => m.kind === 'stt').map((m) => (
          <ModelRow key={m.id} model={m} selected={s.sttModelId === m.id} onSelect={() => updateSettings({ sttModelId: m.id })} />
        ))}
        <SectionTitle>On-device agent</SectionTitle>
        <Muted>Also decides when you have finished speaking, even when Claude is the agent.</Muted>
        {MODELS.filter((m) => m.kind === 'llm').map((m) => (
          <ModelRow key={m.id} model={m} selected={s.localModelId === m.id} onSelect={() => updateSettings({ localModelId: m.id })} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: space.md },
  row: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: space.md,
    marginTop: space.sm + 4,
    gap: space.xs,
    ...shadow,
  },
  selected: { backgroundColor: pastel.lavender, borderColor: 'transparent' },
  label: { fontSize: 16, fontWeight: '600', color: colors.ink },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
});
