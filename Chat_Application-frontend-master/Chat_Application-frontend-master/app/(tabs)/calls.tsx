// app/(tabs)/calls.tsx
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, getToken } from '../../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  primarySoft: '#E5EFFF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  borderSoft: '#E8EEF5',
  success: '#00C853',
  missed: '#FF3B30',
  incoming: '#007AFF',
  outgoing: '#0055CC',
};

export default function CallsScreen() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchCalls = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) {
        setErrorMsg('You are not logged in.');
        setLoading(false);
        return;
      }

      const res = await fetch(`${API_URL}/call/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to load call history');

      const data = await res.json();
      setCalls(data.calls || []);
    } catch (err: any) {
      console.error('Calls fetch error:', err);
      setErrorMsg(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCalls();
    }, [fetchCalls])
  );

  const getCallIcon = (type: string) => {
    return type === 'video' ? 'videocam' : 'call';
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return { name: 'call-outline', color: theme.success };
      case 'missed':
        return { name: 'call-outline', color: theme.missed };
      case 'rejected':
        return { name: 'call-outline', color: theme.missed };
      default:
        return { name: 'call-outline', color: theme.textMuted };
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' });
    }
  };

  const renderCallItem = ({ item }: any) => {
    const isMissed = item.status === 'missed' || item.status === 'rejected';
    const callIcon = getCallIcon(item.type);
    const statusIcon = getStatusIcon(item.status);

    return (
      <View style={styles.callCard}>
        <View style={styles.callInfo}>
          <View style={styles.avatarContainer}>
            <Ionicons name={callIcon} size={22} color={isMissed ? theme.missed : theme.primary} />
          </View>
          <View style={styles.callDetails}>
            <Text style={[styles.name, isMissed && { color: theme.missed }]}>
              {item.otherParty.name || 'Unknown'}
            </Text>
            <View style={styles.subInfo}>
              <Ionicons
                name={item.direction === 'outgoing' ? 'arrow-up' : 'arrow-down'}
                size={14}
                color={isMissed ? theme.missed : theme.textMuted}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.subText, isMissed && { color: theme.missed }]}>
                {item.direction === 'outgoing' ? 'Outgoing' : 'Incoming'}
                {item.duration > 0 ? ` • ${formatDuration(item.duration)}` : ''}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.callTime}>
          <Text style={[styles.timeText, isMissed && { color: theme.missed }]}>
            {formatTime(item.createdAt)}
          </Text>
          <Ionicons
            name={statusIcon.name as any}
            size={16}
            color={isMissed ? theme.missed : statusIcon.color}
          />
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Calls</Text>
        </View>
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Calls</Text>
      </View>

      <FlatList
        data={calls}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderCallItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="call-outline" size={48} color={theme.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Recent Calls</Text>
            <Text style={styles.emptySub}>
              {errorMsg ? errorMsg : 'Your call history will appear here once you make or receive a call.'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bgApp,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.primary,
    letterSpacing: -0.5,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  callCard: {
    backgroundColor: theme.bgCard,
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: theme.textDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  callInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  callDetails: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.textDark,
  },
  subInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  subText: {
    fontSize: 13,
    color: theme.textMuted,
    fontWeight: '500',
  },
  callTime: {
    alignItems: 'flex-end',
    gap: 6,
  },
  timeText: {
    fontSize: 13,
    color: theme.textMuted,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
  },
  emptyIconBox: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: theme.textDark,
    marginBottom: 8,
  },
  emptySub: {
    fontSize: 15,
    color: theme.textMuted,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
  },
});