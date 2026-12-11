import * as SecureStore from 'expo-secure-store';

const refreshTokenKey = 'supabase-refresh-token';

export async function getSavedRefreshToken(): Promise<string | null> {
  if (!(await SecureStore.isAvailableAsync())) {
    return null;
  }

  return SecureStore.getItemAsync(refreshTokenKey);
}

export async function saveRefreshToken(token: string): Promise<boolean> {
  if (!(await SecureStore.isAvailableAsync())) {
    return false;
  }

  await SecureStore.setItemAsync(refreshTokenKey, token);
  return true;
}

export async function deleteSavedRefreshToken(): Promise<void> {
  if (await SecureStore.isAvailableAsync()) {
    await SecureStore.deleteItemAsync(refreshTokenKey);
  }
}
