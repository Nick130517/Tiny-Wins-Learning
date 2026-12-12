import React, { useEffect } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Andika_400Regular } from '@expo-google-fonts/andika/400Regular';
import { Andika_700Bold } from '@expo-google-fonts/andika/700Bold';
import { AppProvider, useApp } from './src/app/AppContext';
import { hasClip, initAudio } from './src/audio/player';
import { applyOnLaunch } from './src/app/updates';
import { setClipCheck } from './src/coach/coach';

// Words without a recording yet stay out of the games until their clip is added.
setClipCheck(hasClip);
import WelcomeScreen from './src/screens/WelcomeScreen';
import HubScreen from './src/screens/HubScreen';
import MapScreen from './src/screens/MapScreen';
import PlanetScreen from './src/screens/PlanetScreen';
import ShipScreen from './src/screens/ShipScreen';
import SessionScreen from './src/screens/session/SessionScreen';
import EndScreen from './src/screens/EndScreen';
import CrewScreen from './src/screens/CrewScreen';
import ParentGateScreen from './src/screens/ParentGateScreen';
import ParentScreen from './src/screens/ParentScreen';
import { colors } from './src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Router() {
  const { ready, route } = useApp();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.cream }} />;
  switch (route.name) {
    case 'welcome':
      return <WelcomeScreen />;
    case 'hub':
      return <HubScreen />;
    case 'map':
      return <MapScreen />;
    case 'planet':
      return <PlanetScreen planetId={route.planetId} />;
    case 'session':
      return <SessionScreen planetId={route.planetId} game={route.game} />;
    case 'ship':
      return <ShipScreen />;
    case 'end':
      return <EndScreen summary={route.summary} />;
    case 'crew':
      return <CrewScreen />;
    case 'gate':
      return <ParentGateScreen next={route.next} />;
    case 'parent':
      return <ParentScreen />;
  }
}

export default function App() {
  const [fontsLoaded] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, Andika_400Regular, Andika_700Bold });

  useEffect(() => {
    initAudio();
    applyOnLaunch();
  }, []);

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Router />
      </AppProvider>
    </SafeAreaProvider>
  );
}
