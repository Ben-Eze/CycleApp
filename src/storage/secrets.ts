import * as SecureStore from 'expo-secure-store';

// The Claude API key never goes in settings.json; it lives in the iOS keychain.
const API_KEY = 'anthropic-api-key';

export const getApiKey = () => SecureStore.getItemAsync(API_KEY);

export const setApiKey = (key: string) =>
  key ? SecureStore.setItemAsync(API_KEY, key.trim()) : SecureStore.deleteItemAsync(API_KEY);
