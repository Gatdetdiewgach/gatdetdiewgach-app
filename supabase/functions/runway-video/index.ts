// @ts-ignore: Supabase Edge Functions resolve npm specifiers in the deployed Deno runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const runwayApiUrl = 'https://api.dev.runwayml.com';
const runwayApiVersion = '2024-11-06';
const imageDataUriLimit = 4_500_000;
const dailyGenerationLimit = 3;
const corsHeaders = {
  'Access-Control-Allow-Headers':
    'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json',
};

type VideoJobStatus =
  | 'submitting'
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed';

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asVideoJobStatus(value: string): VideoJobStatus {
  switch (value) {
    case 'SUBMITTING':
      return 'submitting';
    case 'SUCCEEDED':
      return 'succeeded';
    case 'FAILED':
    case 'CANCELED':
    case 'CANCELLED':
      return 'failed';
    case 'RUNNING':
      return 'running';
    default:
      return 'queued';
  }
}

async function parseResponse(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error('The video provider returned an invalid response.');
  }
}

async function getRunwayErrorMessage(
  response: Response,
  apiKey: string
): Promise<string> {
  const responseText = await response.text();
  let detail = '';

  try {
    const body: unknown = JSON.parse(responseText);
    if (isRecord(body)) {
      if (typeof body.message === 'string') {
        detail = body.message;
      } else if (typeof body.detail === 'string') {
        detail = body.detail;
      } else if (typeof body.error === 'string') {
        detail = body.error;
      } else if (isRecord(body.error)) {
        if (typeof body.error.message === 'string') {
          detail = body.error.message;
        } else if (typeof body.error.detail === 'string') {
          detail = body.error.detail;
        }
      }
    }
  } catch {
    detail = '';
  }

  return detail
    .replaceAll(apiKey, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/gi, '[image redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

async function updateJob(
  adminClient: ReturnType<typeof createClient>,
  jobId: string,
  userId: string,
  fields: Record<string, unknown>
): Promise<void> {
  const { error } = await adminClient
    .from('ai_video_jobs')
    .update(fields)
    .eq('id', jobId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Could not update video job: ${error.message}`);
  }
}

async function fetchRunwayTask(
  taskId: string,
  apiKey: string
): Promise<unknown> {
  const response = await fetch(
    `${runwayApiUrl}/v1/tasks/${encodeURIComponent(taskId)}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Runway-Version': runwayApiVersion,
      },
    }
  );
  if (!response.ok) {
    throw new Error(`Runway task check failed (${response.status}).`);
  }
  return parseResponse(response);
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
      return jsonResponse({ error: 'Sign in to create an AI video.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const runwayApiKey = Deno.env.get('RUNWAYML_API_SECRET');
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error('Supabase video function configuration is incomplete.');
      return jsonResponse(
        { error: 'AI video service is not configured in Supabase.' },
        503
      );
    }
    if (!runwayApiKey) {
      return jsonResponse(
        {
          error:
            'AI video is not configured yet. Add RUNWAYML_API_SECRET to Supabase Edge Function secrets.',
        },
        503
      );
    }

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
      return jsonResponse({ error: 'The request body must be valid JSON.' }, 400);
    }
    if (!isRecord(body) || typeof body.action !== 'string') {
      return jsonResponse({ error: 'Choose a video action.' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (body.action === 'create') {
      if (
        body.hasPermission !== true ||
        typeof body.promptText !== 'string' ||
        typeof body.imageDataUri !== 'string'
      ) {
        return jsonResponse(
          {
            error:
              'A photo, video description, and permission confirmation are required.',
          },
          400
        );
      }

      const promptText = body.promptText.trim();
      const imageDataUri = body.imageDataUri;
      if (!promptText || promptText.length > 1000) {
        return jsonResponse(
          { error: 'The video description must be 1 to 1000 characters.' },
          400
        );
      }
      if (
        imageDataUri.length > imageDataUriLimit ||
        !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
          imageDataUri
        )
      ) {
        return jsonResponse(
          { error: 'Choose a supported JPEG, PNG, or WebP image under 4.5 MB.' },
          400
        );
      }

      const { data: jobId, error: reserveError } = await adminClient.rpc(
        'reserve_ai_video_generation',
        { p_user_id: user.id }
      );
      if (reserveError) {
        throw new Error(`Could not reserve a video job: ${reserveError.message}`);
      }
      if (typeof jobId !== 'string') {
        return jsonResponse(
          {
            error:
              `You have reached the limit of ${dailyGenerationLimit} video generations in 24 hours.`,
          },
          429
        );
      }

      let runwayResponse: Response;
      try {
        runwayResponse = await fetch(`${runwayApiUrl}/v1/image_to_video`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${runwayApiKey}`,
            'Content-Type': 'application/json',
            'X-Runway-Version': runwayApiVersion,
          },
          body: JSON.stringify({
            model: 'gen4_turbo',
            promptImage: [{ uri: imageDataUri, position: 'first' }],
            promptText,
            ratio: '1280:720',
            duration: 5,
          }),
        });
      } catch (error) {
        await updateJob(adminClient, jobId, user.id, { status: 'failed' });
        throw error;
      }

      if (!runwayResponse.ok) {
        await updateJob(adminClient, jobId, user.id, { status: 'failed' });
        const providerError = await getRunwayErrorMessage(
          runwayResponse,
          runwayApiKey
        );
        console.error(
          `Runway generation request failed (${runwayResponse.status}): ${providerError || 'No provider details returned.'}`
        );
        return jsonResponse(
          {
            error:
              providerError
                ? `Runway rejected the video request (${runwayResponse.status}): ${providerError}`
                : `Runway rejected the video request (${runwayResponse.status}). Check your Runway account and try again.`,
          },
          502
        );
      }

      let runwayJob: unknown;
      try {
        runwayJob = await parseResponse(runwayResponse);
      } catch (error) {
        await updateJob(adminClient, jobId, user.id, { status: 'failed' });
        throw error;
      }
      if (!isRecord(runwayJob) || typeof runwayJob.id !== 'string') {
        await updateJob(adminClient, jobId, user.id, { status: 'failed' });
        return jsonResponse(
          { error: 'Runway returned an incomplete video task.' },
          502
        );
      }

      await updateJob(adminClient, jobId, user.id, {
        provider_task_id: runwayJob.id,
        status: 'queued',
      });

      return jsonResponse({ id: jobId, status: 'queued' }, 202);
    }

    if (body.action === 'status') {
      if (
        typeof body.jobId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          body.jobId
        )
      ) {
        return jsonResponse({ error: 'The video job ID is invalid.' }, 400);
      }

      const { data: job, error: jobError } = await adminClient
        .from('ai_video_jobs')
        .select('provider_task_id, status, output_url')
        .eq('id', body.jobId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (jobError) {
        throw new Error(`Could not load video job: ${jobError.message}`);
      }
      if (!job) {
        return jsonResponse({ error: 'Video job not found.' }, 404);
      }
      if (job.status === 'failed') {
        return jsonResponse({
          id: body.jobId,
          status: 'failed',
          error:
            'The video could not be generated. Try a different photo or description.',
        });
      }
      if (job.status === 'succeeded' && job.output_url) {
        return jsonResponse({
          id: body.jobId,
          status: 'succeeded',
          videoUrl: job.output_url,
        });
      }
      if (!job.provider_task_id) {
        return jsonResponse({ id: body.jobId, status: job.status });
      }

      const runwayTask = await fetchRunwayTask(
        job.provider_task_id,
        runwayApiKey
      );
      if (!isRecord(runwayTask) || typeof runwayTask.status !== 'string') {
        return jsonResponse(
          { error: 'Runway returned an invalid video status.' },
          502
        );
      }

      const status = asVideoJobStatus(runwayTask.status);
      if (status === 'succeeded') {
        const outputUrl =
          Array.isArray(runwayTask.output) &&
          typeof runwayTask.output[0] === 'string'
            ? runwayTask.output[0]
            : '';
        if (!outputUrl.startsWith('https://')) {
          await updateJob(adminClient, body.jobId, user.id, {
            status: 'failed',
          });
          return jsonResponse(
            { error: 'Runway did not return a playable video.' },
            502
          );
        }
        await updateJob(adminClient, body.jobId, user.id, {
          status,
          output_url: outputUrl,
        });
        return jsonResponse({
          id: body.jobId,
          status,
          videoUrl: outputUrl,
        });
      }

      if (status === 'failed') {
        await updateJob(adminClient, body.jobId, user.id, { status });
      } else if (job.status !== status) {
        await updateJob(adminClient, body.jobId, user.id, { status });
      }

      return jsonResponse({ id: body.jobId, status });
    }

    return jsonResponse({ error: 'Unknown video action.' }, 400);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'AI video request failed.';
    console.error(message);
    return jsonResponse(
      { error: 'AI video request failed. Please try again later.' },
      500
    );
  }
});
