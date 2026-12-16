import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';

type Props = {
  onJoin: (code: string) => Promise<void>;
  onBack: () => void;
};

export default function JoinScreen({ onJoin, onBack }: Props) {
  const [groupCode, setGroupCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async () => {
    const code = groupCode.trim().toUpperCase();
    if (!code) {
      Alert.alert('Missing code', 'Please enter your group code.');
      return;
    }
    try {
      setIsJoining(true);
      await onJoin(code);
    } catch (error) {
      Alert.alert(
        'Could not join',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Join a Group</Text>
      <Text style={styles.subtitle}>Enter the group code below</Text>

      <TextInput
        style={styles.input}
        placeholder="Enter group code"
        placeholderTextColor="#94A3B8"
        value={groupCode}
        onChangeText={setGroupCode}
        autoCapitalize="characters"
        autoCorrect={false}
      />

      <Pressable
        style={styles.button}
        onPress={handleJoin}
        disabled={isJoining}
      >
        {isJoining ? (
          <ActivityIndicator color="#0F172A" />
        ) : (
          <Text style={styles.buttonText}>Join group</Text>
        )}
      </Pressable>

      <Pressable onPress={onBack}>
        <Text style={styles.back}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    padding: 24,
  },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#CBD5E1', fontSize: 16, marginTop: 8, marginBottom: 24 },
  input: {
    backgroundColor: '#1E293B',
    color: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    fontSize: 18,
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#93C5FD',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  buttonText: { color: '#0F172A', fontSize: 18, fontWeight: '700' },
  back: { color: '#93C5FD', fontSize: 16, textAlign: 'center', marginTop: 20 },
});