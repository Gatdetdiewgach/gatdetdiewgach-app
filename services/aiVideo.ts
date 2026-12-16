import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type AIVideoJobStatus =
  | 'submitting'
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed';

export type AIVideoJob = {
  id: string;
  status: AIVideoJobStatus;
  videoUrl?: string;
  error?: string;
};

function isAIVideoJobStatus(value: unknown): value is AIVideoJobStatus {
  return (
    value === 'submitting' ||
    value === 'queued' ||
    value === 'running' ||
    value === 'succeeded' ||
    value === 'failed'
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function requestAIVideo(
  accessToken: string,
  payload: Record<string, unknown>
): Promise<AIVideoJob> {
  const response = await fetch(`${supabaseUrl}/functions/v1/runway-video`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? 'Supabase returned an invalid AI video response.'
        : `Could not contact the video service (${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === 'string'
        ? result.error
        : `Could not contact the video service (${response.status}).`
    );
  }

  if (
    !isRecord(result) ||
    typeof result.id !== 'string' ||
    !isAIVideoJobStatus(result.status)
  ) {
    throw new Error('Supabase returned incomplete AI video details.');
  }

  return {
    id: result.id,
    status: result.status,
    ...(typeof result.videoUrl === 'string' ? { videoUrl: result.videoUrl } : {}),
    ...(typeof result.error === 'string' ? { error: result.error } : {}),
  };
}

export function createAIVideo(
  accessToken: string,
  imageDataUri: string,
  promptText: string,
  hasPermission: boolean
): Promise<AIVideoJob> {
  return requestAIVideo(accessToken, {
    action: 'create',
    imageDataUri,
    promptText,
    hasPermission,
  });
}

export function getAIVideoStatus(
  accessToken: string,
  jobId: string
): Promise<AIVideoJob> {
  return requestAIVideo(accessToken, { action: 'status', jobId });
}
