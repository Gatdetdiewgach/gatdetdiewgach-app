import { useState } from 'react';
import { StyleSheet, Text, View, Button } from 'react-native';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Gatdet Diew Gach</Text>
      <Text style={styles.text}>This is my first app!</Text>
      <Text style={styles.count}>Taps: {count}</Text>
      <Button title="Reset" onPress={() => setCount(0)} />
      <Button title="Minus" onPress={() => setCount(count - 1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 10 },
  text: { fontSize: 16, textAlign: 'center', marginBottom: 20 },
  count: { fontSize: 22, marginBottom: 20 },
});