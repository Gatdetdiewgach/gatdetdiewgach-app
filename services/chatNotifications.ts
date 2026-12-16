export async function getChatSoundPermission(): Promise<boolean> {
  return false;
}

export async function requestChatSoundPermission(): Promise<boolean> {
  return false;
}

export async function notifyIncomingChatMessage(
  _groupName: string,
  _senderName: string,
  _body: string
): Promise<void> {
  throw new Error('Chat sound notifications are only available on mobile.');
}

export async function notifyIncomingGroupCall(
  _groupName: string,
  _callerName: string
): Promise<void> {
  throw new Error('Call sound notifications are only available on mobile.');
}
