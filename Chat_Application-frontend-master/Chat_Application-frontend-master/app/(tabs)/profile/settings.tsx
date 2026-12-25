// app/(tabs)/profile/settings.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, StatusBar, Alert, ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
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
  dangerSoft: '#FFE5E5',
};

const MENU_ITEMS = [
  { icon: 'lock-closed-outline', label: 'Privacy', route: '/(tabs)/profile/privacy', color: '#007AFF', bg: '#E5F4FF' },
  { icon: 'help-circle-outline', label: 'Help', route: '/(tabs)/profile/help', color: '#FF9500', bg: '#FFF3E0' },
  { icon: 'information-circle-outline', label: 'About', route: '/(tabs)/profile/about', color: '#34C759', bg: '#E8FFE8' },
];

export default function SettingsScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/user/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.user);
      }
    } catch (err) {
      console.error('Failed to load profile', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await getToken();
              // Update presence to offline
              await fetch(`${API_URL}/presence/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ status: 'offline' }),
              });
            } catch (e) { }
            await AsyncStorage.removeItem('userToken');
            await AsyncStorage.removeItem('userId');
            router.replace('/auth');
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <TouchableOpacity
          style={styles.profileCard}
          activeOpacity={0.8}
          onPress={() => router.push('/(tabs)/profile/edit-profile')}
        >
          {profile?.profile_image_url ? (
            <Image
              source={{ uri: `${API_URL}${profile.profile_image_url}` }}
              style={styles.avatar}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>
                {profile?.initials || profile?.first_name?.charAt(0)?.toUpperCase() || '?'}
              </Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profile?.first_name || 'User'}</Text>
            <Text style={styles.profileMobile}>+94 {profile?.mobile || 'N/A'}</Text>
          </View>
          <View style={styles.editIconBtn}>
            <Ionicons name="pencil" size={18} color={theme.primary} />
          </View>
        </TouchableOpacity>

        {/* Menu Items */}
        <Text style={styles.sectionTitle}>General</Text>
        <View style={styles.card}>
          {MENU_ITEMS.map((item, index) => (
            <React.Fragment key={item.label}>
              <TouchableOpacity
                style={styles.row}
                activeOpacity={0.7}
                onPress={() => router.push(item.route as any)}
              >
                <View style={styles.rowLeft}>
                  <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon as any} size={20} color={item.color} />
                  </View>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
              </TouchableOpacity>
              {index < MENU_ITEMS.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </View>

        {/* Logout */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.7}
            onPress={handleLogout}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.dangerSoft }]}>
                <Ionicons name="log-out-outline" size={20} color={theme.danger} />
              </View>
              <Text style={[styles.rowLabel, { color: theme.danger }]}>Logout</Text>
            </View>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: {
    paddingHorizontal: 20, paddingVertical: 16,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: theme.textDark },
  scrollContent: { paddingBottom: 60, paddingHorizontal: 20 },

  profileCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: theme.bgCard, borderRadius: 20,
    padding: 16, marginTop: 8, marginBottom: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05, shadowRadius: 12, elevation: 3,
  },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: {
    backgroundColor: theme.primarySoft,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarInitials: { fontSize: 24, fontWeight: '700', color: theme.primary },
  profileInfo: { flex: 1, marginLeft: 16, justifyContent: 'center' },
  profileName: { fontSize: 20, fontWeight: '700', color: theme.textDark, marginBottom: 4 },
  profileMobile: { fontSize: 14, color: theme.textMuted },
  editIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.primarySoft,
    justifyContent: 'center', alignItems: 'center',
  },

  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: theme.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.7,
    marginBottom: 10, marginLeft: 4,
  },
  card: {
    backgroundColor: theme.bgCard, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, minHeight: 64,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  divider: { height: 1, backgroundColor: theme.borderSoft, marginLeft: 68 },
});