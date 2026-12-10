import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createGroup as createSharedGroup,
  Group,
  joinGroup as joinSharedGroup,
} from './services/groups';

export default function App() {
  const [screen, setScreen] = useState<'home' | 'join' | 'create'>('home');
  const [joinCode, setJoinCode] = useState('');
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupName, setGroupName] = useState('');
  const [createdGroups, setCreatedGroups] = useState<Group[]>([]);
  const [createMessage, setCreateMessage] = useState('');
  const [joinMessage, setJoinMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const submitJoinCode = async () => {
    const code = joinCode.trim();

    if (!code) {
      setJoinMessage('Please enter the group code.');
      return;
    }

    setIsJoining(true);
    setJoinMessage('');
    try {
      const group = await joinSharedGroup(code);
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

    if (!name) {
      setCreateMessage('Please enter a group name.');
      return;
    }

    setIsCreating(true);
    setCreateMessage('');
    try {
      const group = await createSharedGroup(name);
      setCreatedGroups((currentGroups) => [...currentGroups, group]);
      setGroupName('');
      setCreateMessage(`Group created. Share this code: ${group.code}`);
    } catch (error) {
      setCreateMessage(
        error instanceof Error ? error.message : 'Could not create the group.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  if (screen === 'create') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Create Group</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter group name"
          value={groupName}
          onChangeText={setGroupName}
        />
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

        {createdGroups.length > 0 && (
          <View style={styles.groupsList}>
            <Text style={styles.subtitle}>Groups you created:</Text>
            {createdGroups.map((group) => (
              <Text key={group.code} style={styles.buttonText}>
                {group.name} — Code: {group.code}
              </Text>
            ))}
          </View>
        )}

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
      </View>
    );
  }

  if (screen === 'join') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Join Group</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter group code"
          value={joinCode}
          onChangeText={setJoinCode}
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

        {groups.length > 0 && (
          <View style={styles.groupsList}>
            <Text style={styles.subtitle}>Groups you joined:</Text>
            {groups.map((group) => (
              <Text key={group.code} style={styles.buttonText}>
                {group.name} — Code: {group.code}
              </Text>
            ))}
          </View>
        )}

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
        onPress={() => {
          setCreateMessage('');
          setScreen('create');
        }}
      >
        <Text style={styles.buttonText}>Create a Group +</Text>
      </Pressable>

      <Pressable style={styles.button} onPress={() => setScreen('join')}>
        <Text style={styles.clickable}>Join a Group</Text>
      </Pressable>

      {createdGroups.length > 0 && (
        <View style={styles.groupsList}>
          <Text style={styles.subtitle}>Your created groups:</Text>
          {createdGroups.map((group) => (
            <Text key={group.code} style={styles.buttonText}>
              {group.name} — Code: {group.code}
            </Text>
          ))}
        </View>
      )}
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
    marginTop: 20,
  },
  groupsList: {
    marginTop: 20,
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