import type { ViewStyle } from 'react-native';

// "Soft" theme: a warm ivory page (Claude) with calm, roomy, page-like layouts (Notion).
// Text is only ever dark ink or white; colour comes from soft pastel fills, never from text.

export const colors = {
  bg: '#FAF8F4', // warm ivory page
  surface: '#FFFFFF', // cards
  sunken: '#F3F0EA', // wells: transcript, inputs at rest
  line: '#ECE8E0', // hairlines and card edges
  ink: '#22201D', // text
  inkSoft: '#57534D', // secondary text (still dark: 7:1 on the page)
  white: '#FFFFFF',
  // Kept for non-text marks (map route, safety pins).
  danger: '#D2564B',
  awake: '#4F7FD1',
  riding: '#5E9E6A',
  // Older names still used by a few screens.
  muted: '#57534D',
  faint: '#ECE8E0',
  panel: '#F3F0EA',
};

// Soft fills. Dark text sits on every one of them.
export const pastel = {
  lavender: '#E7DFF8',
  peach: '#FBE0CC',
  sage: '#DDECDD',
  sky: '#DCE9F7',
  butter: '#F8EDC9',
  rose: '#F7DCDC',
  sand: '#F1E8DC',
};

// Cycles through pastels for things that just need to be told apart (rides, files).
export const pastelCycle = [pastel.lavender, pastel.peach, pastel.sage, pastel.sky, pastel.butter, pastel.rose];

// The ride blob: lavender before a ride, peach once riding. Its label is dark with a light-orange outline.
export const blob = {
  idle: '#DCD0F6', // lavender
  loading: '#E6E2DA',
  listening: '#F7C9A6', // peach
  awake: '#F3AE80', // a warmer peach while it waits for your request
  thinking: '#D5C9F3',
  muted: '#E2DED6',
  safety: '#F2B7B2',
  edge: 'rgba(34, 32, 29, 0.12)', // soft outline instead of a black stroke
  labelOutline: '#FCE6D3', // light orange
  font: 'Fredoka_600SemiBold',
  fontLight: 'Fredoka_500Medium',
};

export const fonts = {
  title: 'Fraunces_600SemiBold', // page titles, section titles
  titleMedium: 'Fraunces_500Medium',
};

export const radius = { sm: 12, md: 18, lg: 24, xl: 32, pill: 999 };

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

// A soft, warm lift for cards and the dock.
export const shadow: ViewStyle = {
  shadowColor: '#5A4632',
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};
