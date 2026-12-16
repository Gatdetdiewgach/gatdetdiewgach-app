import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GroupCallCredentials } from '../services/livekit';

type Props = {
  groupName: string;
  credentials: GroupCallCredentials;
  accessToken: string;
  groupCode: string;
  onLeave: () => void;
};

export default function GroupCall({ groupName, onLeave }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Group video calls</Text>
      <Text style={styles.subtitle}>
        Calls for {groupName} are available in the iOS and Android apps.
      </Text>
      <Pressable style={styles.button} onPress={onLeave}>
        <Text style={styles.buttonText}>Back to groups</Text>
      </Pressable>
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
  button: {
    backgroundColor: '#334155',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
  },
});
