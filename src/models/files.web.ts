import { createStore, useStore } from '@/lib/store';
import type { ModelInfo } from './catalog';

// Web preview: on-device models only run in the iOS app, so nothing is ever downloaded here.

export const modelStatusStore = createStore<Record<string, number | 'done'>>({});
export const useModelStatus = () => useStore(modelStatusStore);

export const modelFile = (m: ModelInfo) => ({ uri: '', name: m.fileName });
export const isDownloaded = (_m: ModelInfo) => false;

export async function downloadModel(_m: ModelInfo): Promise<void> {
  throw new Error('On-device models run in the iOS app only.');
}

export function deleteModel(_m: ModelInfo): void {}
