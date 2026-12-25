// utils/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const getHostFromDebugValue = (hostValue?: string) => {
  if (!hostValue) return null;
  const normalized = hostValue.replace(/^https?:\/\//, "");
  const host = normalized.split(":")[0];
  return host || null;
};

const getDefaultApiUrl = () => {
  const debugHost = Constants.expoConfig?.hostUri || Constants.manifest?.debuggerHost;
  const host = getHostFromDebugValue(debugHost || undefined);
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:3000`;
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }

  if (Platform.OS === 'ios') {
    return 'http://127.0.0.1:3000';
  }

  return 'http://127.0.0.1:3000';
};

export const API_URL = process.env.EXPO_PUBLIC_API_URL || getDefaultApiUrl();

export const getToken = async (): Promise<string | null> => {
  return await AsyncStorage.getItem('authToken');
};

export const getUserId = async (): Promise<string | null> => {
  return await AsyncStorage.getItem('userId');
};