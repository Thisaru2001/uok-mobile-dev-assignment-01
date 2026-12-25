import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, StatusBar, ActivityIndicator, TextInput, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import * as ImagePicker from 'expo-image-picker';
import { API_URL, getToken } from '../utils/api';   // adjust path if needed

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
};

export default function NewChatScreen() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Group Chat State
  const [isGroupMode, setIsGroupMode] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
  const [groupNameModalVisible, setGroupNameModalVisible] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupImageUri, setGroupImageUri] = useState<string | null>(null);
  const [groupImageUrl, setGroupImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const fetchContacts = async () => {
    const token = await getToken();
    if (!token) {
      Alert.alert('Error', 'You are not logged in.');
      router.back();
      return;
    }

    // Request permission
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== 'granted') {
      // Permission denied – fall back to all users
      fetchAllUsers(token);
      return;
    }

    try {
      const { data: contacts } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });

      // Extract and normalise phone numbers to 9‑digit format
      const phoneNumbers: string[] = [];
      const localContactMap: Record<string, string> = {};

      contacts.forEach(contact => {
        if (contact.phoneNumbers) {
          contact.phoneNumbers.forEach(phone => {
            if (phone.number) {
              // Remove all non‑digit characters
              let digits = phone.number.replace(/\D/g, '');
              // Remove leading country code (94) and leading zero if present
              if (digits.startsWith('94')) {
                digits = digits.slice(2);
              } else if (digits.startsWith('0')) {
                digits = digits.slice(1);
              }
              // Only keep if exactly 9 digits and starts with 7
              if (digits.length === 9 && digits.startsWith('7')) {
                phoneNumbers.push(digits);
                const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();
                localContactMap[digits] = fullName || contact.name || '';
              }
            }
          });
        }
      });

      // Remove duplicates
      const uniqueNumbers = [...new Set(phoneNumbers)];

      if (uniqueNumbers.length === 0) {
        setUsers([]);
        setLoading(false);
        return;
      }

      // Call backend with these numbers
      const res = await fetch(`${API_URL}/user/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ numbers: uniqueNumbers }),
      });

      if (!res.ok) throw new Error('Failed to load contacts');

      const data = await res.json();
      const mappedUsers = (data.users || []).map((u: any) => ({
        ...u,
        displayName: localContactMap[u.mobile] || u.first_name,
      }));
      setUsers(mappedUsers);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not load contacts');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/user/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        const mappedUsers = (data.users || []).map((u: any) => ({
          ...u,
          displayName: u.first_name,
        }));
        setUsers(mappedUsers);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const filtered = users.filter(u =>
    (u.displayName || u.first_name).toLowerCase().includes(search.toLowerCase()) ||
    u.mobile.includes(search)
  );

  const startChat = async (user: any) => {
    if (isGroupMode) {
      const isSelected = selectedUsers.some(u => u.id === user.id);
      if (isSelected) {
        setSelectedUsers(prev => prev.filter(u => u.id !== user.id));
      } else {
        setSelectedUsers(prev => [...prev, user]);
      }
      return;
    }

    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isGroup: false,
          participantIds: [user.id],
        }),
      });
      const data = await res.json();
      if (res.ok && data.chatId) {
        // Navigate to the chat screen (replace so user can't go back to contact list)
        router.replace({
          pathname: `/chat/${data.chatId}` as any,
          params: {
            name: user.displayName || user.first_name,
            avatar: user.profile_image_url || '',
            avatarEmoji: user.avatar_emoji || '',
            initials: user.initials || (user.displayName || user.first_name)?.charAt(0).toUpperCase(),
            isGroup: 'false',
            otherUserId: user.id.toString(),
          },
        });
      } else {
        Alert.alert('Error', data.msg || 'Could not create chat');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleNextGroup = () => {
    if (selectedUsers.length === 0) {
      Alert.alert('Validation', 'Please select at least one contact for the group.');
      return;
    }
    setGroupNameModalVisible(true);
  };

  const pickGroupImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]) {
      setGroupImageUri(result.assets[0].uri);
    }
  };

  const createGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert('Validation', 'Please enter a group name.');
      return;
    }
    try {
      const token = await getToken();
      let profileImageUrlToSend = groupImageUrl;

      if (groupImageUri && !profileImageUrlToSend) {
        setUploadingImage(true);
        const formData = new FormData();
        const filename = groupImageUri.split('/').pop() || `group_${Date.now()}.jpg`;
        formData.append('media', {
          uri: Platform.OS === 'ios' ? groupImageUri.replace('file://', '') : groupImageUri,
          name: filename,
          type: 'image/jpeg',
        } as any);

        const uploadRes = await fetch(`${API_URL}/chat/upload-media`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const uploadData = await uploadRes.json();
        if (uploadRes.ok && uploadData.url) {
          profileImageUrlToSend = uploadData.url;
          setGroupImageUrl(uploadData.url);
        }
        setUploadingImage(false);
      }

      const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isGroup: true,
          name: groupName.trim(),
          participantIds: selectedUsers.map(u => u.id),
          profileImageUrl: profileImageUrlToSend || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.chatId) {
        setGroupNameModalVisible(false);
        setGroupImageUri(null);
        setGroupImageUrl(null);
        router.replace({
          pathname: `/chat/${data.chatId}` as any,
          params: {
            name: groupName.trim(),
            isGroup: 'true',
          },
        });
      } else {
        Alert.alert('Error', data.msg || 'Could not create group');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not create group');
    }
  };

  const renderUser = ({ item }: any) => {
    const isSelected = selectedUsers.some(u => u.id === item.id);
    return (
      <TouchableOpacity style={styles.userRow} onPress={() => startChat(item)}>
        <View style={styles.avatarContainer}>
          {item.profile_image_url ? (
            <Image source={{ uri: `${API_URL}${item.profile_image_url}` }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.placeholder]}>
              <Text style={styles.initials}>
                {item.initials || (item.displayName || item.first_name)?.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {isGroupMode && isSelected && (
            <View style={styles.checkboxSelected}>
              <Ionicons name="checkmark" size={16} color="#FFF" />
            </View>
          )}
          {isGroupMode && !isSelected && (
            <View style={styles.checkboxUnselected} />
          )}
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{item.displayName || item.first_name}</Text>
          <Text style={styles.mobile}>{item.mobile}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name or number"
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={theme.textMuted}
        />
      </View>
      {!isGroupMode && !search && (
        <TouchableOpacity style={styles.newGroupBtn} onPress={() => setIsGroupMode(true)}>
          <View style={styles.newGroupIcon}>
            <Ionicons name="people" size={20} color={theme.primary} />
          </View>
          <Text style={styles.newGroupText}>New Group</Text>
        </TouchableOpacity>
      )}
      {isGroupMode && selectedUsers.length > 0 && (
        <View style={styles.selectedUsersScroll}>
          <FlatList
            horizontal
            data={selectedUsers}
            keyExtractor={item => item.id.toString()}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={styles.selectedUserChip}>
                {item.profile_image_url ? (
                  <Image source={{ uri: `${API_URL}${item.profile_image_url}` }} style={styles.selectedAvatar} />
                ) : (
                  <View style={[styles.selectedAvatar, styles.placeholder]}>
                    <Text style={styles.selectedInitials}>
                      {item.initials || (item.displayName || item.first_name)?.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text style={styles.selectedName} numberOfLines={1}>
                  {(item.displayName || item.first_name).split(' ')[0]}
                </Text>
                <TouchableOpacity
                  style={styles.removeSelectedBtn}
                  onPress={() => setSelectedUsers(prev => prev.filter(u => u.id !== item.id))}
                >
                  <Ionicons name="close-circle" size={20} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {
          if (isGroupMode) {
            setIsGroupMode(false);
            setSelectedUsers([]);
          } else {
            router.back();
          }
        }}>
          <Ionicons name="arrow-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isGroupMode ? 'New Group' : 'New Chat'}</Text>
        {isGroupMode ? (
          <TouchableOpacity onPress={handleNextGroup}>
            <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 16 }}>Next</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderUser}
          contentContainerStyle={{ paddingBottom: 30 }}
          ListHeaderComponent={renderHeader()}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {users.length === 0
                  ? 'No contacts on the app yet'
                  : 'No matching contacts'}
              </Text>
            </View>
          }
        />
      )}

      {/* Group Name Modal */}
      {groupNameModalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Name your group</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Group Subject"
              value={groupName}
              onChangeText={setGroupName}
              autoFocus
            />
            <TouchableOpacity style={styles.photoPickerBtn} onPress={pickGroupImage}>
              <Ionicons name="camera-outline" size={18} color={theme.primary} />
              <Text style={styles.photoPickerText}>Add group photo</Text>
            </TouchableOpacity>
            {groupImageUri ? (
              <Image source={{ uri: groupImageUri }} style={styles.groupImagePreview} />
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.bgApp }]}
                onPress={() => setGroupNameModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: theme.textDark }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.primary, opacity: uploadingImage ? 0.6 : 1 }]}
                onPress={createGroup}
                disabled={uploadingImage}
              >
                <Text style={[styles.modalBtnText, { color: '#FFF' }]}>{uploadingImage ? 'Uploading...' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12,
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.textDark },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.bgCard,
    marginHorizontal: 16, borderRadius: 12, paddingHorizontal: 12, height: 44,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 15, color: theme.textDark, marginLeft: 8 },
  userRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.bgCard,
    marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 16,
  },
  avatarContainer: { position: 'relative', marginRight: 14 },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  placeholder: { backgroundColor: '#E5EFFF', justifyContent: 'center', alignItems: 'center' },
  initials: { fontSize: 20, fontWeight: '700', color: theme.primary },
  checkboxSelected: {
    position: 'absolute', bottom: -2, right: -2, width: 22, height: 22, borderRadius: 11,
    backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: theme.bgCard,
  },
  checkboxUnselected: {
    position: 'absolute', bottom: -2, right: -2, width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#FFF', borderWidth: 2, borderColor: '#D1D5DB',
  },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  mobile: { fontSize: 13, color: theme.textMuted, marginTop: 2 },
  emptyContainer: { alignItems: 'center', marginTop: 40 },
  emptyText: { fontSize: 16, color: theme.textMuted },
  newGroupBtn: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.borderSoft,
    marginBottom: 8,
  },
  newGroupIcon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: theme.primarySoft,
    justifyContent: 'center', alignItems: 'center', marginRight: 14,
  },
  newGroupText: { fontSize: 16, fontWeight: '600', color: theme.primary },
  selectedUsersScroll: { marginHorizontal: 16, marginBottom: 12 },
  selectedUserChip: { alignItems: 'center', width: 64, marginRight: 8, position: 'relative' },
  selectedAvatar: { width: 48, height: 48, borderRadius: 24, marginBottom: 4 },
  selectedInitials: { fontSize: 18, fontWeight: '700', color: theme.primary },
  selectedName: { fontSize: 11, color: theme.textDark, textAlign: 'center' },
  removeSelectedBtn: { position: 'absolute', top: -4, right: 4, backgroundColor: '#FFF', borderRadius: 10 },
  modalOverlay: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', zIndex: 100,
  },
  modalContent: {
    width: '80%', backgroundColor: theme.bgCard, borderRadius: 16, padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.textDark, marginBottom: 16 },
  modalInput: {
    borderBottomWidth: 1, borderBottomColor: theme.primary,
    fontSize: 16, paddingVertical: 8, marginBottom: 14, color: theme.textDark,
  },
  photoPickerBtn: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: '#E5EFFF', marginBottom: 12,
  },
  photoPickerText: { marginLeft: 6, fontSize: 14, fontWeight: '600', color: theme.primary },
  groupImagePreview: { width: 90, height: 90, borderRadius: 45, marginBottom: 16, alignSelf: 'center' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  modalBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8 },
  modalBtnText: { fontWeight: '600', fontSize: 15 },
});