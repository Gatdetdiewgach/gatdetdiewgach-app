import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { GroupMeeting } from './groups';

type ReminderMeeting = Pick<GroupMeeting, 'id' | 'title' | 'startsAt'>;

const reminderKind = 'group-meeting-reminder';
const reminderOffsetMs = 60 * 60 * 1000;
const channelId = 'meeting-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isMeetingReminder(
  request: Notifications.NotificationRequest,
  groupCode?: string,
  meetingId?: string
): boolean {
  const data = request.content.data;
  return (
    isRecord(data) &&
    data.kind === reminderKind &&
    (groupCode === undefined || data.groupCode === groupCode) &&
    (meetingId === undefined || data.meetingId === meetingId)
  );
}

async function cancelRequests(
  requests: Notifications.NotificationRequest[]
): Promise<void> {
  for (const request of requests) {
    await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
}

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(channelId, {
    name: 'Meeting reminders',
    importance: AndroidImportance.DEFAULT,
    sound: 'default',
  });
}

async function ensurePermission(): Promise<void> {
  await ensureChannel();
  const existing = await Notifications.getPermissionsAsync();
  const permission =
    existing.granted ? existing : await Notifications.requestPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      'Notifications are disabled. Allow them in your phone settings to set a reminder.'
    );
  }
}

function getReminderDate(startsAt: string): Date {
  const startsAtMs = Date.parse(startsAt);
  if (Number.isNaN(startsAtMs)) {
    throw new Error('This meeting has an invalid start time.');
  }
  return new Date(startsAtMs - reminderOffsetMs);
}

async function scheduleNotification(
  meeting: ReminderMeeting,
  groupCode: string
): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${meeting.title} starts in 1 hour`,
      body: `Your group meeting starts at ${new Date(meeting.startsAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })}.`,
      sound: 'default',
      data: {
        kind: reminderKind,
        meetingId: meeting.id,
        groupCode,
        startsAt: meeting.startsAt,
        meetingTitle: meeting.title,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: getReminderDate(meeting.startsAt),
      channelId,
      delivery: 'bestEffort',
    },
  });
}

export async function scheduleMeetingReminder(
  meeting: ReminderMeeting,
  groupCode: string
): Promise<boolean> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  await cancelRequests(
    requests.filter((request) =>
      isMeetingReminder(request, groupCode, meeting.id)
    )
  );

  const reminderDate = getReminderDate(meeting.startsAt);
  if (reminderDate.getTime() <= Date.now()) {
    return false;
  }

  await ensurePermission();
  await scheduleNotification(meeting, groupCode);
  return true;
}

export async function cancelMeetingReminder(
  meetingId: string,
  groupCode: string
): Promise<void> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  await cancelRequests(
    requests.filter((request) =>
      isMeetingReminder(request, groupCode, meetingId)
    )
  );
}

export async function cancelGroupMeetingReminders(
  groupCode: string
): Promise<void> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  await cancelRequests(
    requests.filter((request) => isMeetingReminder(request, groupCode))
  );
}

export async function cancelAllMeetingReminders(): Promise<void> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  await cancelRequests(requests.filter((request) => isMeetingReminder(request)));
}

export async function syncGroupMeetingReminders(
  groupCode: string,
  meetings: GroupMeeting[]
): Promise<string[]> {
  const meetingsById = new Map(meetings.map((meeting) => [meeting.id, meeting]));
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  const requestsByMeetingId = new Map<
    string,
    Notifications.NotificationRequest[]
  >();

  for (const request of requests) {
    if (!isMeetingReminder(request, groupCode)) {
      continue;
    }

    const data = request.content.data;
    if (!isRecord(data) || typeof data.meetingId !== 'string') {
      await cancelRequests([request]);
      continue;
    }

    const groupRequests = requestsByMeetingId.get(data.meetingId) ?? [];
    groupRequests.push(request);
    requestsByMeetingId.set(data.meetingId, groupRequests);
  }

  const permission = await Notifications.getPermissionsAsync();
  const reminderIds: string[] = [];

  for (const [meetingId, scheduledRequests] of requestsByMeetingId) {
    const meeting = meetingsById.get(meetingId);
    if (!meeting || getReminderDate(meeting.startsAt).getTime() <= Date.now()) {
      await cancelRequests(scheduledRequests);
      continue;
    }

    const matchingRequest = scheduledRequests.find((request) => {
      const data = request.content.data;
      return (
        isRecord(data) &&
        data.startsAt === meeting.startsAt &&
        data.meetingTitle === meeting.title
      );
    });

    if (matchingRequest) {
      await cancelRequests(
        scheduledRequests.filter(
          (request) => request.identifier !== matchingRequest.identifier
        )
      );
      reminderIds.push(meetingId);
      continue;
    }

    await cancelRequests(scheduledRequests);
    if (permission.granted) {
      await scheduleNotification(meeting, groupCode);
      reminderIds.push(meetingId);
    }
  }

  return reminderIds;
}
