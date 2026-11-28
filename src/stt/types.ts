// Speech-to-text, independent of the engine. Whisper is the first implementation; others (Apple's
// recogniser, a cloud service, Parakeet) can be added behind the same interface.

export type SpeechSegment = {
  text: string;
  startAt: number; // Date.now() ms when speech began
  endAt: number; // Date.now() ms when speech ended
};

export type SpeechInputEvents = {
  onSegment: (segment: SpeechSegment) => void;
  onStatus?: (message: string) => void;
};

export interface SpeechInput {
  /** Starts the microphone. */
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Muted: audio is discarded as it arrives; nothing is transcribed or stored. */
  setMuted(muted: boolean): void;
  /** True while the rider is mid-utterance or audio is still waiting to be transcribed. */
  readonly hearing: boolean;
  release(): Promise<void>;
}
