import React, { useState } from 'react';
import {
View,
Text,
TextInput,
Pressable,
StyleSheet,
Alert,
} from 'react-native';
import { router } from 'expo-router';

export default function JoinGroup() {
const [groupCode, setGroupCode] = useState('');

const handleJoin = () => {
if (!groupCode.trim()) {
Alert.alert('Missing Code', 'Please enter your group code.');
return;
}

Alert.alert('Code Received', `You entered: ${groupCode}`);

};

return (
<View style={styles.container}>
<Text style={styles.title}>Join a Group</Text>
<Text style={styles.subtitle}>
Enter the group code below
</Text>

  <TextInput
    style={styles.input}
    placeholder="Enter group code"
    placeholderTextColor="#999"
    value={groupCode}
    onChangeText={setGroupCode}
    autoCapitalize="characters"
  />

  <Pressable style={styles.button} onPress={handleJoin}>
    <Text style={styles.buttonText}>Continue</Text>
  </Pressable>

  <Pressable
    style={styles.backButton}
    onPress={() => router.back()}
  >
    <Text style={styles.buttonText}>Back</Text>
  </Pressable>
</View>

);
}

const styles = StyleSheet.create({
container: {
flex: 1,
backgroundColor: '#0F1423',
padding: 25,
justifyContent: 'center',
},
title: {
color: 'white',
fontSize: 32,
fontWeight: 'bold',
marginBottom: 10,
},
subtitle: {
color: '#aaa',
fontSize: 17,
marginBottom: 35,
},
input: {
backgroundColor: '#20283A',
color: 'white',
padding: 18,
borderRadius: 15,
marginBottom: 20,
fontSize: 17,
},
button: {
backgroundColor: '#3158C9',
padding: 20,
borderRadius: 15,
alignItems: 'center',
marginBottom: 15,
},
backButton: {
backgroundColor: '#30394B',
padding: 20,
borderRadius: 15,
alignItems: 'center',
},
buttonText: {
color: 'white',
fontSize: 18,
fontWeight: 'bold',
},
});