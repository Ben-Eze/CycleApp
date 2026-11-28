export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Safe file name from a free-text title.
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'note';
