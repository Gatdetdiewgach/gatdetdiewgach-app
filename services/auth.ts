import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  userId: string;
  email: string;
  displayName: string;
  expiresAt: number;
};

export type UserProfile = {
  email: string;
  displayName: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function authErrorMessage(message: string): string {
  if (
    message.toLowerCase().includes('email not confirmed') ||
    message.toLowerCase().includes('email_not_confirmed')
  ) {
    return 'Email not confirmed. Confirm this account in Supabase, or disable Confirm email and recreate it.';
  }

  return message;
}

async function requestAuth(
  endpoint: string,
  body: Record<string, string>
): Promise<unknown> {
  const response = await fetch(`${supabaseUrl}/auth/v1/${endpoint}`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? 'Supabase returned an invalid response.'
        : `Supabase request failed (${response.status}).`
    );
  }

  if (!response.ok) {
    const message =
      isRecord(result) &&
      [result.message, result.msg, result.error_description, result.error].find(
        (value): value is string => typeof value === 'string'
      );
    throw new Error(
      authErrorMessage(
        message || `Supabase request failed (${response.status}).`
      )
    );
  }

  return result;
}

function readSession(result: unknown): AuthSession | null {
  if (!isRecord(result)) {
    throw new Error('Supabase returned an invalid account response.');
  }

  if (typeof result.access_token !== 'string') {
    return null;
  }

  if (
    typeof result.refresh_token !== 'string' ||
    !isRecord(result.user) ||
    typeof result.user.id !== 'string' ||
    typeof result.user.email !== 'string'
  ) {
    throw new Error('Supabase returned incomplete account details.');
  }

  const userMetadata = isRecord(result.user.user_metadata)
    ? result.user.user_metadata
    : {};
  const expiresAt =
    typeof result.expires_at === 'number' &&
    Number.isFinite(result.expires_at) &&
    result.expires_at > 0
      ? result.expires_at * 1000
      : Date.now() +
        (typeof result.expires_in === 'number' &&
        Number.isFinite(result.expires_in) &&
        result.expires_in > 0
          ? result.expires_in
          : 3600) *
          1000;

  return {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    userId: result.user.id,
    email: result.user.email,
    displayName:
      typeof userMetadata.full_name === 'string'
        ? userMetadata.full_name
        : '',
    expiresAt,
  };
}

export async function signUp(
  email: string,
  password: string
): Promise<AuthSession | null> {
  return readSession(await requestAuth('signup', { email, password }));
}

export async function signIn(
  email: string,
  password: string
): Promise<AuthSession> {
  const result = await requestAuth('token?grant_type=password', {
    email,
    password,
  });
  const session = readSession(result);

  if (!session) {
    throw new Error('Sign-in did not return an active session.');
  }

  return session;
}

export async function refreshSession(
  refreshToken: string
): Promise<AuthSession> {
  const result = await requestAuth('token?grant_type=refresh_token', {
    refresh_token: refreshToken,
  });
  const session = readSession(result);

  if (!session) {
    throw new Error('Session refresh did not return an active session.');
  }

  return session;
}

async function requestUserProfile(
  accessToken: string,
  method: 'GET' | 'PUT',
  displayName?: string
): Promise<UserProfile> {
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    ...(method === 'PUT'
      ? { body: JSON.stringify({ data: { full_name: displayName } }) }
      : {}),
  });

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? 'Supabase returned an invalid profile response.'
        : `Supabase request failed (${response.status}).`
    );
  }

  if (!response.ok) {
    const message =
      isRecord(result) &&
      [result.message, result.msg, result.error_description, result.error].find(
        (value): value is string => typeof value === 'string'
      );
    throw new Error(message || `Supabase request failed (${response.status}).`);
  }

  if (
    !isRecord(result) ||
    typeof result.email !== 'string' ||
    !isRecord(result.user_metadata)
  ) {
    throw new Error('Supabase returned incomplete profile details.');
  }

  return {
    email: result.email,
    displayName:
      typeof result.user_metadata.full_name === 'string'
        ? result.user_metadata.full_name
        : '',
  };
}

export function getUserProfile(accessToken: string): Promise<UserProfile> {
  return requestUserProfile(accessToken, 'GET');
}

export function updateUserProfile(
  accessToken: string,
  displayName: string
): Promise<UserProfile> {
  return requestUserProfile(accessToken, 'PUT', displayName);
}
