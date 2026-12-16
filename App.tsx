import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Share,
  ScrollView,
  Image,
  BackHandler,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  View,
  AppState,
  type ScrollViewInstance,
  Alert,
} from 'react-native';{Alert}
import {
  getUserProfile,
  refreshSession,
  signIn,
  signUp,
  updateUserProfile,
} from './services/auth';
import type { AuthSession } from './services/auth';
import {
  cancelGroupMeeting,
  createGroupMeeting,
  createGroup as createSharedGroup,
  deleteGroup as deleteSharedGroup,
  leaveGroup as leaveSharedGroup,
  joinGroup as joinSharedGroup,
  listGroupMessages,
  listGroupMeetings,
  listMyGroups,
  sendGroupMessage,
  updateGroupMeeting,
} from './services/groups';
import type {
  Group,
  GroupCategory,
  GroupMessage,
  GroupMeeting,
} from './services/groups';
import {
  getChatSoundPermission,
  notifyIncomingChatMessage,
  notifyIncomingGroupCall,
  requestChatSoundPermission,
} from './services/chatNotifications';
import {
  subscribeToGroupRealtime,
  type GroupCallAnnouncement,
  type OnlineGroupMember,
} from './services/groupRealtime';
import {
  getGroupCallCredentials,
  type GroupCallCredentials,
} from './services/livekit';
import GroupCall from './components/GroupCall';
import AIVideoCreator from './components/AIVideoCreator';
import {
  cancelAllMeetingReminders,
  cancelGroupMeetingReminders,
  cancelMeetingReminder,
  scheduleMeetingReminder,
  syncGroupMeetingReminders,
} from './services/meetingReminders';
import {
  deleteSavedRefreshToken,
  getSavedRefreshToken,
  saveRefreshToken,
} from './services/sessionStorage';

type Screen =
  | 'auth'
  | 'home'
  | 'join'
  | 'create'
  | 'meetings'
  | 'chat'
  | 'profile'
  | 'ai-video'
  | 'video-call'
  | 'audio-call'
  | 'delete-message or edit-message';
type AuthMode = 'sign-in' | 'sign-up';
type GroupManageAction = { code: string; action: 'leave' | 'delete' };
type ActiveGroupCall = { group: Group; credentials: GroupCallCredentials };
type GroupRealtimeConnection = Awaited<
  ReturnType<typeof subscribeToGroupRealtime>
>;
export default function App() {
  const [screen, setScreen] = useState<Screen>('auth');
  const [authMode, setAuthMode] = useState<AuthMode>('sign-in');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [hasContinuedFromWelcome, setHasContinuedFromWelcome] =
    useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
useEffect(() => {
  const subscription = BackHandler.addEventListener(
    'hardwareBackPress',
    () => {
      if (screen !== 'home' && screen !== 'auth') {
        setScreen('home');
        return true;
      }
      return false;
    }
  );
  return () => subscription.remove();
}, [screen]);
  const [authMessage, setAuthMessage] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupName, setGroupName] = useState('');
  const [groupCategory, setGroupCategory] = useState<GroupCategory>('church');
  const [meetingGroup, setMeetingGroup] = useState<Group | null>(null);
  const [chatGroup, setChatGroup] = useState<Group | null>(null);
  const [chatMessages, setChatMessages] = useState<GroupMessage[]>([]);
const confirmDeleteMessage = (messageId: string | number) => {
  Alert.alert('Delete message', 'Delete this message?)', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete',
      style: 'destructive',
      onPress: () =>
        setChatMessages((current) =>
          current.filter((m) => m.id !== messageId)
        ),
    },
  ]);
};







  const [chatDraft, setChatDraft] = useState('');
  const [chatError, setChatError] = useState('');
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const chatScrollRef = useRef<ScrollViewInstance | null>(null);
  const groupRealtimeConnections = useRef(
    new Map<string, GroupRealtimeConnection>()
  );
  const activeCallRef = useRef(false);
  const chatSoundsEnabledRef = useRef(false);
  const [onlineMembersByGroup, setOnlineMembersByGroup] = useState<
    Record<string, OnlineGroupMember[]>
  >({});
  const [groupRealtimeErrors, setGroupRealtimeErrors] = useState<
    Record<string, string>
  >({});
  const [incomingCall, setIncomingCall] =
    useState<GroupCallAnnouncement | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveGroupCall | null>(null);
  const [isStartingGroupCall, setIsStartingGroupCall] = useState(false);
  const [callError, setCallError] = useState('');
  const [chatSoundsEnabled, setChatSoundsEnabled] = useState(false);
  const [chatSoundMessage, setChatSoundMessage] = useState('');
  const [meetings, setMeetings] = useState<GroupMeeting[]>([]);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [meetingDetails, setMeetingDetails] = useState('');
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null);
  const [meetingMessage, setMeetingMessage] = useState('');
  const [meetingReminderMessage, setMeetingReminderMessage] = useState('');
  const [meetingReminderIds, setMeetingReminderIds] = useState<string[]>([]);
  const [managingMeetingReminderId, setManagingMeetingReminderId] = useState<
    string | null
  >(null);
  const [meetingError, setMeetingError] = useState('');
  const [meetingCancelId, setMeetingCancelId] = useState<string | null>(null);
  const [meetingCancelError, setMeetingCancelError] = useState('');
  const [isLoadingMeetings, setIsLoadingMeetings] = useState(false);
  const [isSchedulingMeeting, setIsSchedulingMeeting] = useState(false);
  const [isCancellingMeeting, setIsCancellingMeeting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | GroupCategory
  >('all');
  const [createMessage, setCreateMessage] = useState('');
  const [joinMessage, setJoinMessage] = useState('');
  const [shareError, setShareError] = useState('');
  const [groupManageAction, setGroupManageAction] =
    useState<GroupManageAction | null>(null);
  const [groupManageError, setGroupManageError] = useState('');
  const [homeMessage, setHomeMessage] = useState('');
  const [isManagingGroup, setIsManagingGroup] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const chatAccessToken = session?.accessToken;

  useEffect(() => {
    activeCallRef.current = activeCall !== null;
  }, [activeCall]);

  useEffect(() => {
    chatSoundsEnabledRef.current = chatSoundsEnabled;
  }, [chatSoundsEnabled]);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (activeCall) {
          setActiveCall(null);
          return true;
        }

        if (!session) {
          if (hasContinuedFromWelcome) {
            setHasContinuedFromWelcome(false);
            return true;
          }
          return false;
        }

        if (screen === 'ai-video' || screen === 'profile') {
          setScreen('home');
          return true;
        }

        if (screen === 'create') {
          setGroupName('');
          setCreateMessage('');
          setScreen('home');
          return true;
        }

        if (screen === 'join') {
          setJoinCode('');
          setJoinMessage('');
          setScreen('home');
          return true;
        }

        if (screen === 'chat') {
          setChatGroup(null);
          setChatMessages([]);
          setChatDraft('');
          setChatError('');
          setScreen('home');
          return true;
        }

        if (screen === 'meetings') {
          if (meetingCancelId) {
            setMeetingCancelId(null);
            setMeetingCancelError('');
            return true;
          }
          if (editingMeetingId) {
            setEditingMeetingId(null);
            setMeetingTitle('');
            setMeetingDate('');
            setMeetingTime('');
            setMeetingLocation('');
            setMeetingDetails('');
            setMeetingError('');
            setMeetingMessage('');
            return true;
          }
          setMeetingGroup(null);
          setMeetings([]);
          setMeetingError('');
          setMeetingMessage('');
          setMeetingReminderMessage('');
          setMeetingReminderIds([]);
          setMeetingCancelId(null);
          setMeetingCancelError('');
          setScreen('home');
          return true;
        }

        if (screen === 'home') {
          if (groupManageAction) {
            setGroupManageAction(null);
            setGroupManageError('');
            return true;
          }
          if (incomingCall) {
            setIncomingCall(null);
            return true;
          }
          if (selectedCategory !== 'all') {
            setSelectedCategory('all');
            return true;
          }
        }

        return false;
      }
    );

    return () => subscription.remove();
  }, [
    activeCall,
    editingMeetingId,
    groupManageAction,
    hasContinuedFromWelcome,
    incomingCall,
    meetingCancelId,
    screen,
    selectedCategory,
    session,
  ]);

  useEffect(() => {
    let isActive = true;

    const restoreSavedSession = async () => {
      try {
        const refreshToken = await getSavedRefreshToken();
        if (!refreshToken) {
          return;
        }

        const restoredSession = await refreshSession(refreshToken);
        await saveRefreshToken(restoredSession.refreshToken);
        const savedGroups = await listMyGroups(restoredSession.accessToken);

        if (isActive) {
          setSession(restoredSession);
          setGroups(savedGroups);
          setScreen('home');
        }
      } catch (error) {
        if (isActive) {
          setAuthMessage(
            error instanceof Error
              ? `Could not restore your sign-in: ${error.message}`
              : 'Could not restore your sign-in. Please sign in again.'
          );
        }
      } finally {
        if (isActive) {
          setIsRestoringSession(false);
        }
      }
    };

    void restoreSavedSession();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    let isActive = true;
    let isRefreshing = false;
    let retryTimeout: ReturnType<typeof setTimeout> | undefined;
    const refreshBeforeExpiryMs = 5 * 60 * 1000;

    const refreshIfNeeded = async () => {
      if (
        !isActive ||
        isRefreshing ||
        session.expiresAt - Date.now() > refreshBeforeExpiryMs
      ) {
        return;
      }

      isRefreshing = true;
      try {
        const refreshedSession = await refreshSession(session.refreshToken);
        let persistenceFailed = false;
        try {
          await saveRefreshToken(refreshedSession.refreshToken);
        } catch {
          persistenceFailed = true;
        }

        if (isActive) {
          setSession(refreshedSession);
          setAuthMessage(
            persistenceFailed
              ? 'Your session was refreshed but could not be saved for next time.'
              : ''
          );
        }
      } catch (error) {
        if (isActive) {
          setAuthMessage(
            error instanceof Error
              ? `Could not refresh your sign-in: ${error.message}`
              : 'Could not refresh your sign-in. Please check your connection.'
          );
          retryTimeout = setTimeout(() => {
            void refreshIfNeeded();
          }, 60_000);
        }
      } finally {
        isRefreshing = false;
      }
    };

    const refreshTimeout = setTimeout(
      () => {
        void refreshIfNeeded();
      },
      Math.max(0, session.expiresAt - Date.now() - refreshBeforeExpiryMs)
    );
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshIfNeeded();
      }
    });

    return () => {
      isActive = false;
      clearTimeout(refreshTimeout);
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
      subscription.remove();
    };
  }, [session]);

  useEffect(() => {
    if (!session || groups.length === 0) {
      return;
    }

    let isActive = true;
    const currentConnections = groupRealtimeConnections.current;
    const connections = new Map<string, GroupRealtimeConnection>();

    for (const group of groups) {
      void subscribeToGroupRealtime({
        groupCode: group.code,
        accessToken: session.accessToken,
        userId: session.userId,
        displayName: session.displayName.trim() || 'Group member',
        onOnlineMembers: (members) => {
          if (!isActive) {
            return;
          }
          setOnlineMembersByGroup((currentMembers) => ({
            ...currentMembers,
            [group.code]: members,
          }));
          setGroupRealtimeErrors((currentErrors) => {
            const remainingErrors = { ...currentErrors };
            delete remainingErrors[group.code];
            return remainingErrors;
          });
        },
        onCallStarted: (announcement) => {
          if (isActive && !activeCallRef.current) {
            setIncomingCall(announcement);
            if (Platform.OS !== 'web') {
              void notifyIncomingGroupCall(
                group.name,
                announcement.callerName
              ).catch((error: unknown) => {
                setChatSoundMessage(
                  error instanceof Error
                    ? `Could not play the call alert: ${error.message}`
                    : 'Could not play the call alert.'
                );
              });
            }
          }
        },
        onChatMessage: (announcement) => {
          if (isActive && chatSoundsEnabledRef.current) {
            void notifyIncomingChatMessage(
              group.name,
              announcement.senderName,
              announcement.body
            ).catch((error: unknown) => {
              setChatSoundMessage(
                error instanceof Error
                  ? `Could not play the message alert: ${error.message}`
                  : 'Could not play the message alert.'
              );
            });
          }
        },
      })
        .then((connection) => {
          if (!isActive) {
            connection.unsubscribe();
            return;
          }
          connections.set(group.code, connection);
          currentConnections.set(group.code, connection);
          setGroupRealtimeErrors((currentErrors) => {
            const remainingErrors = { ...currentErrors };
            delete remainingErrors[group.code];
            return remainingErrors;
          });
        })
        .catch((error: unknown) => {
          if (!isActive) {
            return;
          }
          setOnlineMembersByGroup((currentMembers) => {
            const remainingMembers = { ...currentMembers };
            delete remainingMembers[group.code];
            return remainingMembers;
          });
          setGroupRealtimeErrors((currentErrors) => ({
            ...currentErrors,
            [group.code]:
              error instanceof Error
                ? error.message
                : 'Could not connect to group presence.',
          }));
        });
    }

    return () => {
      isActive = false;
      for (const [groupCode, connection] of connections) {
        connection.unsubscribe();
        if (currentConnections.get(groupCode) === connection) {
          currentConnections.delete(groupCode);
        }
      }
    };
  }, [groups, session]);

  useEffect(() => {
    if (!session || Platform.OS === 'web') {
      return;
    }

    let isActive = true;
    void getChatSoundPermission()
      .then((isEnabled) => {
        if (isActive) {
          setChatSoundsEnabled(isEnabled);
        }
      })
      .catch((error: unknown) => {
        if (isActive) {
          setChatSoundMessage(
            error instanceof Error
              ? `Could not check notification permission: ${error.message}`
              : 'Could not check notification permission.'
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [session]);

  useEffect(() => {
    if (screen !== 'chat' || !chatGroup || !chatAccessToken) {
      return;
    }

    let isActive = true;
    let isFetching = false;
    let hasLoaded = false;

    const loadMessages = async () => {
      if (!isActive || isFetching) {
        return;
      }

      isFetching = true;
      try {
        const loadedMessages = await listGroupMessages(
          chatAccessToken,
          chatGroup.code
        );
        if (isActive) {
          setChatMessages((currentMessages) => {
            if (
              currentMessages.length === loadedMessages.length &&
              currentMessages.every(
                (message, index) => message.id === loadedMessages[index]?.id
              )
            ) {
              return currentMessages;
            }
            return loadedMessages;
          });
          setChatError('');
        }
      } catch (error) {
        if (isActive) {
          setChatError(
            error instanceof Error
              ? error.message
              : 'Could not load group messages.'
          );
        }
      } finally {
        isFetching = false;
        if (isActive && !hasLoaded) {
          hasLoaded = true;
          setIsLoadingChat(false);
        }
      }
    };

    void loadMessages();
    const interval = setInterval(() => {
      void loadMessages();
    }, 8_000);

    return () => {
      isActive = false;
      clearInterval(interval);
    };
  }, [chatAccessToken, chatGroup, screen]);

  const startApp = async (newSession: AuthSession) => {
    const savedGroups = await listMyGroups(newSession.accessToken);
    const isPersistent = await saveRefreshToken(newSession.refreshToken);
    setSession(newSession);
    setGroups(savedGroups);
    setPassword('');
    setIsPasswordVisible(false);
    setAuthMessage(
      isPersistent
        ? ''
        : 'Secure session storage is unavailable on this platform. Sign in again next time.'
    );
    setScreen('home');
  };

  const submitAuth = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setAuthMessage('Enter your email and password.');
      return;
    }

    setIsAuthenticating(true);
    setAuthMessage('');
    try {
      if (authMode === 'sign-up') {
        const newSession = await signUp(trimmedEmail, password);
        if (!newSession) {
          setAuthMode('sign-in');
          setAuthMessage(
            'Account created. Confirm your email, then sign in.'
          );
          return;
        }
        await startApp(newSession);
      } else {
        await startApp(await signIn(trimmedEmail, password));
      }
    } catch (error) {
      setAuthMessage(
        error instanceof Error ? error.message : 'Account request failed.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const signOut = async () => {
    let reminderCleanupMessage = '';
    try {
      await deleteSavedRefreshToken();
      try {
        await cancelAllMeetingReminders();
      } catch (error) {
        reminderCleanupMessage =
          error instanceof Error
            ? `You signed out, but reminders could not be cleared: ${error.message}`
            : 'You signed out, but reminders could not be cleared.';
      }
      setSession(null);
      setGroups([]);
      setChatGroup(null);
      setChatMessages([]);
      setChatDraft('');
      setActiveCall(null);
      setIncomingCall(null);
      setOnlineMembersByGroup({});
      setChatSoundsEnabled(false);
      setMeetingReminderIds([]);
      setGroupManageAction(null);
      setGroupManageError('');
      setProfileName('');
      setProfileMessage('');
      setPassword('');
      setAuthMessage(reminderCleanupMessage);
      setScreen('auth');
    } catch (error) {
      setAuthMessage(
        error instanceof Error
          ? `Could not clear the saved sign-in: ${error.message}`
          : 'Could not clear the saved sign-in.'
      );
    }
  };

  const openGroupChat = (group: Group) => {
    if (!session) {
      setScreen('auth');
      return;
    }

    setChatGroup(group);
    setChatMessages([]);
    setChatDraft('');
    setChatError('');
    setIsLoadingChat(true);
    setScreen('chat');
  };

  const sendChatDraft = async () => {
    if (!session || !chatGroup) {
      setScreen('auth');
      return;
    }

    const body = chatDraft.trim();
    if (!body) {
      return;
    }
    if (body.length > 1000) {
      setChatError('Messages must be 1000 characters or fewer.');
      return;
    }

    setIsSendingChat(true);
    setChatError('');
    try {
      const sentMessage = await sendGroupMessage(
        session.accessToken,
        chatGroup.code,
        body
      );
      setChatMessages((currentMessages) => {
        const messagesById = new Map(
          currentMessages.map((message) => [message.id, message])
        );
        messagesById.set(sentMessage.id, sentMessage);
        return [...messagesById.values()].sort(
          (first, second) =>
            Date.parse(first.createdAt) - Date.parse(second.createdAt)
        );
      });
      const realtimeConnection = groupRealtimeConnections.current.get(
        chatGroup.code
      );
      if (realtimeConnection) {
        try {
          await realtimeConnection.announceChatMessage({
            senderName: session.displayName.trim() || 'Group member',
            body: sentMessage.body,
          });
        } catch (error) {
          setChatError(
            error instanceof Error
              ? `Message sent, but group alerts failed: ${error.message}`
              : 'Message sent, but group alerts failed.'
          );
        }
      }
      setChatDraft('');
    } catch (error) {
      setChatError(
        error instanceof Error ? error.message : 'Could not send this message.'
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  const shareGroup = async (group: Group) => {
    setShareError('');
    try {
      await Share.share(
        {
          message: `Join "${group.name}" on Groups Meeting with code: ${group.code}`,
        },
        { dialogTitle: `Share ${group.name}` }
      );
    } catch (error) {
      setShareError(
        error instanceof Error ? error.message : 'Could not share this group.'
      );
    }
  };

  const openProfile = async () => {
    if (!session) {
      setScreen('auth');
      return;
    }

    setScreen('profile');
    setProfileMessage('');
    setIsLoadingProfile(true);
    try {
      const profile = await getUserProfile(session.accessToken);
      setProfileName(profile.displayName);
    } catch (error) {
      setProfileMessage(
        error instanceof Error ? error.message : 'Could not load your profile.'
      );
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const saveProfile = async () => {
    if (!session) {
      setScreen('auth');
      return;
    }

    const name = profileName.trim();
    if (!name || name.length > 80) {
      setProfileMessage('Enter a name between 1 and 80 characters.');
      return;
    }

    setIsSavingProfile(true);
    setProfileMessage('');
    try {
      const profile = await updateUserProfile(session.accessToken, name);
      setProfileName(profile.displayName);
      setSession((currentSession) =>
        currentSession
          ? { ...currentSession, displayName: profile.displayName }
          : currentSession
      );
      setProfileMessage('Profile saved.');
    } catch (error) {
      setProfileMessage(
        error instanceof Error ? error.message : 'Could not save your profile.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const enableChatSounds = async () => {
    setChatSoundMessage('');
    try {
      const granted = await requestChatSoundPermission();
      setChatSoundsEnabled(granted);
      setChatSoundMessage(
        granted
          ? 'Sound alerts for group messages and incoming calls are enabled while the app is open.'
          : 'Allow notifications in your phone settings to enable message and call sounds.'
      );
    } catch (error) {
      setChatSoundMessage(
        error instanceof Error
          ? error.message
          : 'Could not enable chat sound notifications.'
      );
    }
  };

  const enterGroupCall = async (
    group: Group,
    announceToGroup: boolean
  ): Promise<void> => {
    if (!session) {
      setScreen('auth');
      return;
    }
    if (Platform.OS === 'web') {
      setCallError(
        'Group video calls are available in the iOS and Android apps.'
      );
      return;
    }

    setIsStartingGroupCall(true);
    setCallError('');
    try {
      const credentials = await getGroupCallCredentials(
        session.accessToken,
        group.code
      );
      if (announceToGroup) {
        const connection = groupRealtimeConnections.current.get(group.code);
        if (!connection) {
          throw new Error(
            'Group online status is not connected. Reopen the app and try again.'
          );
        }
        await connection.announceCall();
      }
      setIncomingCall(null);
      setActiveCall({ group, credentials });
    } catch (error) {
      setCallError(
        error instanceof Error ? error.message : 'Could not join this call.'
      );
    } finally {
      setIsStartingGroupCall(false);
    }
  };

  const confirmGroupManageAction = async () => {
    if (!session || !groupManageAction) {
      return;
    }

    const { code, action } = groupManageAction;
    setIsManagingGroup(true);
    setGroupManageError('');
    setHomeMessage('');
    try {
      if (action === 'delete') {
        await deleteSharedGroup(session.accessToken, code);
      } else {
        await leaveSharedGroup(session.accessToken, code);
      }

      try {
        await cancelGroupMeetingReminders(code);
      } catch (error) {
        setHomeMessage(
          error instanceof Error
            ? `Group removed, but local reminders could not be cleared: ${error.message}`
            : 'Group removed, but local reminders could not be cleared.'
        );
      }
      setGroups((currentGroups) =>
        currentGroups.filter((group) => group.code !== code)
      );
      setGroupManageAction(null);
    } catch (error) {
      setGroupManageError(
        error instanceof Error
          ? error.message
          : `Could not ${action} this group.`
      );
    } finally {
      setIsManagingGroup(false);
    }
  };

  const openGroupMeetings = async (group: Group) => {
    if (!session) {
      setScreen('auth');
      return;
    }

    setMeetingGroup(group);
    setMeetings([]);
    setMeetingError('');
    setMeetingMessage('');
    setMeetingReminderMessage('');
    setMeetingReminderIds([]);
    setMeetingCancelId(null);
    setMeetingCancelError('');
    setEditingMeetingId(null);
    setMeetingTitle('');
    setMeetingDate('');
    setMeetingTime('');
    setMeetingLocation('');
    setMeetingDetails('');
    setScreen('meetings');
    setIsLoadingMeetings(true);
    try {
      const loadedMeetings = await listGroupMeetings(
        session.accessToken,
        group.code
      );
      setMeetings(loadedMeetings);
      if (Platform.OS !== 'web') {
        try {
          setMeetingReminderIds(
            await syncGroupMeetingReminders(group.code, loadedMeetings)
          );
        } catch (error) {
          setMeetingReminderMessage(
            error instanceof Error
              ? `Could not refresh local reminders: ${error.message}`
              : 'Could not refresh local reminders.'
          );
        }
      }
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Could not load this group’s meetings.'
      );
    } finally {
      setIsLoadingMeetings(false);
    }
  };

  const scheduleMeeting = async () => {
    if (!session || !meetingGroup) {
      return;
    }

    const title = meetingTitle.trim();
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!title) {
      setMeetingError('Enter a meeting title.');
      return;
    }
    if (!datePattern.test(meetingDate) || !timePattern.test(meetingTime)) {
      setMeetingError('Enter the date as YYYY-MM-DD and time as HH:MM.');
      return;
    }

    const localStart = new Date(`${meetingDate}T${meetingTime}:00`);
    const [year, month, day] = meetingDate.split('-').map(Number);
    const [hour, minute] = meetingTime.split(':').map(Number);
    if (
      Number.isNaN(localStart.getTime()) ||
      localStart.getFullYear() !== year ||
      localStart.getMonth() !== month - 1 ||
      localStart.getDate() !== day ||
      localStart.getHours() !== hour ||
      localStart.getMinutes() !== minute
    ) {
      setMeetingError('Enter a valid local date and time.');
      return;
    }
    if (localStart.getTime() <= Date.now()) {
      setMeetingError('Choose a future date and time.');
      return;
    }

    setIsSchedulingMeeting(true);
    setMeetingError('');
    setMeetingMessage('');
    setMeetingReminderMessage('');
    try {
      const hadReminder =
        editingMeetingId !== null &&
        meetingReminderIds.includes(editingMeetingId);
      const meeting = editingMeetingId
        ? await updateGroupMeeting(session.accessToken, {
            id: editingMeetingId,
            title,
            startsAt: localStart.toISOString(),
            location: meetingLocation.trim(),
            details: meetingDetails.trim(),
          })
        : await createGroupMeeting(session.accessToken, {
            groupCode: meetingGroup.code,
            title,
            startsAt: localStart.toISOString(),
            location: meetingLocation.trim(),
            details: meetingDetails.trim(),
          });
      setMeetings((currentMeetings) =>
        (editingMeetingId
          ? currentMeetings.map((currentMeeting) =>
              currentMeeting.id === meeting.id ? meeting : currentMeeting
            )
          : [...currentMeetings, meeting]
        ).sort(
          (first, second) =>
            Date.parse(first.startsAt) - Date.parse(second.startsAt)
        )
      );
      if (hadReminder) {
        try {
            const reminderScheduled = await scheduleMeetingReminder(
              meeting,
              meetingGroup.code
            );
            setMeetingReminderIds((currentIds) =>
              reminderScheduled
                ? currentIds.includes(meeting.id)
                  ? currentIds
                  : [...currentIds, meeting.id]
                : currentIds.filter((id) => id !== meeting.id)
            );
            if (!reminderScheduled) {
              setMeetingReminderMessage(
                'Meeting saved. Its reminder was removed because it starts in less than one hour.'
              );
            }
        } catch (error) {
            setMeetingReminderIds((currentIds) =>
              currentIds.filter((id) => id !== meeting.id)
            );
            setMeetingReminderMessage(
              error instanceof Error
                ? `Meeting saved, but its reminder could not be updated: ${error.message}`
                : 'Meeting saved, but its reminder could not be updated.'
            );
        }
      }
      setEditingMeetingId(null);
      setMeetingTitle('');
      setMeetingDate('');
      setMeetingTime('');
      setMeetingLocation('');
      setMeetingDetails('');
      setMeetingMessage(
        editingMeetingId ? 'Meeting updated.' : 'Meeting scheduled.'
      );
    } catch (error) {
      setMeetingError(
        error instanceof Error
          ? error.message
          : 'Could not schedule this meeting.'
      );
    } finally {
      setIsSchedulingMeeting(false);
    }
  };

  const editMeeting = (meeting: GroupMeeting) => {
    const localStart = new Date(meeting.startsAt);
    const pad = (value: number) => value.toString().padStart(2, '0');
    setEditingMeetingId(meeting.id);
    setMeetingTitle(meeting.title);
    setMeetingDate(
      `${localStart.getFullYear()}-${pad(localStart.getMonth() + 1)}-${pad(localStart.getDate())}`
    );
    setMeetingTime(
      `${pad(localStart.getHours())}:${pad(localStart.getMinutes())}`
    );
    setMeetingLocation(meeting.location ?? '');
    setMeetingDetails(meeting.details ?? '');
    setMeetingError('');
    setMeetingMessage(`Editing "${meeting.title}".`);
  };

  const stopEditingMeeting = () => {
    setEditingMeetingId(null);
    setMeetingTitle('');
    setMeetingDate('');
    setMeetingTime('');
    setMeetingLocation('');
    setMeetingDetails('');
    setMeetingError('');
    setMeetingMessage('');
  };

  const confirmCancelMeeting = async () => {
    if (!session || !meetingCancelId) {
      return;
    }

    setIsCancellingMeeting(true);
    setMeetingCancelError('');
    try {
      await cancelGroupMeeting(session.accessToken, meetingCancelId);
      setMeetings((currentMeetings) =>
        currentMeetings.filter((meeting) => meeting.id !== meetingCancelId)
      );
      if (editingMeetingId === meetingCancelId) {
        stopEditingMeeting();
      }
      setMeetingCancelId(null);
      setMeetingReminderIds((currentIds) =>
        currentIds.filter((id) => id !== meetingCancelId)
      );
      if (meetingGroup) {
        try {
          await cancelMeetingReminder(meetingCancelId, meetingGroup.code);
        } catch (error) {
          setMeetingReminderMessage(
            error instanceof Error
              ? `Meeting cancelled, but its local reminder could not be cleared: ${error.message}`
              : 'Meeting cancelled, but its local reminder could not be cleared.'
          );
        }
      }
    } catch (error) {
      setMeetingCancelError(
        error instanceof Error
          ? error.message
          : 'Could not cancel this meeting.'
      );
    } finally {
      setIsCancellingMeeting(false);
    }
  };

  const toggleMeetingReminder = async (meeting: GroupMeeting) => {
    if (!meetingGroup || managingMeetingReminderId) {
      return;
    }

    const hasReminder = meetingReminderIds.includes(meeting.id);
    setManagingMeetingReminderId(meeting.id);
    setMeetingReminderMessage('');
    try {
      if (hasReminder) {
        await cancelMeetingReminder(meeting.id, meetingGroup.code);
        setMeetingReminderIds((currentIds) =>
          currentIds.filter((id) => id !== meeting.id)
        );
        setMeetingReminderMessage(`Reminder cancelled for "${meeting.title}".`);
      } else {
        const scheduled = await scheduleMeetingReminder(
          meeting,
          meetingGroup.code
        );
        if (scheduled) {
          setMeetingReminderIds((currentIds) =>
            currentIds.includes(meeting.id)
              ? currentIds
              : [...currentIds, meeting.id]
          );
          setMeetingReminderMessage(
            `Reminder set for "${meeting.title}" one hour before it starts.`
          );
        } else {
          setMeetingReminderMessage(
            'A reminder cannot be set because this meeting starts in less than one hour.'
          );
        }
      }
    } catch (error) {
      setMeetingReminderMessage(
        error instanceof Error
          ? error.message
          : 'Could not update this meeting reminder.'
      );
    } finally {
      setManagingMeetingReminderId(null);
    }
  };

  const submitJoinCode = async () => {
    const code = joinCode.trim();

    if (!session) {
      setScreen('auth');
      return;
    }
    if (!code) {
      setJoinMessage('Please enter the group code.');
      return;
    }

    setIsJoining(true);
    setJoinMessage('');
    try {
      const group = await joinSharedGroup(session.accessToken, code);
      setGroups((currentGroups) =>
        currentGroups.some((currentGroup) => currentGroup.code === group.code)
          ? currentGroups
          : [...currentGroups, group]
      );
      setJoinMessage(`You joined "${group.name}".`);
      setJoinCode('');
    } catch (error) {
      setJoinMessage(
        error instanceof Error ? error.message : 'Could not join this group.'
      );
    } finally {
      setIsJoining(false);
    }
  };

  const createGroup = async () => {
    const name = groupName.trim();

    if (!session) {
      setScreen('auth');
      return;
    }
    if (!name) {
      setCreateMessage('Please enter a group name.');
      return;
    }

    setIsCreating(true);
    setCreateMessage('');
    try {
      const group = await createSharedGroup(
        session.accessToken,
        name,
        groupCategory
      );
      setGroups((currentGroups) => [...currentGroups, group]);
      setGroupName('');
      setGroupCategory('church');
      setCreateMessage(`Group created. Share this code: ${group.code}`);
    } catch (error) {
      setCreateMessage(
        error instanceof Error ? error.message : 'Could not create the group.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  if (isRestoringSession) {
    return (
      <View style={styles.loadingScreen}>
        <Image
          source={require('./assets/icon.png')}
          style={styles.loadingLogo}
          accessibilityLabel="Groups Meeting logo"
        />
        <Text style={styles.loadingTitle}>Groups Meeting</Text>
        <ActivityIndicator
          size="large"
          color="#93C5FD"
          style={styles.loadingIndicator}
        />
        <Text style={styles.loadingMessage}>Loading your account and groups...</Text>
      </View>
    );
  }

  if (!hasContinuedFromWelcome) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.welcomeContent}
      >
        <View style={styles.welcomeHeader}>
          <Image
            source={require('./assets/profile-photo.jpg')}
            style={styles.profilePhoto}
            accessibilityLabel="Your profile photo"
          />
          <Text style={styles.title}>Welcome to Groups Meeting</Text>
        </View>
        <Text style={styles.subtitle}>
          Bring your church or university community together to connect, share,
          and grow.
        </Text>

        <Text style={styles.sectionTitle}>What you can do</Text>
        <Text style={styles.welcomeItem}>
          • Create a church or university group, or join one with its group code.
        </Text>
        <Text style={styles.welcomeItem}>
          • Chat with the members of your groups.
        </Text>
        <Text style={styles.welcomeItem}>
          • Plan group meetings, share the details, and set a reminder.
        </Text>
        <Text style={styles.welcomeItem}>
          • See who is online and join group audio or video calls.
        </Text>
        <Text style={styles.welcomeItem}>
          • Create AI-generated videos from a photo when video generation is configured.
        </Text>

        <Text style={styles.sectionTitle}>Getting started</Text>
        <Text style={styles.welcomeItem}>
          1. Sign in or create your account.
        </Text>
        <Text style={styles.welcomeItem}>
          2. Create a group and share its code, or enter a code to join a group.
        </Text>
        <Text style={styles.welcomeItem}>
          3. Open a group’s chat or meetings to start connecting.
        </Text>

        <Pressable
          style={[styles.button, styles.welcomeButton]}
          onPress={() => setHasContinuedFromWelcome(true)}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>
            {session ? 'Continue to your groups' : 'Continue to sign in'}
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (!session) {
    return (
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>
          {authMode === 'sign-in' ? 'Sign In' : 'Create Account'}
        </Text>
        <Text style={styles.subtitle}>
          Sign in to save your groups across app launches.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.passwordInputContainer}>
          <TextInput
            style={[styles.input, styles.passwordInput]}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!isPasswordVisible}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            style={styles.passwordVisibilityButton}
            onPress={() => setIsPasswordVisible((visible) => !visible)}
            accessibilityRole="button"
            accessibilityLabel={
              isPasswordVisible ? 'Hide password' : 'Show password'
            }
            accessibilityState={{ selected: isPasswordVisible }}
            hitSlop={10}
          >
            <View style={styles.eyeIcon}>
              <View style={styles.eyePupil} />
              {!isPasswordVisible ? <View style={styles.eyeSlash} /> : null}
            </View>
          </Pressable>
        </View>

        <Pressable
          style={styles.button}
          onPress={submitAuth}
          disabled={isAuthenticating}
        >
          <Text style={styles.buttonText}>
            {isAuthenticating
              ? 'Please wait...'
              : authMode === 'sign-in'
                ? 'Sign In'
                : 'Create Account'}
          </Text>
        </Pressable>

        {authMessage ? (
          <Text style={styles.subtitle}>{authMessage}</Text>
        ) : null}

        <Pressable
          style={styles.backButton}
          onPress={() => {
            setAuthMode((currentMode) =>
              currentMode === 'sign-in' ? 'sign-up' : 'sign-in'
            );
            setIsPasswordVisible(false);
            setAuthMessage('');
          }}
          disabled={isAuthenticating}
        >
          <Text style={styles.buttonText}>
            {authMode === 'sign-in'
              ? 'Need an account? Sign up'
              : 'Already have an account? Sign in'}
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (activeCall) {
    return (
      <GroupCall
        groupName={activeCall.group.name}
        credentials={activeCall.credentials}
        accessToken={session.accessToken}
        groupCode={activeCall.group.code}
        onLeave={() => setActiveCall(null)}
      />
    );
  }

  if (screen === 'ai-video') {
    return (
      <AIVideoCreator
        accessToken={session.accessToken}
        onClose={() => setScreen('home')}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Your Profile</Text>
        <Text style={styles.subtitle}>Account email</Text>
        <Text style={styles.profileEmail}>{session.email}</Text>
        <TextInput
          style={styles.input}
          placeholder="Your name"
          value={profileName}
          onChangeText={setProfileName}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={80}
          editable={!isLoadingProfile && !isSavingProfile}
        />
        <Pressable
          style={styles.button}
          onPress={saveProfile}
          disabled={isLoadingProfile || isSavingProfile}
        >
          <Text style={styles.buttonText}>
            {isLoadingProfile
              ? 'Loading...'
              : isSavingProfile
                ? 'Saving...'
                : 'Save Profile'}
          </Text>
        </Pressable>
        {profileMessage ? (
          <Text style={styles.subtitle}>{profileMessage}</Text>
        ) : null}
        <Pressable
          style={styles.backButton}
          onPress={() => setScreen('home')}
          disabled={isSavingProfile}
        >
          <Text style={styles.buttonText}>Back to groups</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (screen === 'create') {
    return (
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Create Group</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter group name"
          value={groupName}
          onChangeText={setGroupName}
          maxLength={80}
        />
        <Text style={styles.subtitle}>Choose a group category:</Text>
        <View style={styles.categoryChoices}>
          <Pressable
            style={[
              styles.categoryChoice,
              groupCategory === 'church' && styles.categoryChoiceSelected,
            ]}
            onPress={() => setGroupCategory('church')}
            accessibilityRole="button"
            accessibilityState={{ selected: groupCategory === 'church' }}
          >
            <Text style={styles.buttonText}>Church</Text>
          </Pressable>
          <Pressable
            style={[
              styles.categoryChoice,
              groupCategory === 'university' && styles.categoryChoiceSelected,
            ]}
            onPress={() => setGroupCategory('university')}
            accessibilityRole="button"
            accessibilityState={{ selected: groupCategory === 'university' }}
          >
            <Text style={styles.buttonText}>University</Text>
          </Pressable>
        </View>
        <Pressable
          style={styles.button}
          onPress={createGroup}
          disabled={isCreating}
        >
          <Text style={styles.buttonText}>
            {isCreating ? 'Creating...' : 'Create Group'}
          </Text>
        </Pressable>

        {createMessage ? (
          <Text style={styles.subtitle}>{createMessage}</Text>
        ) : null}

        <Pressable
          style={styles.backButton}
          onPress={() => {
            setGroupName('');
            setCreateMessage('');
            setScreen('home');
          }}
        >
          <Text style={styles.buttonText}>Back</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (screen === 'chat') {
    return (
      <ScrollView
        ref={chatScrollRef}
        style={styles.container}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          chatScrollRef.current?.scrollToEnd({ animated: true })
        }
      >
        <Text style={styles.title}>
          {chatGroup ? `${chatGroup.name} Chat` : 'Group Chat'}
        </Text>
        <Text style={styles.subtitle}>
          Messages refresh while this screen is open.
        </Text>
        <Pressable
          style={styles.backButton}
          onPress={() => {
            setChatGroup(null);
            setChatMessages([]);
            setChatDraft('');
            setChatError('');
            setScreen('home');
          }}
        >
          <Text style={styles.buttonText}>Back to groups</Text>
        </Pressable>

        {isLoadingChat ? (
          <Text style={styles.subtitle}>Loading messages...</Text>
        ) : chatMessages.length === 0 ? (
          <Text style={styles.subtitle}>No messages yet. Start the chat.</Text>
        ) : (
          chatMessages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.chatMessage,
                message.isMine
                  ? styles.chatMessageMine
                  : styles.chatMessageOther,
              ]}
            >
              <Text style={styles.chatMessageMeta}>
                {message.isMine ? 'You' : message.senderName} ·{' '}
                {new Date(message.createdAt).toLocaleString()}
              </Text>
              <Text style={styles.chatMessageBody}>{message.body}</Text>
            </View>
          ))
        )}

        {chatError ? <Text style={styles.subtitle}>{chatError}</Text> : null}

        <TextInput
          style={styles.chatInput}
          placeholder="Write a message..."
          placeholderTextColor="#AAB5C5"
          value={chatDraft}
          onChangeText={setChatDraft}
          multiline
          maxLength={1000}
          editable={!isSendingChat}
        />
        <Pressable
          style={[
            styles.button,
            (!chatDraft.trim() || isSendingChat) && styles.buttonDisabled,
          ]}
          onPress={sendChatDraft}
          disabled={!chatDraft.trim() || isSendingChat}
          accessibilityRole="button"
          accessibilityLabel="Send group message"
        >
          <Text style={styles.buttonText}>
            {isSendingChat ? 'Sending...' : 'Send message'}
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (screen === 'meetings') {
    return (
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>
          {editingMeetingId
            ? 'Edit Meeting'
            : meetingGroup
              ? `${meetingGroup.name} Meetings`
              : 'Group Meetings'}
        </Text>
        <Text style={styles.subtitle}>
          Enter the date and time in your local timezone.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Meeting title"
          value={meetingTitle}
          onChangeText={setMeetingTitle}
          maxLength={80}
        />
        <TextInput
          style={styles.input}
          placeholder="Date (YYYY-MM-DD)"
          value={meetingDate}
          onChangeText={setMeetingDate}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <TextInput
          style={styles.input}
          placeholder="Time (24-hour HH:MM)"
          value={meetingTime}
          onChangeText={setMeetingTime}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
        />
        <TextInput
          style={styles.input}
          placeholder="Location (optional)"
          value={meetingLocation}
          onChangeText={setMeetingLocation}
          maxLength={120}
        />
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Notes (optional)"
          value={meetingDetails}
          onChangeText={setMeetingDetails}
          multiline
          maxLength={500}
        />

        <Pressable
          style={styles.button}
          onPress={scheduleMeeting}
          disabled={isSchedulingMeeting || !meetingGroup}
        >
          <Text style={styles.buttonText}>
            {isSchedulingMeeting
              ? editingMeetingId
                ? 'Saving...'
                : 'Scheduling...'
              : editingMeetingId
                ? 'Save Changes'
                : 'Schedule Meeting'}
          </Text>
        </Pressable>

        {editingMeetingId && (
          <Pressable
            style={styles.backButton}
            onPress={stopEditingMeeting}
            disabled={isSchedulingMeeting}
          >
            <Text style={styles.buttonText}>Stop Editing</Text>
          </Pressable>
        )}

        {meetingMessage ? (
          <Text style={styles.subtitle}>{meetingMessage}</Text>
        ) : null}
        {meetingReminderMessage ? (
          <Text style={styles.subtitle}>{meetingReminderMessage}</Text>
        ) : null}
        {meetingError ? (
          <Text style={styles.subtitle}>{meetingError}</Text>
        ) : null}

        <Text style={styles.sectionTitle}>Upcoming meetings</Text>
        {isLoadingMeetings ? (
          <Text style={styles.subtitle}>Loading meetings...</Text>
        ) : meetings.length === 0 ? (
          <Text style={styles.subtitle}>No upcoming meetings yet.</Text>
        ) : (
          meetings.map((meeting) => (
            <View key={meeting.id} style={styles.meetingCard}>
              <Text style={styles.cardTitle}>{meeting.title}</Text>
              <Text style={styles.description}>
                {new Date(meeting.startsAt).toLocaleString()}
              </Text>
              {meeting.location ? (
                <Text style={styles.description}>
                  Location: {meeting.location}
                </Text>
              ) : null}
              {meeting.details ? (
                <Text style={styles.description}>{meeting.details}</Text>
              ) : null}
              {meeting.canCancel && (
                <>
                  {meetingCancelId === meeting.id ? (
                    <View style={styles.confirmBox}>
                      <Text style={styles.subtitle}>
                        Cancel this scheduled meeting?
                      </Text>
                      <View style={styles.groupActions}>
                        <Pressable
                          style={styles.manageButton}
                          onPress={() => {
                            setMeetingCancelId(null);
                            setMeetingCancelError('');
                          }}
                          disabled={isCancellingMeeting}
                        >
                          <Text style={styles.buttonText}>Keep meeting</Text>
                        </Pressable>
                        <Pressable
                          style={styles.dangerButton}
                          onPress={confirmCancelMeeting}
                          disabled={isCancellingMeeting}
                        >
                          <Text style={styles.buttonText}>
                            {isCancellingMeeting
                              ? 'Cancelling...'
                              : 'Confirm cancel'}
                          </Text>
                        </Pressable>
                      </View>
                      {meetingCancelError ? (
                        <Text style={styles.subtitle}>
                          {meetingCancelError}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <View style={styles.groupActions}>
                      <Pressable
                        style={styles.manageButton}
                        onPress={() => editMeeting(meeting)}
                        disabled={isCancellingMeeting || isSchedulingMeeting}
                      >
                        <Text style={styles.buttonText}>Edit</Text>
                      </Pressable>
                      <Pressable
                        style={styles.dangerButton}
                        onPress={() => {
                          setMeetingCancelId(meeting.id);
                          setMeetingCancelError('');
                        }}
                        disabled={isCancellingMeeting || isSchedulingMeeting}
                      >
                        <Text style={styles.buttonText}>Cancel meeting</Text>
                      </Pressable>
                    </View>
                  )}
                </>
              )}
              {Platform.OS === 'web' ? (
                <Text style={styles.description}>
                  Set reminders for this meeting in the mobile app.
                </Text>
              ) : (
                <Pressable
                  style={styles.manageButton}
                  onPress={() => toggleMeetingReminder(meeting)}
                  disabled={
                    managingMeetingReminderId !== null ||
                    isCancellingMeeting
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    meetingReminderIds.includes(meeting.id)
                      ? `Cancel reminder for ${meeting.title}`
                      : `Set a one-hour reminder for ${meeting.title}`
                  }
                >
                  <Text style={styles.buttonText}>
                    {managingMeetingReminderId === meeting.id
                      ? 'Saving reminder...'
                      : meetingReminderIds.includes(meeting.id)
                        ? 'Cancel 1-hour reminder'
                        : 'Remind me 1 hour before'}
                  </Text>
                </Pressable>
              )}
            </View>
          ))
        )}

        <Pressable
          style={styles.backButton}
          onPress={() => {
            setMeetingGroup(null);
            setMeetings([]);
            setMeetingError('');
            setMeetingMessage('');
            setMeetingReminderMessage('');
            setMeetingReminderIds([]);
            setMeetingCancelId(null);
            setMeetingCancelError('');
            stopEditingMeeting();
            setScreen('home');
          }}
        >
          <Text style={styles.buttonText}>Back to groups</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (screen === 'join') {
    return (
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Join Group</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter group code"
          value={joinCode}
          onChangeText={setJoinCode}
          autoCapitalize="characters"
          autoCorrect={false}
        />

        <Pressable
          style={styles.button}
          onPress={submitJoinCode}
          disabled={isJoining}
        >
          <Text style={styles.buttonText}>
            {isJoining ? 'Joining...' : 'Continue'}
          </Text>
        </Pressable>

        {joinMessage ? (
          <Text style={styles.subtitle}>{joinMessage}</Text>
        ) : null}

        <Pressable
          style={styles.backButton}
          onPress={() => {
            setJoinCode('');
            setScreen('home');
          }}
        >
          <Text style={styles.buttonText}>Back</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Groups Meeting</Text>
      <Text style={styles.subtitle}>Signed in as {session.email}</Text>
      {authMessage ? (
        <Text style={styles.subtitle}>{authMessage}</Text>
      ) : null}
      {homeMessage ? <Text style={styles.subtitle}>{homeMessage}</Text> : null}
      <Text style={styles.subtitle}>Connect, Share and Grow Together</Text>

      <Text style={styles.heading}>Welcome!</Text>

      <Pressable
        style={[
          styles.church,
          selectedCategory === 'church' && styles.categoryCardSelected,
        ]}
        onPress={() => setSelectedCategory('church')}
        accessibilityRole="button"
        accessibilityState={{ selected: selectedCategory === 'church' }}
      >
        <Text style={styles.cardTitle}>Church Groups</Text>
        <Text style={styles.description}>
          Connect with your church community.
        </Text>
      </Pressable>

      <Pressable
        style={[
          styles.university,
          selectedCategory === 'university' && styles.categoryCardSelected,
        ]}
        onPress={() => setSelectedCategory('university')}
        accessibilityRole="button"
        accessibilityState={{ selected: selectedCategory === 'university' }}
      >
        <Text style={styles.cardTitle}>University Groups</Text>
        <Text style={styles.description}>
          Connect with students and classmates.
        </Text>
      </Pressable>

      <Pressable
        style={styles.button}
        onPress={() => {
          setCreateMessage('');
          setScreen('create');
        }}
      >
        <Text style={styles.buttonText}>Create a Group +</Text>
      </Pressable>

      <Pressable style={styles.button} onPress={() => setScreen('join')}>
        <Text style={styles.buttonText}>Join a Group</Text>
      </Pressable>

      <Pressable
        style={styles.button}
        onPress={() => setScreen('ai-video')}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>Create an AI Video</Text>
      </Pressable>

      <Pressable style={styles.backButton} onPress={openProfile}>
        <Text style={styles.buttonText}>Your Profile</Text>
      </Pressable>

      {Platform.OS !== 'web' && (
        <Pressable style={styles.backButton} onPress={enableChatSounds}>
          <Text style={styles.buttonText}>
            {chatSoundsEnabled
              ? 'Notification sounds are on'
              : 'Enable notification sounds'}
          </Text>
        </Pressable>
      )}
      {chatSoundMessage ? (
        <Text style={styles.subtitle}>{chatSoundMessage}</Text>
      ) : null}
      {callError ? <Text style={styles.subtitle}>{callError}</Text> : null}

      {selectedCategory !== 'all' && (
        <Pressable
          style={styles.backButton}
          onPress={() => setSelectedCategory('all')}
        >
          <Text style={styles.buttonText}>Show all groups</Text>
        </Pressable>
      )}

      {groups.length > 0 && (
        <View style={styles.groupsList}>
          <Text style={styles.subtitle}>
            {selectedCategory === 'all'
              ? 'Your groups:'
              : `${selectedCategory === 'church' ? 'Church' : 'University'} groups:`}
          </Text>
          {groups
            .filter(
              (group) =>
                selectedCategory === 'all' ||
                group.category === selectedCategory
            )
            .map((group) => (
              <View key={group.code} style={styles.groupCard}>
                <Text style={styles.buttonText}>
                  {group.name} — Code: {group.code}
                </Text>
                <View style={styles.groupActions}>
                  <Pressable
                    style={styles.manageButton}
                    onPress={() => openGroupMeetings(group)}
                    disabled={isLoadingMeetings}
                    accessibilityRole="button"
                    accessibilityLabel={`View meetings for ${group.name}`}
                  >
                    <Text style={styles.buttonText}>Meetings</Text>
                  </Pressable>
                  <Pressable
                    style={styles.manageButton}
                    onPress={() => openGroupChat(group)}
                    disabled={isLoadingChat}
                    accessibilityRole="button"
                    accessibilityLabel={`Open chat for ${group.name}`}
                  >
                    <Text style={styles.buttonText}>Chat</Text>
                  </Pressable>
                  <Pressable
                    style={styles.shareButton}
                    onPress={() => shareGroup(group)}
                    accessibilityRole="button"
                    accessibilityLabel={`Share ${group.name} group code`}
                  >
                    <Text style={styles.buttonText}>Share</Text>
                  </Pressable>
                  <Pressable
                    style={styles.manageButton}
                    disabled={isManagingGroup}
                    onPress={() => {
                      setGroupManageError('');
                      setGroupManageAction({
                        code: group.code,
                        action: group.role === 'owner' ? 'delete' : 'leave',
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${group.role === 'owner' ? 'Delete' : 'Leave'} ${group.name} group`}
                  >
                    <Text style={styles.buttonText}>
                      {group.role === 'owner' ? 'Delete' : 'Leave'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.description}>
                  {onlineMembersByGroup[group.code]?.length
                    ? `Online now: ${onlineMembersByGroup[group.code]
                        .map((member) => member.displayName)
                        .join(', ')}`
                    : groupRealtimeErrors[group.code]
                      ? 'Online status is unavailable.'
                      : 'No other members are online.'}
                </Text>
                {groupRealtimeErrors[group.code] ? (
                  <Text style={styles.subtitle}>
                    {groupRealtimeErrors[group.code]}
                  </Text>
                ) : null}
                <Pressable
                  style={[
                    styles.manageButton,
                    styles.groupCallButton,
                    (Platform.OS === 'web' ||
                      isStartingGroupCall ||
                      !onlineMembersByGroup[group.code]?.length) &&
                      styles.buttonDisabled,
                  ]}
                  onPress={() => void enterGroupCall(group, true)}
                  disabled={
                    Platform.OS === 'web' ||
                    isStartingGroupCall ||
                    !onlineMembersByGroup[group.code]?.length
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Start a group call with online members of ${group.name}`}
                >
                  <Text style={styles.buttonText}>
                    {isStartingGroupCall
                      ? 'Starting call...'
                      : `Start group call (${onlineMembersByGroup[group.code]?.length ?? 0} online)`}
                  </Text>
                </Pressable>
                {incomingCall?.groupCode === group.code ? (
                  <View style={styles.confirmBox}>
                    <Text style={styles.subtitle}>
                      {incomingCall.callerName} started a group call.
                    </Text>
                    <View style={styles.groupActions}>
                      <Pressable
                        style={styles.manageButton}
                        onPress={() => setIncomingCall(null)}
                      >
                        <Text style={styles.buttonText}>Dismiss</Text>
                      </Pressable>
                      <Pressable
                        style={styles.button}
                        onPress={() => void enterGroupCall(group, false)}
                        disabled={isStartingGroupCall}
                      >
                        <Text style={styles.buttonText}>
                          {isStartingGroupCall ? 'Joining...' : 'Join call'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
                {groupManageAction?.code === group.code && (
                  <View style={styles.confirmBox}>
                    <Text style={styles.subtitle}>
                      {groupManageAction.action === 'delete'
                        ? `Delete "${group.name}" for everyone?`
                        : `Leave "${group.name}"?`}
                    </Text>
                    <View style={styles.groupActions}>
                      <Pressable
                        style={styles.manageButton}
                        onPress={() => {
                          setGroupManageAction(null);
                          setGroupManageError('');
                        }}
                        disabled={isManagingGroup}
                      >
                        <Text style={styles.buttonText}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        style={styles.dangerButton}
                        onPress={confirmGroupManageAction}
                        disabled={isManagingGroup}
                      >
                        <Text style={styles.buttonText}>
                          {isManagingGroup
                            ? 'Please wait...'
                            : groupManageAction.action === 'delete'
                              ? 'Confirm delete'
                              : 'Confirm leave'}
                        </Text>
                      </Pressable>
                    </View>
                    {groupManageError ? (
                      <Text style={styles.subtitle}>{groupManageError}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            ))}
          {groups.every(
            (group) =>
              selectedCategory !== 'all' &&
              group.category !== selectedCategory
          ) && (
            <Text style={styles.subtitle}>
              No {selectedCategory} groups yet. Create one or join with a code.
            </Text>
          )}
          {shareError ? <Text style={styles.subtitle}>{shareError}</Text> : null}
        </View>
      )}

      <Pressable style={styles.backButton} onPress={signOut}>
        <Text style={styles.buttonText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: '#101827',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  loadingLogo: {
    width: 104,
    height: 104,
    borderRadius: 24,
  },
  loadingTitle: {
    color: 'white',
    fontSize: 26,
    fontWeight: 'bold',
    marginTop: 20,
  },
  loadingIndicator: {
    marginTop: 28,
  },
  loadingMessage: {
    color: '#AAB5C5',
    fontSize: 15,
    marginTop: 14,
    textAlign: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#101827',
    padding: 20,
    paddingTop: 60,
  },
  welcomeContent: {
    flexGrow: 1,
    paddingBottom: 36,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profilePhoto: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: '#93C5FD',
  },
  welcomeItem: {
    color: '#E2E8F0',
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
  },
  welcomeButton: {
    marginTop: 28,
  },
  title: {
    color: 'white',
    fontSize: 30,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#AAB5C5',
    fontSize: 15,
    marginTop: 8,
  },
  profileEmail: {
    color: 'white',
    fontSize: 17,
    marginTop: 6,
  },
  heading: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 40,
    marginBottom: 20,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 21,
    fontWeight: 'bold',
    marginTop: 26,
    marginBottom: 8,
  },
  church: {
    backgroundColor: '#164E63',
    padding: 25,
    borderRadius: 15,
    marginBottom: 18,
  },
  university: {
    backgroundColor: '#3730A3',
    padding: 25,
    borderRadius: 15,
    marginBottom: 25,
  },
  categoryCardSelected: {
    borderWidth: 2,
    borderColor: '#93C5FD',
  },
  categoryChoices: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 15,
  },
  categoryChoice: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  categoryChoiceSelected: {
    backgroundColor: '#2563EB',
  },
  cardTitle: {
    color: 'white',
    fontSize: 22,
    fontWeight: 'bold',
  },
  description: {
    color: '#E2E8F0',
    marginTop: 10,
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
  },
  backButton: {
    backgroundColor: '#334155',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  groupsList: {
    marginTop: 20,
  },
  meetingCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    marginTop: 12,
  },
  chatContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  chatMessage: {
    maxWidth: '88%',
    padding: 12,
    borderRadius: 14,
    marginTop: 12,
  },
  chatMessageMine: {
    alignSelf: 'flex-end',
    backgroundColor: '#1D4ED8',
  },
  chatMessageOther: {
    alignSelf: 'flex-start',
    backgroundColor: '#334155',
  },
  chatMessageMeta: {
    color: '#CBD5E1',
    fontSize: 12,
    marginBottom: 6,
  },
  chatMessageBody: {
    color: 'white',
    fontSize: 16,
  },
  chatInput: {
    minHeight: 55,
    maxHeight: 120,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    color: 'white',
    padding: 14,
    marginTop: 20,
    marginBottom: 12,
    textAlignVertical: 'top',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  textArea: {
    height: 100,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  groupCard: {
    marginTop: 14,
    padding: 14,
    backgroundColor: '#1E293B',
    borderRadius: 12,
  },
  groupActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 12,
  },
  groupCallButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
  },
  shareButton: {
    backgroundColor: '#334155',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  manageButton: {
    backgroundColor: '#475569',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  dangerButton: {
    backgroundColor: '#B91C1C',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  confirmBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#475569',
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
  },
  input: {
    height: 55,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    color: 'white',
    paddingHorizontal: 15,
    marginTop: 30,
    marginBottom: 15,
  },
  passwordInputContainer: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 58,
  },
  passwordVisibilityButton: {
    position: 'absolute',
    right: 16,
    top: 30,
    height: 55,
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeIcon: {
    width: 22,
    height: 14,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePupil: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  eyeSlash: {
    position: 'absolute',
    width: 25,
    height: 2,
    backgroundColor: '#CBD5E1',
    transform: [{ rotate: '-35deg' }],
  },
});
