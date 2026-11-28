// Web preview: there is no keychain, so the key is only held in memory until the page reloads.
let apiKey: string | null = null;

export const getApiKey = async () => apiKey;

export const setApiKey = async (key: string) => {
  apiKey = key.trim() || null;
};
