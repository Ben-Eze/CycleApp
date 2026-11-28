import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

// App icons: SF Symbols on iOS, the matching Material Symbols elsewhere (the web preview).
const ICONS = {
  back: ['arrow.left', 'arrow_back'],
  notes: ['doc.text', 'description'],
  plan: ['plus.square', 'add_box'],
  settings: ['gearshape', 'settings'],
  mic: ['mic.fill', 'mic'],
  micOff: ['mic.slash.fill', 'mic_off'],
  copy: ['doc.on.doc', 'content_copy'],
  check: ['checkmark', 'check'],
  share: ['square.and.arrow.up', 'ios_share'],
  addFile: ['doc.badge.plus', 'note_add'],
  pdf: ['doc.richtext', 'picture_as_pdf'],
  textFile: ['doc.plaintext', 'article'],
  remove: ['xmark.circle.fill', 'cancel'],
  chevron: ['chevron.right', 'chevron_right'],
  chevronUp: ['chevron.up', 'keyboard_arrow_up'],
  chevronDown: ['chevron.down', 'keyboard_arrow_down'],
  place: ['tree.fill', 'park'],
  trash: ['trash', 'delete'],
  edit: ['pencil', 'edit'],
  speaker: ['speaker.wave.2.fill', 'volume_up'],
  tap: ['hand.tap', 'touch_app'],
  ear: ['ear', 'hearing'],
  shield: ['shield', 'shield'],
  chat: ['bubble.left', 'chat_bubble'],
  sparkle: ['sparkles', 'auto_awesome'],
  waveform: ['waveform', 'graphic_eq'],
  puzzle: ['puzzlepiece', 'extension'],
  location: ['location', 'near_me'],
} as const satisfies Record<string, readonly [SFSymbol, AndroidSymbol]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, color, style }: { name: IconName; size?: number; color: string; style?: StyleProp<ViewStyle> }) {
  const [ios, material] = ICONS[name];
  return <SymbolView name={{ ios, android: material, web: material }} size={size} tintColor={color} style={style} />;
}
