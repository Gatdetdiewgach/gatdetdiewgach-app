import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type GroupCallCredentials = {
  serverUrl: string;
  token: string;
  roomName: string;
  isHost: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function getGroupCallCredentials(
  accessToken: string,
  groupCode: string
): Promise<GroupCallCredentials> {
  const response = await fetch(
    `${supabaseUrl}/functions/v1/livekit-token`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ groupCode }),
    }
  );

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? 'Supabase returned an invalid call response.'
        : `Could not start the group call (${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === 'string'
        ? result.error
        : `Could not start the group call (${response.status}).`
    );
  }

  if (
    !isRecord(result) ||
    typeof result.serverUrl !== 'string' ||
    typeof result.token !== 'string' ||
    typeof result.roomName !== 'string' ||
    typeof result.isHost !== 'boolean'
  ) {
    throw new Error('Supabase returned incomplete group call details.');
  }

  return {
    serverUrl: result.serverUrl,
    token: result.token,
    roomName: result.roomName,
    isHost: result.isHost,
  };
}

export async function muteEveryoneInGroupCall(
  accessToken: string,
  groupCode: string
): Promise<void> {
  const response = await fetch(
    `${supabaseUrl}/functions/v1/livekit-mute-all`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ groupCode }),
    }
  );

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? 'Supabase returned an invalid mute response.'
        : `Could not mute everyone (${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === 'string'
        ? result.error
        : `Could not mute everyone (${response.status}).`
    );
  }

  if (
    !isRecord(result) ||
    typeof result.muted !== 'boolean'
  ) {
    throw new Error('Supabase did not confirm the mute action.');
  }
}
