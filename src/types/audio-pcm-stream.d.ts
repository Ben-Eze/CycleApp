// The package ships typings under a different module name; this declares the one it is imported as.
declare module '@fugood/react-native-audio-pcm-stream' {
  type Options = {
    sampleRate: number;
    channels: number;
    bitsPerSample: number;
    audioSource?: number;
    bufferSize?: number;
    wavFile: string;
  };
  const LiveAudioStream: {
    init(options: Options): void;
    start(): void;
    stop(): Promise<string>;
    on(event: 'data', callback: (base64Pcm16: string) => void): void;
  };
  export default LiveAudioStream;
}
