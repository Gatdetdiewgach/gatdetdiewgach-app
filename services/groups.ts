import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type GroupCategory = 'church' | 'university';
export type GroupRole = 'owner' | 'member';

export type Group = {
  name: string;
  code: string;
  category: GroupCategory;
  role: GroupRole;
};

export type GroupMeeting = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  details: string | null;
  canCancel: boolean;
};

export type GroupMessage = {
  id: string;
  body: string;
  createdAt: string;
  senderName: string;
  isMine: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function callMeetingFunction(
  accessToken: string,
  functionName:
    | 'create_group_meeting'
    | 'list_group_meetings'
    | 'cancel_group_meeting'
    | 'update_group_meeting'
    | 'list_group_messages'
    | 'send_group_message',
  params: Record<string, string>
): Promise<unknown> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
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

  return result;
}

function parseMeeting(value: unknown): GroupMeeting {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.starts_at !== 'string' ||
    Number.isNaN(Date.parse(value.starts_at)) ||
    (value.location !== null && typeof value.location !== 'string') ||
    (value.details !== null && typeof value.details !== 'string') ||
    typeof value.can_cancel !== 'boolean'
  ) {
    throw new Error('Supabase returned incomplete meeting details.');
  }

  return {
    id: value.id,
    title: value.title,
    startsAt: value.starts_at,
    location: value.location,
    details: value.details,
    canCancel: value.can_cancel,
  };
}

function parseGroupMessage(value: unknown): GroupMessage {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.body !== 'string' ||
    typeof value.created_at !== 'string' ||
    Number.isNaN(Date.parse(value.created_at)) ||
    typeof value.sender_name !== 'string' ||
    typeof value.is_mine !== 'boolean'
  ) {
    throw new Error('Supabase returned incomplete message details.');
  }

  return {
    id: value.id,
    body: value.body,
    createdAt: value.created_at,
    senderName: value.sender_name,
    isMine: value.is_mine,
  };
}

async function callGroupFunction(
  accessToken: string,
  functionName: 'create_group' | 'join_group',
  params: Record<string, string>
): Promise<Group> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/${functionName}`,
    {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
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
    typeof result.code !== 'string' ||
    (result.category !== 'church' && result.category !== 'university') ||
    (result.role !== 'owner' && result.role !== 'member')
  ) {
    throw new Error('Supabase returned incomplete group details.');
  }

  return {
    name: result.name,
    code: result.code,
    category: result.category,
    role: result.role,
  };
}

export async function createGroup(
  accessToken: string,
  name: string,
  category: GroupCategory
): Promise<Group> {
  return callGroupFunction(accessToken, 'create_group', { name, category });
}

export async function joinGroup(
  accessToken: string,
  code: string
): Promise<Group> {
  return callGroupFunction(accessToken, 'join_group', { code });
}

export async function listMyGroups(accessToken: string): Promise<Group[]> {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/my_groups`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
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
      isRecord(result) && typeof result.message === 'string'
        ? result.message
        : `Supabase request failed (${response.status}).`;
    throw new Error(message);
  }

  if (!Array.isArray(result)) {
    throw new Error('Supabase returned an invalid group list.');
  }

  return result.map((group) => {
    if (
      !isRecord(group) ||
      typeof group.name !== 'string' ||
      typeof group.code !== 'string' ||
      (group.category !== 'church' && group.category !== 'university') ||
      (group.role !== 'owner' && group.role !== 'member')
    ) {
      throw new Error('Supabase returned incomplete group details.');
    }

    return {
      name: group.name,
      code: group.code,
      category: group.category,
      role: group.role,
    };
  });
}

async function updateMembership(
  accessToken: string,
  functionName: 'leave_group' | 'delete_group',
  code: string
): Promise<void> {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ code }),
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
      isRecord(result) && typeof result.message === 'string'
        ? result.message
        : `Supabase request failed (${response.status}).`;
    throw new Error(message);
  }
}

export function leaveGroup(accessToken: string, code: string): Promise<void> {
  return updateMembership(accessToken, 'leave_group', code);
}

export function deleteGroup(accessToken: string, code: string): Promise<void> {
  return updateMembership(accessToken, 'delete_group', code);
}

export async function listGroupMeetings(
  accessToken: string,
  groupCode: string
): Promise<GroupMeeting[]> {
  const result = await callMeetingFunction(
    accessToken,
    'list_group_meetings',
    { group_code: groupCode }
  );

  if (!Array.isArray(result)) {
    throw new Error('Supabase returned an invalid meeting list.');
  }

  return result.map(parseMeeting);
}

export async function createGroupMeeting(
  accessToken: string,
  meeting: {
    groupCode: string;
    title: string;
    startsAt: string;
    location: string;
    details: string;
  }
): Promise<GroupMeeting> {
  const result = await callMeetingFunction(
    accessToken,
    'create_group_meeting',
    {
      group_code: meeting.groupCode,
      meeting_title: meeting.title,
      meeting_starts_at: meeting.startsAt,
      meeting_location: meeting.location,
      meeting_details: meeting.details,
    }
  );

  return parseMeeting(result);
}

export async function cancelGroupMeeting(
  accessToken: string,
  meetingId: string
): Promise<void> {
  const result = await callMeetingFunction(
    accessToken,
    'cancel_group_meeting',
    { meeting_id: meetingId }
  );

  if (!isRecord(result) || result.cancelled !== true) {
    throw new Error('Supabase did not confirm meeting cancellation.');
  }
}

export async function updateGroupMeeting(
  accessToken: string,
  meeting: {
    id: string;
    title: string;
    startsAt: string;
    location: string;
    details: string;
  }
): Promise<GroupMeeting> {
  const result = await callMeetingFunction(
    accessToken,
    'update_group_meeting',
    {
      target_meeting_id: meeting.id,
      meeting_title: meeting.title,
      meeting_starts_at: meeting.startsAt,
      meeting_location: meeting.location,
      meeting_details: meeting.details,
    }
  );

  return parseMeeting(result);
}

export async function listGroupMessages(
  accessToken: string,
  groupCode: string
): Promise<GroupMessage[]> {
  const result = await callMeetingFunction(
    accessToken,
    'list_group_messages',
    { group_code: groupCode }
  );

  if (!Array.isArray(result)) {
    throw new Error('Supabase returned an invalid message list.');
  }

  return result.map(parseGroupMessage);
}

export async function sendGroupMessage(
  accessToken: string,
  groupCode: string,
  body: string
): Promise<GroupMessage> {
  const result = await callMeetingFunction(
    accessToken,
    'send_group_message',
    { group_code: groupCode, message_body: body }
  );

  return parseGroupMessage(result);
}
