import { File } from 'expo-file-system';

import { dataDir, newId, readJson, writeJson } from '@/lib/fs';
import { createStore, useStore } from '@/lib/store';

// Material prepared before a ride (Plan Ride screen) that the agent can use as context during it.
export type PlanFile = { id: string; name: string; uri: string; mimeType: string; size: number };
export type Plan = { text: string; files: PlanFile[] };

const planFile = () => new File(dataDir(), 'plan.json');

export const planStore = createStore<Plan>(readJson(planFile(), { text: '', files: [] }));
export const usePlan = () => useStore(planStore);

function save(plan: Plan) {
  planStore.set(plan);
  writeJson(planFile(), plan);
}

export const setPlanText = (text: string) => save({ ...planStore.get(), text });

// Copies a picked document into the app's own storage, so it survives the picker's cache being cleared.
export function addPlanFile(source: { uri: string; name: string; mimeType?: string | null; size?: number | null }) {
  const id = newId();
  const dest = new File(dataDir('plan-files'), `${id}-${source.name}`);
  new File(source.uri).copySync(dest);
  const entry: PlanFile = {
    id,
    name: source.name,
    uri: dest.uri,
    mimeType: source.mimeType ?? 'application/octet-stream',
    size: source.size ?? 0,
  };
  save({ ...planStore.get(), files: [...planStore.get().files, entry] });
}

export function removePlanFile(id: string) {
  const plan = planStore.get();
  const entry = plan.files.find((f) => f.id === id);
  if (entry) {
    const f = new File(entry.uri);
    if (f.exists) f.delete();
  }
  save({ ...plan, files: plan.files.filter((f) => f.id !== id) });
}

export const isTextFile = (f: PlanFile) =>
  f.mimeType.startsWith('text/') || /\.(md|markdown|txt|csv|json)$/i.test(f.name);

export const isPdf = (f: PlanFile) => f.mimeType === 'application/pdf' || /\.pdf$/i.test(f.name);

export const planIsEmpty = (plan: Plan) => !plan.text.trim() && plan.files.length === 0;
