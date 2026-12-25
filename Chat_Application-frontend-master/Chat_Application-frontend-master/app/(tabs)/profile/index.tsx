// app/(tabs)/profile/index.tsx
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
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
  primaryHighlight: '#0A84FF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  borderSoft: '#E8EEF5',
  success: '#00C853',
};

const MOCK_USER = {
  firstName: 'Jessica Thompson',
  username: '@jessicat',
  avatar: null,
  joined: 'March 2024',
};

const MENU_ITEMS = [
  { icon: 'settings-outline', label: 'Settings', route: '/profile/settings', color: theme.primary },
  { icon: 'lock-closed-outline', label: 'Privacy', route: '/profile/privacy', color: theme.primary },
  { icon: 'help-circle-outline', label: 'Help & Support', route: '/profile/help', color: theme.primary },
  { icon: 'information-circle-outline', label: 'About', route: '/profile/about', color: theme.primary },
];

export default function ProfileScreen() {
  const [userData, setUserData] = useState(MOCK_USER);

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [])
  );

  const fetchProfile = async () => {
    try {
      const mobile = await AsyncStorage.getItem('mobile');
      if (!mobile) return;

      const token = await getToken();
      const res = await fetch(`${API_URL}/user/${mobile}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to load profile');

      const data = await res.json();
      const user = data.user;

      setUserData({
        firstName: user.first_name || MOCK_USER.firstName,
        username: `@${user.mobile}` || MOCK_USER.username,
        avatar: user.profile_image_url ? `${API_URL}${user.profile_image_url}` : null as any,
        joined: user.created_at
          ? new Date(user.created_at).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })
          : MOCK_USER.joined,
      });
    } catch (err) {
      console.error('Profile fetch error:', err);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
  try {
    // Tell the server to revoke the token
    const token = await AsyncStorage.getItem('authToken');
    if (token) {
      await fetch(`${API_URL}/user/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } catch (err) {
    console.error('Server logout error:', err);
  }

  // Clear local storage and navigate
  try {
    await AsyncStorage.setItem('justLoggedOut', 'true');
    await AsyncStorage.multiRemove(['authToken', 'userId', 'mobile']);
  } catch (err) {
    console.error('Storage clear error:', err);
  }
  router.replace('/login');
},
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with edit button */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Avatar – tappable to change picture */}
        <TouchableOpacity
          style={styles.profileSection}
          onPress={() =>
            router.push({
              pathname: '/setup-profile-image',
              params: { firstName: userData.firstName, fromProfile: 'true' },
            })
          }
          activeOpacity={0.8}
        >
          <View style={styles.avatarContainer}>
            {userData.avatar ? (
              <Image source={{ uri: userData.avatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.initialsAvatar]}>
                <Text style={styles.initialsText}>
                  {userData.firstName?.charAt(0)?.toUpperCase() || '?'}
                </Text>
              </View>
            )}
            <View style={styles.onlineBadge} />
          </View>
          <Text style={styles.userName}>{userData.firstName}</Text>
          <Text style={styles.username}>{userData.username}</Text>
          <Text style={styles.joined}>
            <Ionicons name="calendar-outline" size={14} color={theme.textMuted} /> Joined {userData.joined}
          </Text>
        </TouchableOpacity>

        {/* Edit Profile Button */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.editProfileButton}
            onPress={() =>
              router.push({
                pathname: '/profile/edit-profile',
                params: {
                  firstName: userData.firstName,
                  email: '',  
                },
              })
            }
          >
            <Text style={styles.editProfileButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Menu List */}
        <View style={styles.menuSection}>
          {MENU_ITEMS.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.menuItem}
              activeOpacity={0.6}
              onPress={() => router.push(item.route as any)}
            >
              <View style={styles.menuIconBox}>
                <Ionicons name={item.icon as any} size={22} color={item.color} />
              </View>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={22} color="#FF3B30" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  scrollContent: { paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: theme.primary, letterSpacing: -0.5 },
  editButton: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: theme.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  profileSection: { alignItems: 'center', paddingHorizontal: 20, marginTop: 8 },
  avatarContainer: { position: 'relative', marginBottom: 16 },
  avatar: {
    width: 110, height: 110, borderRadius: 55,
    borderWidth: 4, borderColor: theme.bgCard,
    shadowColor: theme.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1, shadowRadius: 8, elevation: 4,
    backgroundColor: theme.primarySoft,
  },
  initialsAvatar: { justifyContent: 'center', alignItems: 'center' },
  initialsText: { fontSize: 42, fontWeight: '800', color: theme.primary },
  onlineBadge: {
    position: 'absolute', bottom: 8, right: 8,
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: theme.success, borderWidth: 3, borderColor: theme.bgCard,
  },
  userName: { fontSize: 24, fontWeight: '800', color: theme.textDark, marginBottom: 4, letterSpacing: -0.3 },
  username: { fontSize: 15, color: theme.textMuted, marginBottom: 12, fontWeight: '500' },
  joined: { fontSize: 13, color: theme.textMuted, marginBottom: 24 },
  actionRow: { paddingHorizontal: 20, marginBottom: 24, alignItems: 'center' },
  editProfileButton: {
    backgroundColor: theme.primary, height: 50, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', width: '100%',
    shadowColor: theme.primaryHighlight,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  editProfileButtonText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  menuSection: {
    backgroundColor: theme.bgCard, marginHorizontal: 20, borderRadius: 20,
    paddingVertical: 8, marginBottom: 24,
    shadowColor: theme.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03, shadowRadius: 10, elevation: 2,
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 16, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: theme.borderSoft,
  },
  menuIconBox: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: theme.primarySoft,
    alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  menuLabel: { flex: 1, fontSize: 16, fontWeight: '600', color: theme.textDark },
  logoutButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginHorizontal: 20, paddingVertical: 14, borderRadius: 16,
    backgroundColor: theme.bgCard, borderWidth: 1, borderColor: '#FF3B3030', gap: 8,
  },
  logoutText: { fontSize: 16, fontWeight: '700', color: '#FF3B30' },
});