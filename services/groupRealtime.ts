import { createClient } from '@supabase/supabase-js';
import { supabaseAnonKey, supabaseUrl } from '../config/supabase';

export type OnlineGroupMember = {
  userId: string;
  displayName: string;
};

export type GroupCallAnnouncement = {
  groupCode: string;
  callerId: string;
  callerName: string;
};

export type GroupChatAnnouncement = {
  senderId: string;
  senderName: string;
  body: string;
};

const client = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readOnlineMembers(
  presenceState: Record<string, Record<string, unknown>[]>,
  currentUserId: string
): OnlineGroupMember[] {
  const membersById = new Map<string, OnlineGroupMember>();

  for (const presenceEntries of Object.values(presenceState)) {
    for (const presence of presenceEntries) {
      if (
        typeof presence.userId === 'string' &&
        presence.userId !== currentUserId &&
        typeof presence.displayName === 'string'
      ) {
        membersById.set(presence.userId, {
          userId: presence.userId,
          displayName: presence.displayName,
        });
      }
    }
  }

  return [...membersById.values()];
}

export async function subscribeToGroupRealtime(options: {
  groupCode: string;
  accessToken: string;
  userId: string;
  displayName: string;
  onOnlineMembers: (members: OnlineGroupMember[]) => void;
  onCallStarted: (announcement: GroupCallAnnouncement) => void;
  onChatMessage: (announcement: GroupChatAnnouncement) => void;
}): Promise<{
  announceCall: () => Promise<void>;
  announceChatMessage: (message: {
    senderName: string;
    body: string;
  }) => Promise<void>;
  unsubscribe: () => void;
}> {
  await client.realtime.setAuth(options.accessToken);

  const channel = client.channel(`group-presence:${options.groupCode}`, {
    config: {
      private: true,
      presence: { key: options.userId },
    },
  });

  channel.on('presence', { event: 'sync' }, () => {
    options.onOnlineMembers(
      readOnlineMembers(
        channel.presenceState<Record<string, unknown>>(),
        options.userId
      )
    );
  });

  channel.on('broadcast', { event: 'group-call-started' }, ({ payload }) => {
    if (
      isRecord(payload) &&
      payload.groupCode === options.groupCode &&
      typeof payload.callerId === 'string' &&
      payload.callerId !== options.userId &&
      typeof payload.callerName === 'string'
    ) {
      options.onCallStarted({
        groupCode: options.groupCode,
        callerId: payload.callerId,
        callerName: payload.callerName,
      });
    }
  });

  channel.on('broadcast', { event: 'group-chat-message' }, ({ payload }) => {
    if (
      isRecord(payload) &&
      typeof payload.senderId === 'string' &&
      payload.senderId !== options.userId &&
      typeof payload.senderName === 'string' &&
      typeof payload.body === 'string'
    ) {
      options.onChatMessage({
        senderId: payload.senderId,
        senderName: payload.senderName,
        body: payload.body,
      });
    }
  });

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      channel.subscribe(async (status, error) => {
        if (status === 'SUBSCRIBED' && !settled) {
          settled = true;
          try {
            const response = await channel.track({
              userId: options.userId,
              displayName: options.displayName,
            });
            if (response !== 'ok') {
              throw new Error(`Could not publish online status (${response}).`);
            }
            resolve();
          } catch (trackError) {
            reject(trackError);
          }
        } else if (
          !settled &&
          (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')
        ) {
          settled = true;
          reject(error ?? new Error('Could not connect to group presence.'));
        }
      });
    });
  } catch (error) {
    await client.removeChannel(channel);
    throw error;
  }

  return {
    announceCall: async () => {
      const response = await channel.send({
        type: 'broadcast',
        event: 'group-call-started',
        payload: {
          groupCode: options.groupCode,
          callerId: options.userId,
          callerName: options.displayName,
        },
      });
      if (response !== 'ok') {
        throw new Error(`Could not notify group members (${response}).`);
      }
    },
    announceChatMessage: async (message) => {
      const response = await channel.send({
        type: 'broadcast',
        event: 'group-chat-message',
        payload: {
          senderId: options.userId,
          senderName: message.senderName,
          body: message.body,
        },
      });
      if (response !== 'ok') {
        throw new Error(`Could not notify group members (${response}).`);
      }
    },
    unsubscribe: () => {
      void client.removeChannel(channel);
    },
  };
}
