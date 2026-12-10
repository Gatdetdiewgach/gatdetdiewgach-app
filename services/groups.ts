import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type Group = {
  name: string;
  code: string;
};

const isConfigured =
  !supabaseUrl.includes('YOUR_PROJECT_ID') &&
  !supabaseAnonKey.includes('YOUR_SUPABASE');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function callGroupFunction(
  functionName: 'create_group' | 'join_group',
  params: Record<string, string>
): Promise<Group> {
  if (!isConfigured) {
    throw new Error(
      'Connect Supabase first: add your project URL and public key in config/supabase.ts.'
    );
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    }
  );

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
      isRecord(result) && typeof result.message === 'string'
        ? result.message
        : `Supabase request failed (${response.status}).`;
    throw new Error(message);
  }

  if (
    !isRecord(result) ||
    typeof result.name !== 'string' ||
    typeof result.code !== 'string'
  ) {
    throw new Error('Supabase returned incomplete group details.');
  }

  return { name: result.name, code: result.code };
}

export function createGroup(name: string): Promise<Group> {
  return callGroupFunction('create_group', { name });
}

export function joinGroup(code: string): Promise<Group> {
  return callGroupFunction('join_group', { code });
}
