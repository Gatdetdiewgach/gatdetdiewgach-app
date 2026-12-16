import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

const channelId = 'group-chat-messages';
const callChannelId = 'group-call-alerts';

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(channelId, {
    name: 'Group chat messages',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
  });
}

async function ensureCallChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(callChannelId, {
    name: 'Group call alerts',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
  });
}

export async function getChatSoundPermission(): Promise<boolean> {
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted;
}

export async function requestChatSoundPermission(): Promise<boolean> {
  await ensureChannel();
  const existing = await Notifications.getPermissionsAsync();
  const permission = existing.granted
    ? existing
    : await Notifications.requestPermissionsAsync();
  return permission.granted;
}

export async function notifyIncomingChatMessage(
  groupName: string,
  senderName: string,
  body: string
): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    return;
  }

  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${senderName} in ${groupName}`,
      body,
      sound: 'default',
    },
    trigger: null,
  });
}

export async function notifyIncomingGroupCall(
  groupName: string,
  callerName: string
): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    return;
  }

  await ensureCallChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${callerName} started a call`,
      body: `Join the ${groupName} group call.`,
      sound: 'default',
    },
    trigger: null,
  });
}
