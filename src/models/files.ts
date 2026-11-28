import { Directory, File, Paths } from 'expo-file-system';

import { createStore, useStore } from '@/lib/store';
import { MODELS, type ModelInfo } from './catalog';

function modelsDir() {
  const dir = new Directory(Paths.document, 'models');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

// Final location; only exists once a download fully completed.
export const modelFile = (m: ModelInfo) => new File(modelsDir(), m.fileName);
// Downloads land here first so an interrupted download is never mistaken for a finished one.
const partialFile = (m: ModelInfo) => new File(modelsDir(), `${m.fileName}.part`);

// id → 0..1 while downloading; 'done' once on disk; absent otherwise.
type Status = Record<string, number | 'done'>;

const initial = (): Status =>
  Object.fromEntries(MODELS.filter((m) => modelFile(m).exists).map((m) => [m.id, 'done' as const]));

export const modelStatusStore = createStore<Status>(initial());
export const useModelStatus = () => useStore(modelStatusStore);

const setStatus = (id: string, value: number | 'done' | null) =>
  modelStatusStore.set((prev) => {
    const next = { ...prev };
    if (value === null) delete next[id];
    else next[id] = value;
    return next;
  });

export const isDownloaded = (m: ModelInfo) => modelFile(m).exists;

export async function downloadModel(m: ModelInfo): Promise<void> {
  const part = partialFile(m);
  if (part.exists) part.delete();
  setStatus(m.id, 0);
  try {
    await File.downloadFileAsync(m.url, part, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) setStatus(m.id, bytesWritten / totalBytes);
      },
    });
    part.moveSync(modelFile(m));
    setStatus(m.id, 'done');
  } catch (e) {
    setStatus(m.id, null);
    throw e;
  }
}

export function deleteModel(m: ModelInfo): void {
  const f = modelFile(m);
  if (f.exists) f.delete();
  setStatus(m.id, null);
}
