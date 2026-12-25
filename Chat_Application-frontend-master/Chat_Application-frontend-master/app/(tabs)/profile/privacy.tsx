// app/(tabs)/profile/privacy.tsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  Switch, TouchableOpacity, StatusBar, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, getToken } from '../../../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  primarySoft: '#E5EFFF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  borderSoft: '#E8EEF5',
  danger: '#FF3B30',
};

export default function PrivacyScreen() {
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [readReceipts, setReadReceipts] = useState(true);
  const [showLastSeen, setShowLastSeen] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const online = await AsyncStorage.getItem('privacy_showOnline');
    const receipts = await AsyncStorage.getItem('privacy_readReceipts');
    const lastSeen = await AsyncStorage.getItem('privacy_showLastSeen');
    if (online !== null) setShowOnlineStatus(online === 'true');
    if (receipts !== null) setReadReceipts(receipts === 'true');
    if (lastSeen !== null) setShowLastSeen(lastSeen === 'true');
  };

  const saveOnlineStatus = async (value: boolean) => {
    setShowOnlineStatus(value);
    await AsyncStorage.setItem('privacy_showOnline', String(value));
    try {
      const token = await getToken();
      // Update presence status based on setting
      await fetch(`${API_URL}/presence/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: value ? 'online' : 'hidden' }),
      });
    } catch (err) {
      console.error('Failed to sync online status:', err);
    }
  };

  const saveReadReceipts = async (value: boolean) => {
    setReadReceipts(value);
    await AsyncStorage.setItem('privacy_readReceipts', String(value));
  };

  const saveShowLastSeen = async (value: boolean) => {
    setShowLastSeen(value);
    await AsyncStorage.setItem('privacy_showLastSeen', String(value));
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Online Status */}
        <Text style={styles.sectionTitle}>Who Can See My Info</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#E5F4FF' }]}>
                <Ionicons name="eye-outline" size={20} color="#007AFF" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Show Online Status</Text>
                <Text style={styles.rowSub}>Let others see when you're active</Text>
              </View>
            </View>
            <Switch
              value={showOnlineStatus}
              onValueChange={saveOnlineStatus}
              trackColor={{ false: '#E0E0E0', true: theme.primarySoft }}
              thumbColor={showOnlineStatus ? theme.primary : '#f4f3f4'}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#E8FFE8' }]}>
                <Ionicons name="time-outline" size={20} color="#34C759" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Show Last Seen</Text>
                <Text style={styles.rowSub}>Let others see when you were last active</Text>
              </View>
            </View>
            <Switch
              value={showLastSeen}
              onValueChange={saveShowLastSeen}
              trackColor={{ false: '#E0E0E0', true: theme.primarySoft }}
              thumbColor={showLastSeen ? theme.primary : '#f4f3f4'}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#FFF3E0' }]}>
                <Ionicons name="checkmark-done-outline" size={20} color="#FF9500" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Read Receipts</Text>
                <Text style={styles.rowSub}>Show blue ticks when messages are read</Text>
              </View>
            </View>
            <Switch
              value={readReceipts}
              onValueChange={saveReadReceipts}
              trackColor={{ false: '#E0E0E0', true: theme.primarySoft }}
              thumbColor={readReceipts ? theme.primary : '#f4f3f4'}
            />
          </View>
        </View>

        {/* Security */}
        <Text style={styles.sectionTitle}>Security</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.row} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#FFE5E5' }]}>
                <Ionicons name="lock-closed-outline" size={20} color={theme.danger} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Blocked Contacts</Text>
                <Text style={styles.rowSub}>Manage who you've blocked</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </TouchableOpacity>
          <View style={styles.divider} />
          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.7}
            onPress={() => Alert.alert('Change Password', 'A password reset link will be sent to your email if you have one registered.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Continue', style: 'default' },
            ])}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#F0E6FF' }]}>
                <Ionicons name="key-outline" size={20} color="#9B59B6" />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Change Password</Text>
                <Text style={styles.rowSub}>Update your account password</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Data */}
        <Text style={styles.sectionTitle}>Data</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.7}
            onPress={() => Alert.alert(
              'Delete Account',
              'Permanently delete your account and all data? This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive' },
              ]
            )}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: '#FFE5E5' }]}>
                <Ionicons name="trash-outline" size={20} color={theme.danger} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { color: theme.danger }]}>Delete Account</Text>
                <Text style={styles.rowSub}>Permanently remove your account</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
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
  backButton: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.textDark },
  placeholder: { width: 36 },
  scrollContent: { paddingBottom: 60, paddingHorizontal: 20 },
  sectionTitle: {
    fontSize: 12, fontWeight: '700', color: theme.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.8,
    marginTop: 24, marginBottom: 8, marginLeft: 4,
  },
  card: {
    backgroundColor: theme.bgCard, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, minHeight: 64,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  rowSub: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: theme.borderSoft, marginLeft: 68 },
});