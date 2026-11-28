import { importFile, readJson, remove, writeJson } from '@/lib/fs';
import { newId } from '@/lib/ids';
import { createStore, useStore } from '@/lib/store';

// Material prepared before a ride (Plan Ride screen) that the agent can use as context during it.
// `path`: where the app keeps its copy (absent in the web preview, which can't keep files).
export type PlanFile = { id: string; name: string; uri: string; path?: string; mimeType: string; size: number };
export type Plan = { text: string; files: PlanFile[] };

const FILE = 'plan.json';

export const planStore = createStore<Plan>(readJson(FILE, { text: '', files: [] }));
export const usePlan = () => useStore(planStore);

function save(plan: Plan) {
  planStore.set(plan);
  writeJson(FILE, plan);
}

export const setPlanText = (text: string) => save({ ...planStore.get(), text });

// Copies a picked document into the app's own storage, so it survives the picker's cache being cleared.
export function addPlanFile(source: { uri: string; name: string; mimeType?: string | null; size?: number | null }) {
  const id = newId();
  const path = `plan-files/${id}-${source.name}`;
  const entry: PlanFile = {
    id,
    name: source.name,
    uri: importFile(source.uri, path),
    path,
    mimeType: source.mimeType ?? 'application/octet-stream',
    size: source.size ?? 0,
  };
  save({ ...planStore.get(), files: [...planStore.get().files, entry] });
}

export function removePlanFile(id: string) {
  const plan = planStore.get();
  const entry = plan.files.find((f) => f.id === id);
  if (entry?.path) remove(entry.path);
  save({ ...plan, files: plan.files.filter((f) => f.id !== id) });
}

// Removes every file and the text.
export function clearPlan() {
  for (const f of planStore.get().files) if (f.path) remove(f.path);
  save({ text: '', files: [] });
}

export const isTextFile =(f: PlanFile) =>
  f.mimeType.startsWith('text/') || /\.(md|markdown|txt|csv|json)$/i.test(f.name);

export const isPdf = (f: PlanFile) => f.mimeType === 'application/pdf' || /\.pdf$/i.test(f.name);

export const planIsEmpty = (plan: Plan) => !plan.text.trim() && plan.files.length === 0;
