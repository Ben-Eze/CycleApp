import type { SpeechInput, SpeechInputEvents } from './types';

// Web preview: Whisper runs natively in the iOS app only.
export async function createWhisperInput(_modelPath: string, _events: SpeechInputEvents): Promise<SpeechInput> {
  throw new Error('speech recognition runs in the iOS app only');
}
