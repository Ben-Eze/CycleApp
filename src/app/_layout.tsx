import { Fraunces_500Medium, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Fredoka_500Medium, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Defines the background location task at startup; iOS may relaunch the app just to deliver locations.
import '@/ride/location';

export default function RootLayout() {
  // Fredoka: the wheel's rounded label. Fraunces: page and section titles.
  // The app renders straight away and switches to them once loaded.
  useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fraunces_500Medium, Fraunces_600SemiBold });

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </>
  );
}
