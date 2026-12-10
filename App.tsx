import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export default function App() {
  const [screen, setScreen] = useState<'home' | 'join'>('home');
  const [joinCode, setJoinCode] = useState('');

  const submitJoinCode = () => {
    const code = joinCode.trim();

    if (!code) {
      Alert.alert('Required', 'Please enter the group code.');
      return;
    }

    Alert.alert('Joined', `You joined group: ${code}`);
  };

  if (screen === 'join') {
    return (
      <View style={styles.joinContainer}>
        <Text style={styles.title}>Join a Group</Text>
        <Text style={styles.subtitle}>Enter the group code below</Text>

        <TextInput
          style={styles.input}
          value={joinCode}
          onChangeText={setJoinCode}
          placeholder="Enter group code"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submitJoinCode}
        />

        <Pressable style={styles.button} onPress={submitJoinCode}>
          <Text style={styles.buttonText}>Continue</Text>
        </Pressable>

        <Pressable
          style={styles.backButton}
          onPress={() => {
            setJoinCode('');
            setScreen('home');
          }}
        >
          <Text style={styles.buttonText}>Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Groups Meeting</Text>
      <Text style={styles.subtitle}>Connect, Share and Grow Together</Text>

      <Text style={styles.heading}>Welcome!</Text>

      <Pressable style={styles.church}>
        <Text style={styles.cardTitle}>Church Groups</Text>
        <Text style={styles.description}>
          Connect with your church community.
        </Text>
      </Pressable>

      <Pressable style={styles.university}>
        <Text style={styles.cardTitle}>University Groups</Text>
        <Text style={styles.description}>
          Connect with students and classmates.
        </Text>
      </Pressable>

      <Pressable
        style={styles.button}
        onPress={() => Alert.alert('Create Group', 'Create Group clicked!')}
      >
        <Text style={styles.buttonText}>Create a Group +</Text>
      </Pressable>

      <Pressable style={styles.button} onPress={() => setScreen('join')}>
        <Text style={styles.clickable}>Join a Group</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#101827',
    padding: 20,
  },
  joinContainer: {
    flex: 1,
    backgroundColor: '#101827',
    padding: 20,
    paddingTop: 60,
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
  heading: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 40,
    marginBottom: 20,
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
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: 'bold',
  },
  clickable: {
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
});