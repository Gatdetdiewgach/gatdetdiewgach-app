import type { GroupMeeting } from './groups';

type ReminderMeeting = Pick<GroupMeeting, 'id' | 'title' | 'startsAt'>;

export async function scheduleMeetingReminder(
  meeting: ReminderMeeting,
  groupCode: string
): Promise<boolean> {
  throw new Error('Meeting reminders are only available on Android and iOS.');
}

export async function cancelMeetingReminder(
  meetingId: string,
  groupCode: string
): Promise<void> {}

export async function cancelGroupMeetingReminders(
  groupCode: string
): Promise<void> {}

export async function cancelAllMeetingReminders(): Promise<void> {}

export async function syncGroupMeetingReminders(
  groupCode: string,
  meetings: GroupMeeting[]
): Promise<string[]> {
  return [];
}
