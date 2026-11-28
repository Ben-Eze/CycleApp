import { NativeModule, requireOptionalNativeModule } from 'expo';

export type RemoteGesture = 'single' | 'double' | 'triple';

type Events = {
  onRemoteCommand(event: { gesture: RemoteGesture }): void;
  onHeadphoneMotion(event: { g: number }): void;
};

declare class RideControlsModule extends NativeModule<Events> {
  /** Become the Now Playing app (silent loop) so headphone button presses reach the app. */
  startRemoteCommands(title: string): void;
  stopRemoteCommands(): void;
  isHeadphoneMotionAvailable(): boolean;
  startHeadphoneMotion(): void;
  stopHeadphoneMotion(): void;
}

// Null where the native code isn't built in (web, Expo Go, Android), so callers degrade gracefully.
export default requireOptionalNativeModule<RideControlsModule>('RideControls');
