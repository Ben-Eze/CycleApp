import { Directory, File, Paths } from 'expo-file-system';

// Everything the app keeps lives under the document directory, which iOS backs up and never purges.
export function dataDir(...parts: string[]): Directory {
  const dir = new Directory(Paths.document, ...parts);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function readJson<T>(file: File, fallback: T): T {
  try {
    return file.exists ? (JSON.parse(file.textSync()) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeText(file: File, text: string): void {
  if (!file.exists) file.create({ intermediates: true });
  file.writeSync(text);
}

export function writeJson(file: File, value: unknown): void {
  writeText(file, JSON.stringify(value));
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Safe file name from a free-text title.
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'note';
