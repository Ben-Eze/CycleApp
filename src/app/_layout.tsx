import { Fredoka_500Medium, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Defines the background location task at startup; iOS may relaunch the app just to deliver locations.
import '@/ride/location';

export default function RootLayout() {
  // The blob's rounded font. The app renders straight away and switches to it once loaded.
  useFonts({ Fredoka_500Medium, Fredoka_600SemiBold });

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </>
  );
}
