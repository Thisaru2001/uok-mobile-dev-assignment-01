// app/forgot-password.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, StatusBar, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  primary: '#0055CC',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
};

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [step, setStep] = useState<'request' | 'reset'>('request');

  const handleSendReset = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Validation', 'Please enter a valid email address.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`${API_URL}/user/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to send reset code');
      Alert.alert('Success', data.msg || 'If this email is registered, a reset code has been sent.');
      setStep('reset');
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSending(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Validation', 'Please enter a valid email address.');
      return;
    }
    if (!code || code.length !== 6) {
      Alert.alert('Validation', 'Please enter the 6-digit reset code.');
      return;
    }
    if (!newPassword || newPassword.length < 8 || !/(?=.*[a-zA-Z])(?=.*\d)/.test(newPassword)) {
      Alert.alert('Validation', 'Password must be at least 8 characters and contain both letters and numbers.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation', 'Passwords do not match.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch(`${API_URL}/user/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to reset password');
      Alert.alert('Success', 'Your password has been reset successfully.');
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Forgot Password</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>Enter your email address</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="you@example.com"
          placeholderTextColor={theme.textMuted}
        />

        {step === 'reset' && (
          <>
            <Text style={styles.label}>Enter the 6-digit reset code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={styles.label}>New password</Text>
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="At least 8 characters"
              placeholderTextColor={theme.textMuted}
            />

            <Text style={styles.label}>Confirm password</Text>
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Re-enter password"
              placeholderTextColor={theme.textMuted}
            />
          </>
        )}

        <TouchableOpacity
          style={[styles.button, sending && { opacity: 0.6 }]}
          onPress={step === 'request' ? handleSendReset : handleResetPassword}
          disabled={sending}
        >
          <Text style={styles.buttonText}>{sending ? 'Please wait…' : step === 'request' ? 'Send Reset Code' : 'Reset Password'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.textDark },
  content: { paddingHorizontal: 20, paddingTop: 20 },
  label: {
    fontSize: 14, fontWeight: '600', color: theme.textMuted,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    fontSize: 16, color: theme.textDark, borderWidth: 1, borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  button: {
    backgroundColor: theme.primary, borderRadius: 16,
    paddingVertical: 16, alignItems: 'center',
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});