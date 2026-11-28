// Black-on-white, like the sketches, with a few state colours for the ride blob.
export const colors = {
  bg: '#ffffff',
  ink: '#111111',
  muted: '#6b7280',
  faint: '#e5e7eb',
  panel: '#f3f4f6',
  accent: '#d946ef', // the highlighter pink from the sketches
  riding: '#16a34a',
  awake: '#2563eb',
  thinking: '#7c3aed',
  paused: '#9ca3af',
  danger: '#dc2626',
};

// The ride blob: light purple before a ride, light orange once riding. Fills stay light so its
// dark label (with a light-orange outline) reads on every state.
export const blob = {
  idle: '#ddd6fe', // light purple
  loading: '#e5e7eb',
  listening: '#fdba74', // light orange
  awake: '#fb923c', // a stronger orange while it waits for your request
  thinking: '#c4b5fd',
  muted: '#d1d5db',
  safety: '#f87171',
  labelOutline: '#fed7aa', // light orange
  font: 'Fredoka_600SemiBold',
  fontLight: 'Fredoka_500Medium',
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
