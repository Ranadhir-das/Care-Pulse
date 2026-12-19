import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'carepulse_auth_token';
const THEME_KEY = 'carepulse_theme_mode';
const CUSTOM_API_KEY = 'carepulse_custom_api_url';

export async function getAuthToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    }
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return await AsyncStorage.getItem(TOKEN_KEY);
  }
}

export async function setAuthToken(token: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        else localStorage.removeItem(TOKEN_KEY);
      }
      return;
    }
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function getSavedThemeMode(): Promise<'light' | 'dark' | null> {
  try {
    const val = await AsyncStorage.getItem(THEME_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

export async function saveThemeMode(mode: 'light' | 'dark'): Promise<void> {
  try {
    await AsyncStorage.setItem(THEME_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export async function getCustomApiUrl(): Promise<string | null> {
  try {
    const val = await AsyncStorage.getItem(CUSTOM_API_KEY);
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export async function saveCustomApiUrl(url: string | null): Promise<void> {
  try {
    if (url && url.trim()) {
      await AsyncStorage.setItem(CUSTOM_API_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      await AsyncStorage.removeItem(CUSTOM_API_KEY);
    }
  } catch {
    // ignore
  }
}
