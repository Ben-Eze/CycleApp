import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Defines the background location task at startup; iOS may relaunch the app just to deliver locations.
import '@/ride/location';

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </>
  );
}
