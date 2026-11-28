// Web preview: the same file API as fs.ts, kept in the browser's localStorage.
// Imported files can't be read back (the browser only gives a temporary blob URL).

const PREFIX = 'cycleapp:';
const key = (path: string) => PREFIX + path;

// Absent when a page is rendered outside a browser (static rendering): then nothing is stored.
const storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage;
const keys = () => (storage ? Object.keys(storage) : []);

export function readText(path: string): string | null {
  return storage?.getItem(key(path)) ?? null;
}

export function writeText(path: string, text: string): void {
  storage?.setItem(key(path), text);
}

export function readJson<T>(path: string, fallback: T): T {
  try {
    const text = readText(path);
    return text === null ? fallback : (JSON.parse(text) as T);
  } catch {
    return fallback;
  }
}

export const writeJson = (path: string, value: unknown) => writeText(path, JSON.stringify(value));

export function remove(path: string): void {
  const exact = key(path);
  const folder = `${exact}/`;
  for (const k of keys()) {
    if (k === exact || k.startsWith(folder)) storage?.removeItem(k);
  }
}

export function listFiles(path: string): string[] {
  const folder = `${key(path)}/`;
  return keys()
    .filter((k) => k.startsWith(folder) && !k.slice(folder.length).includes('/'))
    .map((k) => k.slice(folder.length));
}

export function uriOf(path: string): string {
  return `data:text/plain;charset=utf-8,${encodeURIComponent(readText(path) ?? '')}`;
}

export const importFile = (sourceUri: string, _path: string) => sourceUri;
export const readUriText = (_uri: string): string | null => null;
export const readUriBase64 = (_uri: string): string | null => null;
