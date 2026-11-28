// The frame around every screen (like App.jsx wrapping your routes in web React).
// Loads fonts + saved matches, keeps the splash screen up until both are ready.
import { BarlowCondensed_500Medium } from '@expo-google-fonts/barlow-condensed/500Medium';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { InstallBanner } from '@/components/InstallBanner';
import { MatchStoreProvider, useMatches } from '@/store/MatchStore';
import { useColors } from '@/theme';

SplashScreen.preventAutoHideAsync();

function Screens() {
  const c = useColors();
  const { ready } = useMatches();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
    BarlowCondensed_500Medium, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold,
  });
  // If a font fails to load we still start the app (with the phone's font) rather than hang.
  const go = ready && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (go) SplashScreen.hideAsync();
  }, [go]);

  if (!go) return null;
  return (
    <>
      <StatusBar style="auto" />
      {/* Stack = screens on top of each other; back gesture/button goes to the previous one.
          We draw our own top bars, so the default header is hidden. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      {Platform.OS === 'web' && <InstallBanner />}
    </>
  );
}

export default function RootLayout() {
  return (
    <MatchStoreProvider>
      <Screens />
    </MatchStoreProvider>
  );
}
