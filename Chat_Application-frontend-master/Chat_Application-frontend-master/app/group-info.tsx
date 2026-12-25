import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, StatusBar, ActivityIndicator, TextInput, Alert, Modal, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { API_URL, getToken, getUserId } from '../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  danger: '#FF3B30',
};

export default function GroupInfoScreen() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const [loading, setLoading] = useState(true);
  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const fetchGroupData = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const uid = await getUserId();
      setMyUserId(uid);

      const res = await fetch(`${API_URL}/chat/${chatId}/group-info`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setGroupInfo(data.groupInfo);
        setMembers(data.members);
        setNewName(data.groupInfo.name);
      } else {
        Alert.alert('Error', 'Could not load group info');
        router.back();
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to load group info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupData();
  }, [chatId]);

  const renameGroup = async () => {
    if (!newName.trim()) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/${chatId}/rename`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (res.ok) {
        setGroupInfo({ ...groupInfo, name: newName.trim() });
        setRenameModalVisible(false);
      } else {
        Alert.alert('Error', 'Could not rename group');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const pickAndUploadGroupPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.85,
    });

    if (result.canceled || !result.assets[0]) return;

    try {
      setUploadingPhoto(true);
      const token = await getToken();
      const formData = new FormData();
      const filename = result.assets[0].uri.split('/').pop() || `group_${Date.now()}.jpg`;
      formData.append('media', {
        uri: Platform.OS === 'ios' ? result.assets[0].uri.replace('file://', '') : result.assets[0].uri,
        name: filename,
        type: 'image/jpeg',
      } as any);

      const uploadRes = await fetch(`${API_URL}/chat/upload-media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.url) {
        Alert.alert('Error', uploadData.msg || 'Could not upload group photo');
        return;
      }

      const updateRes = await fetch(`${API_URL}/chat/${chatId}/profile-image`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ profileImageUrl: uploadData.url }),
      });
      if (updateRes.ok) {
        setGroupInfo({ ...groupInfo, profile_image_url: uploadData.url });
      } else {
        const errData = await updateRes.json();
        Alert.alert('Error', errData.msg || 'Could not update group photo');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Could not update group photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const leaveGroup = async () => {
    Alert.alert('Leave Group', 'Are you sure you want to leave this group?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave', style: 'destructive', onPress: async () => {
          try {
            const token = await getToken();
            const res = await fetch(`${API_URL}/chat/${chatId}/members/${myUserId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              router.replace('/(tabs)');
            } else {
              Alert.alert('Error', 'Could not leave group');
            }
          } catch (err) {
            console.error(err);
          }
        }
      }
    ]);
  };

  const removeMember = async (memberId: string, memberName: string) => {
    Alert.alert('Remove Member', `Remove ${memberName} from the group?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          try {
            const token = await getToken();
            const res = await fetch(`${API_URL}/chat/${chatId}/members/${memberId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              setMembers(prev => prev.filter(m => m.id.toString() !== memberId.toString()));
            } else {
              const errData = await res.json();
              Alert.alert('Error', errData.msg || 'Could not remove member');
            }
          } catch (err) {
            console.error(err);
          }
        }
      }
    ]);
  };

  const renderMember = ({ item }: any) => {
    const isMe = item.id.toString() === myUserId;
    const isCreator = groupInfo?.created_by.toString() === myUserId;
    const canRemove = isCreator && !isMe;

    return (
      <View style={styles.memberRow}>
        {item.profile_image_url ? (
          <Image source={{ uri: `${API_URL}${item.profile_image_url}` }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholder]}>
            <Text style={styles.initials}>
              {item.initials || item.first_name.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.memberInfo}>
          <Text style={styles.memberName}>{isMe ? 'You' : item.first_name}</Text>
          <Text style={styles.memberMobile}>{item.mobile}</Text>
        </View>
        {groupInfo?.created_by === item.id && (
          <Text style={styles.adminBadge}>Admin</Text>
        )}
        {canRemove && (
          <TouchableOpacity onPress={() => removeMember(item.id, item.first_name)} style={styles.removeBtn}>
            <Ionicons name="person-remove" size={18} color={theme.danger} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading || !groupInfo) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Group Info</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={members}
        keyExtractor={item => item.id.toString()}
        renderItem={renderMember}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <View>
            <View style={styles.groupHeaderCard}>
              {groupInfo.profile_image_url ? (
                <Image source={{ uri: `${API_URL}${groupInfo.profile_image_url}` }} style={styles.groupAvatar} />
              ) : (
                <View style={styles.groupIconWrapper}>
                  <Ionicons name="people" size={48} color="#FFF" />
                </View>
              )}
              <Text style={styles.groupName}>{groupInfo.name}</Text>
              <Text style={styles.memberCount}>{members.length} members</Text>
              {String(groupInfo.created_by) === String(myUserId) && (
                <View style={styles.editButtonsRow}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => setRenameModalVisible(true)}>
                    <Ionicons name="pencil" size={16} color={theme.primary} />
                    <Text style={styles.editBtnText}>Edit Name</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.editBtn} onPress={pickAndUploadGroupPhoto} disabled={uploadingPhoto}>
                    <Ionicons name="camera-outline" size={16} color={theme.primary} />
                    <Text style={styles.editBtnText}>{uploadingPhoto ? 'Uploading...' : 'Edit Photo'}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.actionsCard}>
              <TouchableOpacity 
                style={styles.actionRow} 
                onPress={() => router.push(`/add-group-members?chatId=${chatId}` as any)}
              >
                <View style={[styles.actionIcon, { backgroundColor: theme.primary + '15' }]}>
                  <Ionicons name="person-add" size={20} color={theme.primary} />
                </View>
                <Text style={styles.actionText}>Add Members</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity style={styles.actionRow} onPress={leaveGroup}>
                <View style={[styles.actionIcon, { backgroundColor: theme.danger + '15' }]}>
                  <Ionicons name="exit-outline" size={20} color={theme.danger} />
                </View>
                <Text style={[styles.actionText, { color: theme.danger }]}>Leave Group</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Members</Text>
          </View>
        }
      />

      {/* Rename Modal */}
      {renameModalVisible && (
        <Modal transparent animationType="fade" visible={renameModalVisible}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Rename Group</Text>
              <TextInput
                style={styles.modalInput}
                value={newName}
                onChangeText={setNewName}
                placeholder="Group Name"
                autoFocus
              />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalBtn} onPress={() => setRenameModalVisible(false)}>
                  <Text style={[styles.modalBtnText, { color: theme.textMuted }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtn} onPress={renameGroup}>
                  <Text style={[styles.modalBtnText, { color: theme.primary }]}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.bgApp },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.bgApp,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.textDark },
  groupHeaderCard: {
    backgroundColor: theme.bgCard, alignItems: 'center', paddingVertical: 24,
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0', marginBottom: 16,
  },
  groupAvatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 12 },
  groupIconWrapper: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: theme.primary,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  groupName: { fontSize: 22, fontWeight: '700', color: theme.textDark, marginBottom: 4 },
  memberCount: { fontSize: 14, color: theme.textMuted, marginBottom: 12 },
  editButtonsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  editBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary + '15', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  editBtnText: { marginLeft: 4, color: theme.primary, fontWeight: '600', fontSize: 14 },
  actionsCard: {
    backgroundColor: theme.bgCard, marginHorizontal: 16, borderRadius: 16, marginBottom: 24,
    paddingVertical: 8,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  actionIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  actionText: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginLeft: 64 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: theme.textMuted, marginLeft: 24, marginBottom: 8, textTransform: 'uppercase' },
  memberRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.bgCard,
    paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 16, marginBottom: 8, borderRadius: 16,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  placeholder: { backgroundColor: '#E5EFFF', justifyContent: 'center', alignItems: 'center' },
  initials: { fontSize: 18, fontWeight: '700', color: theme.primary },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  memberMobile: { fontSize: 13, color: theme.textMuted, marginTop: 2 },
  adminBadge: { fontSize: 12, fontWeight: '700', color: theme.primary, backgroundColor: theme.primary + '15', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  removeBtn: { padding: 8, marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '80%', backgroundColor: theme.bgCard, borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.textDark, marginBottom: 16 },
  modalInput: { borderBottomWidth: 1, borderBottomColor: theme.primary, fontSize: 16, paddingVertical: 8, marginBottom: 24, color: theme.textDark },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  modalBtn: { paddingVertical: 8, paddingHorizontal: 12 },
  modalBtnText: { fontSize: 16, fontWeight: '600' },
});
