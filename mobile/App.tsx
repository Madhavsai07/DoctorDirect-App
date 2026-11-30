import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { Provider } from 'react-redux';
import { DefaultTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { useFonts } from 'expo-font';
// Import each weight from its own entry so only these five font files are bundled.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { store } from './src/store';
import { useAppSelector } from './src/store/hooks';
import { initializeAuth, refreshCurrentUser, sessionEnded } from './src/store/slices/authSlice';
import { clearDoctorState } from './src/store/slices/doctorSlice';
import { clearAppointmentState } from './src/store/slices/appointmentSlice';
import { clearConsultationState } from './src/store/slices/consultationSlice';
import { clearPrescriptionState } from './src/store/slices/prescriptionSlice';
import { clearNotifications } from './src/store/slices/notificationSlice';
import { supabase } from './src/services/auth/supabaseClient';
import { realtimeNotificationManager } from './src/services/notifications/realtimeNotificationManager';
import { navigationRef } from './src/navigation/navigationRef';
import { InAppNotificationBanner } from './src/components/common';
import RootNavigator from './src/navigation/RootNavigator';

// Use the bundled Inter font for navigation headers and tab labels too, so a
// phone's custom system font theme cannot change the app's look.
const navigationTheme: Theme = {
  ...DefaultTheme,
  fonts: {
    regular: { fontFamily: 'Inter_400Regular', fontWeight: 'normal' },
    medium: { fontFamily: 'Inter_500Medium', fontWeight: 'normal' },
    bold: { fontFamily: 'Inter_700Bold', fontWeight: 'normal' },
    heavy: { fontFamily: 'Inter_800ExtraBold', fontWeight: 'normal' },
  },
};

function AppContent() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) {
      realtimeNotificationManager.start();
    } else {
      realtimeNotificationManager.stop();
    }

    return () => {
      realtimeNotificationManager.stop();
    };
  }, [isAuthenticated]);

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <RootNavigator />
        <InAppNotificationBanner />
        <StatusBar style="auto" />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

/**
 * DoctorDirect App Root
 *
 * Wraps the app with:
 * 1. Redux Provider (central state store)
 * 2. SafeAreaProvider (mobile device insets)
 * 3. NavigationContainer (role-protected navigation stacks with global navigationRef)
 * 4. Real-time in-app notification pop-down banner & sync manager
 */
export default function App() {
  // Fonts are also embedded at build time by the expo-font config plugin; this keeps
  // Expo Go and web working and is near-instant in a native build.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    store.dispatch(initializeAuth());
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void supabase?.auth.startAutoRefresh();
      else void supabase?.auth.stopAutoRefresh();
    });
    const authSubscription = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        store.dispatch(sessionEnded());
        store.dispatch(clearDoctorState());
        store.dispatch(clearAppointmentState());
        store.dispatch(clearConsultationState());
        store.dispatch(clearPrescriptionState());
        store.dispatch(clearNotifications());
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        setTimeout(() => store.dispatch(refreshCurrentUser()), 0);
      }
    });
    return () => {
      appStateSubscription.remove();
      authSubscription?.data.subscription.unsubscribe();
    };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  );
}
