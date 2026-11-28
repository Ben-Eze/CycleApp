import { Directory, File, Paths } from 'expo-file-system';

// The app's files, addressed by paths relative to its data folder (e.g. "rides/123/ride.json").
// Native: the iOS documents directory (backed up, never purged). Web preview: fs.web.ts.

const file = (path: string) => new File(Paths.document, ...path.split('/'));
const dir = (path: string) => new Directory(Paths.document, ...path.split('/'));

export function readText(path: string): string | null {
  const f = file(path);
  try {
    return f.exists ? f.textSync() : null;
  } catch {
    return null;
  }
}

export function writeText(path: string, text: string): void {
  const f = file(path);
  if (!f.exists) f.create({ intermediates: true });
  f.writeSync(text);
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

// Deletes a file, or a folder and everything in it.
export function remove(path: string): void {
  const f = file(path);
  if (f.exists) return f.delete();
  const d = dir(path);
  if (d.exists) d.delete();
}

// Names of the files directly inside a folder.
export function listFiles(path: string): string[] {
  const d = dir(path);
  if (!d.exists) return [];
  return d.list().flatMap((entry) => (entry instanceof File ? [entry.name] : []));
}

// A URI other code (sharing, native libraries) can open.
export const uriOf = (path: string) => file(path).uri;

// Copies a file from outside the app (e.g. the document picker's cache) to `path`; returns its URI.
export function importFile(sourceUri: string, path: string): string {
  const dest = file(path);
  const parent = dir(path.split('/').slice(0, -1).join('/'));
  if (!parent.exists) parent.create({ intermediates: true, idempotent: true });
  new File(sourceUri).copySync(dest);
  return dest.uri;
}

export function readUriText(uri: string): string | null {
  try {
    return new File(uri).textSync();
  } catch {
    return null;
  }
}

export function readUriBase64(uri: string): string | null {
  try {
    return new File(uri).base64Sync();
  } catch {
    return null;
  }
}
