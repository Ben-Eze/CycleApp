import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';

import { dataDir, readJson, writeJson } from '@/lib/fs';
import { createStore, useStore } from '@/lib/store';

// Headphone remote gestures: one, two or three presses of the play/pause button (AirPods stem, EarPods).
export type ButtonGesture = 'single' | 'double' | 'triple' | 'off';

// How closely the app watches for sudden movement (braking, swerving, a fall) and stops talking.
export type SafetyLevel = 'off' | 'high' | 'very-high';

// How much the agent talks back. Separate from safety.
export type Chattiness = 'silent' | 'brief' | 'chatty';

// 'wake': the agent only acts on what you say after the wake button or phrase.
// 'always': the agent listens to everything and decides for itself when you have asked for something.
export type ListenMode = 'wake' | 'always';

export type AgentProvider = 'local' | 'claude';

export type Settings = {
  wakeButton: ButtonGesture;
  wakePhrase: string;
  muteButton: ButtonGesture;
  mutePhrase: string;
  resumePhrase: string;
  listenMode: ListenMode;
  safetyLevel: SafetyLevel;
  chattiness: Chattiness;
  agentProvider: AgentProvider;
  claudeModel: string;
  localModelId: string;
  sttModelId: string;
  voiceId: string | null;
  speechRate: number;
  locationTracking: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  wakeButton: 'single',
  wakePhrase: 'hey ride',
  muteButton: 'double',
  mutePhrase: 'stop listening',
  resumePhrase: 'continue',
  listenMode: 'wake',
  safetyLevel: 'high',
  chattiness: 'brief',
  agentProvider: 'local',
  claudeModel: 'claude-opus-5-5',
  localModelId: 'qwen3-0.6b',
  sttModelId: 'whisper-base.en',
  voiceId: null,
  speechRate: 1,
  locationTracking: true,
};

export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
];

const file = () => new File(dataDir(), 'settings.json');

export const settingsStore = createStore<Settings>({ ...DEFAULT_SETTINGS, ...readJson(file(), {}) });

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set((prev) => ({ ...prev, ...patch }));
  writeJson(file(), settingsStore.get());
}

export const useSettings = () => useStore(settingsStore);

// The Claude API key never goes in settings.json; it lives in the iOS keychain.
const API_KEY = 'anthropic-api-key';
export const getApiKey = () => SecureStore.getItemAsync(API_KEY);
export const setApiKey = (key: string) =>
  key ? SecureStore.setItemAsync(API_KEY, key.trim()) : SecureStore.deleteItemAsync(API_KEY);
