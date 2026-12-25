import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, StatusBar, ActivityIndicator, TextInput, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { API_URL, getToken } from '../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
};

export default function AddGroupMembersScreen() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);

  useEffect(() => {
    const fetchContacts = async () => {
      const token = await getToken();
      if (!token) return;

      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        // Fallback to all users list if permission denied
        try {
          const res = await fetch(`${API_URL}/user/list`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          const data = await res.json();
          if (res.ok) setUsers(data.users || []);
        } catch (e) {}
        setLoading(false);
        return;
      }

      try {
        const { data: contacts } = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.PhoneNumbers],
        });

        const phoneNumbers: string[] = [];
        const localContactMap: Record<string, string> = {};

        contacts.forEach(contact => {
          if (contact.phoneNumbers) {
            contact.phoneNumbers.forEach(phone => {
              if (phone.number) {
                let digits = phone.number.replace(/\D/g, '');
                if (digits.startsWith('94')) digits = digits.slice(2);
                else if (digits.startsWith('0')) digits = digits.slice(1);
                
                if (digits.length === 9 && digits.startsWith('7')) {
                  phoneNumbers.push(digits);
                  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();
                  localContactMap[digits] = fullName || contact.name || '';
                }
              }
            });
          }
        });

        const uniqueNumbers = [...new Set(phoneNumbers)];
        if (uniqueNumbers.length === 0) {
          setUsers([]);
          setLoading(false);
          return;
        }

        const res = await fetch(`${API_URL}/user/contacts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ numbers: uniqueNumbers }),
        });

        if (res.ok) {
          const data = await res.json();
          const mappedUsers = (data.users || []).map((u: any) => ({
            ...u,
            displayName: localContactMap[u.mobile] || u.first_name,
          }));
          setUsers(mappedUsers);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchContacts();
  }, []);

  const toggleSelect = (user: any) => {
    if (selectedUsers.some(u => u.id === user.id)) {
      setSelectedUsers(prev => prev.filter(u => u.id !== user.id));
    } else {
      setSelectedUsers(prev => [...prev, user]);
    }
  };

  const addMembers = async () => {
    if (selectedUsers.length === 0) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/${chatId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          participantIds: selectedUsers.map(u => u.id),
        }),
      });

      if (res.ok) {
        Alert.alert('Success', 'Members added');
        router.back();
      } else {
        const err = await res.json();
        Alert.alert('Error', err.msg || 'Could not add members');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Server error');
    }
  };

  const filtered = users.filter(u =>
    (u.displayName || u.first_name).toLowerCase().includes(search.toLowerCase()) ||
    u.mobile.includes(search)
  );

  const renderUser = ({ item }: any) => {
    const isSelected = selectedUsers.some(u => u.id === item.id);
    return (
      <TouchableOpacity style={styles.userRow} onPress={() => toggleSelect(item)}>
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
          {isSelected && (
            <View style={styles.checkboxSelected}>
              <Ionicons name="checkmark" size={16} color="#FFF" />
            </View>
          )}
          {!isSelected && (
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

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={theme.textDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Add Members</Text>
        <TouchableOpacity onPress={addMembers} disabled={selectedUsers.length === 0}>
          <Text style={[styles.headerAction, { color: selectedUsers.length > 0 ? theme.primary : theme.textMuted }]}>
            Add ({selectedUsers.length})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={theme.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search contacts"
          value={search}
          onChangeText={setSearch}
          placeholderTextColor={theme.textMuted}
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderUser}
          contentContainerStyle={{ paddingBottom: 30 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.bgApp,
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.textDark },
  headerAction: { fontSize: 16, fontWeight: '600' },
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
});
