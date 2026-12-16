// @ts-ignore: Supabase Edge Functions resolve npm specifiers in the deployed Deno runtime.
import { LiveKitAPI } from 'npm:livekit-server-sdk@2';
// @ts-ignore: Supabase Edge Functions resolve npm specifiers in the deployed Deno runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json',
};

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

function getRequiredEnvironment(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Missing required server configuration: ${name}`);
  }
  return value;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const authorization = request.headers.get('Authorization');
    const accessToken = authorization?.replace(/^Bearer\s+/i, '');
    if (!accessToken) {
      return jsonResponse({ error: 'Sign in to mute the group call.' }, 401);
    }

    const supabaseUrl = getRequiredEnvironment('SUPABASE_URL');
    const supabaseAnonKey = getRequiredEnvironment('SUPABASE_ANON_KEY');
    const serviceRoleKey = getRequiredEnvironment('SUPABASE_SERVICE_ROLE_KEY');
    const livekitUrl = getRequiredEnvironment('LIVEKIT_URL');
    const livekitApiKey = getRequiredEnvironment('LIVEKIT_API_KEY');
    const livekitApiSecret = getRequiredEnvironment('LIVEKIT_API_SECRET');

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser(accessToken);

    if (userError || !user) {
      return jsonResponse({ error: 'Your sign-in is invalid or expired.' }, 401);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid request body.' }, 400);
    }

    if (
      typeof body !== 'object' ||
      body === null ||
      !('groupCode' in body) ||
      typeof body.groupCode !== 'string'
    ) {
      return jsonResponse({ error: 'A group code is required.' }, 400);
    }

    const groupCode = body.groupCode.trim().toUpperCase();
    if (!/^[A-F0-9]{12}$/.test(groupCode)) {
      return jsonResponse({ error: 'The group code is invalid.' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: group, error: groupError } = await adminClient
      .from('groups')
      .select('id, code, owner_id')
      .eq('code', groupCode)
      .maybeSingle();

    if (groupError) {
      throw new Error(`Could not verify the group: ${groupError.message}`);
    }
    if (!group) {
      return jsonResponse({ error: 'Group not found.' }, 404);
    }
    if (group.owner_id !== user.id) {
      return jsonResponse(
        { error: 'Only the group owner can mute everyone.' },
        403
      );
    }

    const liveKitApi = new LiveKitAPI({
      host: livekitUrl,
      apiKey: livekitApiKey,
      secret: livekitApiSecret,
    });
    const roomName = `group-${group.code}`;
    const participants = await liveKitApi.room.listParticipants(roomName);
    let mutedTrackCount = 0;

    for (const participant of participants) {
      if (participant.identity === user.id) {
        continue;
      }

      const participantDetails = await liveKitApi.room.getParticipant(
        roomName,
        participant.identity
      );

      for (const track of participantDetails.tracks ?? []) {
        if (typeof track.sid === 'string') {
          await liveKitApi.room.mutePublishedTrack(
            roomName,
            participant.identity,
            track.sid,
            true
          );
          mutedTrackCount += 1;
        }
      }
    }

    return jsonResponse({
      muted: true,
      mutedTrackCount,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not mute everyone.';
    console.error(message);
    return jsonResponse(
      { error: 'Could not mute everyone in the group call.' },
      500
    );
  }
});
