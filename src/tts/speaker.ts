import * as Speech from 'expo-speech';

// Spoken replies through the phone's own voices (AVSpeechSynthesizer). The audio follows the session the
// microphone set up, so it plays in AirPods when they are connected.

export function speak(text: string, { voice, rate }: { voice: string | null; rate: number }): Promise<void> {
  return new Promise((resolve) => {
    Speech.speak(text, {
      language: 'en',
      voice: voice ?? undefined,
      rate,
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => resolve(),
    });
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}
