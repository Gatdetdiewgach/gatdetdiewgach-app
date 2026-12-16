import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AudioSession,
  isTrackReference,
  LiveKitRoom,
  registerGlobals,
  useTracks,
  useParticipants,
  useRoomContext,
  VideoTrack,
} from '@livekit/react-native';
import { Track } from 'livekit-client';
import type { GroupCallCredentials } from '../services/livekit';
import { muteEveryoneInGroupCall } from '../services/livekit';

registerGlobals();

type Props = {
  groupName: string;
  credentials: GroupCallCredentials;
  accessToken: string;
  groupCode: string;
  onLeave: () => void;
};

function CallControls({
  onLeave,
  credentials,
  accessToken,
  groupCode,
}: Pick<Props, 'onLeave' | 'credentials' | 'accessToken' | 'groupCode'>) {
  const room = useRoomContext();
  const participants = useParticipants();
  const videoTracks = useTracks([Track.Source.Camera]);
  const publishedVideoTracks = videoTracks.filter(isTrackReference);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(false);
  const [error, setError] = useState('');
  const [isChangingMute, setIsChangingMute] = useState(false);
  const [isChangingVideo, setIsChangingVideo] = useState(false);
  const [isMutingEveryone, setIsMutingEveryone] = useState(false);

  const toggleMute = async () => {
    if (isChangingMute) {
      return;
    }

    setIsChangingMute(true);
    setError('');
    try {
      await room.localParticipant.setMicrophoneEnabled(isMuted);
      setIsMuted((current) => !current);
    } catch (muteError) {
      setError(
        muteError instanceof Error
          ? muteError.message
          : 'Could not change microphone state.'
      );
    } finally {
      setIsChangingMute(false);
    }
  };

  const toggleVideo = async () => {
    if (isChangingVideo) {
      return;
    }

    setIsChangingVideo(true);
    setError('');
    try {
      await room.localParticipant.setCameraEnabled(!isVideoEnabled);
      setIsVideoEnabled((current) => !current);
    } catch (videoError) {
      setError(
        videoError instanceof Error
          ? videoError.message
          : 'Could not change camera state.'
      );
    } finally {
      setIsChangingVideo(false);
    }
  };

  const muteEveryone = async () => {
    if (isMutingEveryone || !credentials.isHost) {
      return;
    }

    setIsMutingEveryone(true);
    setError('');
    try {
      await muteEveryoneInGroupCall(accessToken, groupCode);
    } catch (muteError) {
      setError(
        muteError instanceof Error
          ? muteError.message
          : 'Could not mute everyone.'
      );
    } finally {
      setIsMutingEveryone(false);
    }
  };

  return (
    <ScrollView
      style={styles.controls}
      contentContainerStyle={styles.controlsContent}
    >
      <Text style={styles.subtitle}>
        {participants.length} {participants.length === 1 ? 'person' : 'people'}{' '}
        in the call
      </Text>
      <View style={styles.videoGrid}>
        {publishedVideoTracks.map((trackRef) => (
          <View
            key={`${trackRef.participant.identity}-${trackRef.source}`}
            style={styles.videoTile}
          >
            <VideoTrack
              trackRef={trackRef}
              style={styles.video}
              mirror={trackRef.participant.isLocal}
            />
            <Text style={styles.videoLabel}>
              {trackRef.participant.isLocal
                ? 'You'
                : trackRef.participant.name || trackRef.participant.identity}
            </Text>
          </View>
        ))}
        {publishedVideoTracks.length === 0 ? (
          <Text style={styles.videoEmpty}>
            Turn on your camera to share video.
          </Text>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={styles.button}
        onPress={toggleMute}
        disabled={isChangingMute}
      >
        <Text style={styles.buttonText}>
          {isChangingMute
            ? 'Please wait...'
            : isMuted
              ? 'Turn microphone on'
              : 'Mute microphone'}
        </Text>
      </Pressable>
      <Pressable
        style={styles.button}
        onPress={toggleVideo}
        disabled={isChangingVideo}
      >
        <Text style={styles.buttonText}>
          {isChangingVideo
            ? 'Please wait...'
            : isVideoEnabled
              ? 'Turn camera off'
              : 'Turn camera on'}
        </Text>
      </Pressable>
      {credentials.isHost ? (
        <Pressable
          style={styles.muteEveryoneButton}
          onPress={muteEveryone}
          disabled={isMutingEveryone}
        >
          <Text style={styles.buttonText}>
            {isMutingEveryone ? 'Muting everyone...' : 'Mute everyone'}
          </Text>
        </Pressable>
      ) : null}
      <Pressable style={styles.leaveButton} onPress={onLeave}>
        <Text style={styles.buttonText}>Leave group call</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function GroupCall({
  groupName,
  credentials,
  accessToken,
  groupCode,
  onLeave,
}: Props) {
  const [audioReady, setAudioReady] = useState(false);
  const [error, setError] = useState('');
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let isActive = true;
    void AudioSession.startAudioSession()
      .then(() => {
        if (isActive) {
          setAudioReady(true);
        }
      })
      .catch((audioError: unknown) => {
        if (isActive) {
          setError(
            audioError instanceof Error
              ? audioError.message
              : 'Could not start the audio session.'
          );
        }
      });

    return () => {
      isActive = false;
      void AudioSession.stopAudioSession().catch((audioError: unknown) => {
        console.error('Could not stop the LiveKit audio session.', audioError);
      });
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{groupName} group call</Text>
      <Text style={styles.subtitle}>
        {error || (isConnected ? 'Connected' : 'Connecting to the group...')}
      </Text>
      {audioReady ? (
        <LiveKitRoom
          serverUrl={credentials.serverUrl}
          token={credentials.token}
          connect
          audio
          video={false}
          onConnected={() => {
            setIsConnected(true);
            setError('');
          }}
          onDisconnected={() => setIsConnected(false)}
          onError={(connectionError) => setError(connectionError.message)}
        >
          <CallControls
            onLeave={onLeave}
            credentials={credentials}
            accessToken={accessToken}
            groupCode={groupCode}
          />
        </LiveKitRoom>
      ) : error ? (
        <Pressable style={styles.leaveButton} onPress={onLeave}>
          <Text style={styles.buttonText}>Back to groups</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#101827',
    padding: 20,
    paddingTop: 60,
  },
  title: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#AAB5C5',
    fontSize: 16,
    marginTop: 12,
  },
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  videoEmpty: {
    color: '#AAB5C5',
    fontSize: 15,
    paddingVertical: 18,
  },
  videoTile: {
    width: '48%',
    height: 190,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    overflow: 'hidden',
  },
  video: {
    flex: 1,
  },
  videoLabel: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    color: 'white',
    backgroundColor: '#0009',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  controls: {
    flex: 1,
  },
  controlsContent: {
    gap: 16,
    paddingVertical: 16,
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  leaveButton: {
    backgroundColor: '#B91C1C',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  muteEveryoneButton: {
    backgroundColor: '#DC2626',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
  },
  error: {
    color: '#FCA5A5',
    fontSize: 15,
    marginTop: 12,
  },
});
