// @ts-ignore: Supabase Edge Functions resolve npm specifiers in the deployed Deno runtime.
import { AccessToken } from 'npm:livekit-server-sdk@2';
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
      return jsonResponse({ error: 'Sign in to join a group call.' }, 401);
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
      .select('id, code')
      .eq('code', groupCode)
      .maybeSingle();

    if (groupError) {
      throw new Error(`Could not verify the group: ${groupError.message}`);
    }
    if (!group) {
      return jsonResponse({ error: 'Group not found.' }, 404);
    }

    const { data: membership, error: membershipError } = await adminClient
      .from('group_members')
      .select('user_id, role')
      .eq('group_id', group.id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (membershipError) {
      throw new Error(
        `Could not verify group membership: ${membershipError.message}`
      );
    }
    if (!membership) {
      return jsonResponse(
        { error: 'Join this group before entering its call.' },
        403
      );
    }

    const isHost = membership.role === 'owner';

    const displayName = user.user_metadata?.full_name;
    const participantName =
      typeof displayName === 'string' && displayName.trim()
        ? displayName.trim().slice(0, 80)
        : 'Group member';
    const roomName = `group-${group.code}`;
    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: user.id,
      name: participantName,
      ttl: '10m',
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
      roomAdmin: isHost,
    });

    return jsonResponse({
      serverUrl: livekitUrl,
      token: await token.toJwt(),
      roomName,
      isHost,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not create a call token.';
    console.error(message);
    return jsonResponse({ error: 'Could not start the group call.' }, 500);
  }
});
