import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { createAIVideo, getAIVideoStatus } from '../services/aiVideo';
import type { AIVideoJob } from '../services/aiVideo';

type Props = {
  accessToken: string;
  onClose: () => void;
};

const maximumImageDataUriLength = 4_500_000;

function GeneratedVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.loop = true;
  });

  return (
    <View style={styles.videoFrame}>
      <VideoView
        style={styles.videoPlayer}
        player={player}
        nativeControls
        fullscreenOptions={{ enable: false }}
        contentFit="contain"
      />
      <View pointerEvents="none" style={styles.aiLabel}>
        <Text style={styles.aiLabelText}>AI-GENERATED</Text>
      </View>
    </View>
  );
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export default function AIVideoCreator({ accessToken, onClose }: Props) {
  const [selectedImage, setSelectedImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [prompt, setPrompt] = useState('');
  const [hasPermission, setHasPermission] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isPickingImage, setIsPickingImage] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const isMounted = useRef(true);

  useEffect(
    () => () => {
      isMounted.current = false;
    },
    []
  );

  const pickImage = async () => {
    setErrorMessage('');
    setIsPickingImage(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled) {
        const image = result.assets[0];
        const dataUriLength = (image.base64?.length ?? 0) + 64;
        if (!image.base64 || dataUriLength > maximumImageDataUriLength) {
          setSelectedImage(null);
          setErrorMessage(
            'Choose a smaller image. The selected photo is too large for video generation.'
          );
          return;
        }
        setHasPermission(false);
        setSelectedImage(image);
        setJobId(null);
        setVideoUrl('');
        setStatusMessage('');
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not open your photos.'
      );
    } finally {
      setIsPickingImage(false);
    }
  };

  const updateJobStatus = async (id: string): Promise<boolean> => {
    const job: AIVideoJob = await getAIVideoStatus(accessToken, id);
    if (!isMounted.current) {
      return true;
    }
    if (job.status === 'succeeded' && job.videoUrl) {
      setVideoUrl(job.videoUrl);
      setStatusMessage('Your AI-generated video is ready.');
      return true;
    }
    if (job.status === 'failed') {
      throw new Error(job.error || 'The video could not be generated.');
    }
    setStatusMessage(
      job.status === 'submitting'
        ? 'Submitting your request to Runway...'
        : 'Generating your video. This may take a few minutes...'
    );
    return false;
  };

  const waitForJob = async (id: string) => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      await delay(5_000);
      if (!isMounted.current) {
        return;
      }
      if (await updateJobStatus(id)) {
        return;
      }
    }
    setStatusMessage(
      'The video is still processing. Use Check status to continue waiting.'
    );
  };

  const generate = async () => {
    if (!selectedImage?.base64) {
      setErrorMessage('Choose a photo first.');
      return;
    }
    const promptText = prompt.trim();
    if (!promptText || promptText.length > 1000) {
      setErrorMessage('Enter a video description of 1 to 1000 characters.');
      return;
    }
    if (!hasPermission) {
      setErrorMessage(
        'Confirm that you have permission to use the people shown in this photo.'
      );
      return;
    }

    setIsGenerating(true);
    setErrorMessage('');
    setVideoUrl('');
    setStatusMessage('Submitting your request to Runway...');
    try {
      const imageType = selectedImage.mimeType;
      if (
        imageType !== 'image/jpeg' &&
        imageType !== 'image/png' &&
        imageType !== 'image/webp'
      ) {
        setErrorMessage(
          'This photo format is not supported. Choose a JPEG, PNG, or WebP photo.'
        );
        return;
      }
      const imageDataUri = `data:${imageType};base64,${selectedImage.base64}`;
      const job = await createAIVideo(
        accessToken,
        imageDataUri,
        promptText,
        hasPermission
      );
      setJobId(job.id);
      await waitForJob(job.id);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not generate the video.'
      );
    } finally {
      if (isMounted.current) {
        setIsGenerating(false);
      }
    }
  };

  const checkStatus = async () => {
    if (!jobId || isCheckingStatus) {
      return;
    }
    setIsCheckingStatus(true);
    setErrorMessage('');
    try {
      await waitForJob(jobId);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not check the video status.'
      );
    } finally {
      if (isMounted.current) {
        setIsCheckingStatus(false);
      }
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>AI Video Creator</Text>
      <Text style={styles.subtitle}>
        Animate a photo into a 5-second video. Gen-4 Turbo is currently listed
        at about $0.25 per video; prices may change. Each account can start up
        to 3 generations in 24 hours.
      </Text>

      <Pressable
        style={styles.secondaryButton}
        onPress={() => void pickImage()}
        disabled={isPickingImage || isGenerating || isCheckingStatus}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>
          {isPickingImage
            ? 'Opening photos...'
            : selectedImage
              ? 'Choose a different photo'
              : 'Choose a photo'}
        </Text>
      </Pressable>

      {selectedImage ? (
        <Image
          source={{ uri: selectedImage.uri }}
          style={styles.selectedImage}
          accessibilityLabel="Selected photo for video generation"
        />
      ) : null}

      <TextInput
        style={styles.promptInput}
        placeholder="Describe the motion you want in the video"
        placeholderTextColor="#AAB5C5"
        value={prompt}
        onChangeText={setPrompt}
        maxLength={1000}
        multiline
        editable={!isGenerating}
        textAlignVertical="top"
      />
      <Text style={styles.characterCount}>{prompt.length}/1000</Text>

      <Pressable
        style={styles.consentRow}
        onPress={() => setHasPermission((value) => !value)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hasPermission }}
      >
        <View style={[styles.checkbox, hasPermission && styles.checkboxChecked]}>
          {hasPermission ? <Text style={styles.checkmark}>✓</Text> : null}
        </View>
        <Text style={styles.consentText}>
          I have permission from everyone identifiable in this photo to create
          an AI video, and I will not use it to mislead or harm anyone.
        </Text>
      </Pressable>

      <Text style={styles.disclosure}>
        Your photo and prompt are sent to Runway for processing. Do not upload
        sensitive images. Generated videos are labeled AI-generated.
      </Text>
      <Pressable
        onPress={() => {
          void Linking.openURL('https://runway.com/privacy-policy').catch(
            (error: unknown) => {
              setErrorMessage(
                error instanceof Error
                  ? `Could not open Runway's privacy policy: ${error.message}`
                  : "Could not open Runway's privacy policy."
              );
            }
          );
        }}
        accessibilityRole="link"
      >
        <Text style={styles.linkText}>Runway privacy policy</Text>
      </Pressable>

      <Pressable
        style={styles.button}
        onPress={() => void generate()}
        disabled={isGenerating || isCheckingStatus}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>
          {isGenerating ? 'Generating...' : 'Generate video'}
        </Text>
      </Pressable>

      {jobId && !videoUrl && !isGenerating ? (
        <Pressable
          style={styles.secondaryButton}
          onPress={() => void checkStatus()}
          disabled={isCheckingStatus}
        >
          <Text style={styles.buttonText}>
            {isCheckingStatus ? 'Checking...' : 'Check status'}
          </Text>
        </Pressable>
      ) : null}

      {statusMessage ? <Text style={styles.subtitle}>{statusMessage}</Text> : null}
      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
      {videoUrl ? (
        <>
          <Text style={styles.videoTitle}>AI-generated video</Text>
          <GeneratedVideo uri={videoUrl} />
        </>
      ) : null}

      <Pressable
        style={styles.runwayAttribution}
        onPress={() => {
          void Linking.openURL('https://runway.com').catch((error: unknown) => {
            setErrorMessage(
              error instanceof Error
                ? `Could not open Runway: ${error.message}`
                : 'Could not open Runway.'
            );
          });
        }}
        accessibilityRole="link"
      >
        <Text style={styles.runwayAttributionText}>Powered by Runway</Text>
      </Pressable>

      <Pressable style={styles.secondaryButton} onPress={onClose}>
        <Text style={styles.buttonText}>Back to groups</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#101827',
    padding: 20,
    paddingTop: 60,
  },
  content: {
    paddingBottom: 36,
  },
  title: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#AAB5C5',
    fontSize: 15,
    marginTop: 10,
    lineHeight: 22,
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 18,
  },
  secondaryButton: {
    backgroundColor: '#334155',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  selectedImage: {
    width: '100%',
    height: 210,
    borderRadius: 12,
    marginTop: 16,
    backgroundColor: '#1E293B',
  },
  promptInput: {
    minHeight: 110,
    backgroundColor: '#1E293B',
    color: 'white',
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
    fontSize: 16,
  },
  characterCount: {
    color: '#AAB5C5',
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 20,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#93C5FD',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#2563EB',
  },
  checkmark: {
    color: 'white',
    fontWeight: 'bold',
  },
  consentText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 15,
    lineHeight: 22,
  },
  disclosure: {
    color: '#AAB5C5',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 16,
  },
  linkText: {
    color: '#93C5FD',
    fontSize: 14,
    textDecorationLine: 'underline',
    marginTop: 10,
  },
  error: {
    color: '#FCA5A5',
    marginTop: 14,
  },
  videoTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 24,
  },
  videoFrame: {
    width: '100%',
    height: 240,
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 12,
  },
  videoPlayer: {
    flex: 1,
  },
  aiLabel: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#000B',
    borderRadius: 5,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  aiLabelText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.7,
  },
  runwayAttribution: {
    alignItems: 'center',
    marginTop: 24,
    padding: 10,
  },
  runwayAttributionText: {
    color: '#CBD5E1',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
