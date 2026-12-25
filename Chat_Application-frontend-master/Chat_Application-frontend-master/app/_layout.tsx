import React, { useEffect, useState } from 'react';
import { Stack, router, useRootNavigationState } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, View, AppState } from 'react-native';
import { API_URL, getToken } from '../utils/api';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState<'home' | 'index' | null>(null);

  useEffect(() => {
    let activeSocket: WebSocket | null = null;
    let isMounted = true;

    const closeSocket = () => {
      if (activeSocket) {
        activeSocket.close();
        activeSocket = null;
      }
    };

    const connectSocket = async () => {
      try {
        const token = await getToken();
        if (!token || !isMounted) return;

        closeSocket();

        const wsUrl = API_URL.replace(/^http/, 'ws');
        activeSocket = new WebSocket(wsUrl);

        activeSocket.onopen = () => {
          if (activeSocket?.readyState === WebSocket.OPEN) {
            activeSocket.send(JSON.stringify({ type: 'auth', token }));
          }
        };
      } catch (err) {
        console.error('Presence socket connect error:', err);
      }
    };

    const handleAppState = (nextState: string) => {
      if (nextState === 'active') {
        connectSocket();
      } else {
        closeSocket();
      }
    };

    const sub = AppState.addEventListener('change', handleAppState);
    handleAppState(AppState.currentState);

    return () => {
      isMounted = false;
      sub.remove();
      closeSocket();
    };
  }, []);

  // On first mount: check if a token exists and decide where to go
  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('authToken');
        setInitialRoute(token ? 'home' : 'index');
      } catch (err) {
        console.error('Auth check error:', err);
        setInitialRoute('index');
      } finally {
        setIsReady(true);
      }
    })();
  }, []);

  const navigationState = useRootNavigationState();

  // Redirect to the correct starting screen once navigation is ready
  useEffect(() => {
    if (!isReady || !navigationState?.key || initialRoute === null) return;

    if (initialRoute === 'home') {
      // Already logged in — skip splash, welcome, and login entirely
      router.replace('/home');
    }
    // If 'index', let the default Expo Router route (index.tsx splash) handle it
  }, [isReady, navigationState?.key, initialRoute]);

  // Handle deliberate logout from anywhere in the app
  useEffect(() => {
    if (!isReady || !navigationState?.key) return;

    const checkLogout = async () => {
      const justLoggedOut = await AsyncStorage.getItem('justLoggedOut');
      if (justLoggedOut) {
        await AsyncStorage.multiRemove(['justLoggedOut', 'authToken', 'userId', 'mobile']);
        router.replace('/login');
      }
    };

    checkLogout();
  }, [isReady, navigationState?.key]);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F0F4FF' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="setup-profile-image" />
      <Stack.Screen name="termsOfService&PP" />
      <Stack.Screen name="dance" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="chat/[chatId]" />
      <Stack.Screen name="new-chat" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}