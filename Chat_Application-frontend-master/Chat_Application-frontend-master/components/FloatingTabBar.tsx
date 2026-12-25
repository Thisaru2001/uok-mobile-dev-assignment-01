// components/FloatingTabBar.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';

const brandBlue = '#0055CC';
const textMuted = '#6B7A90';

const tabs = [
  { key: 'home',   icon: 'chatbubbles',  label: 'Chats' },
  { key: 'stories',icon: 'aperture',     label: 'Stories' },
  { key: 'calls',  icon: 'call',         label: 'Calls' },
  { key: 'profile',icon: 'person',       label: 'Profile' },
];

export default function FloatingTabBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();           // e.g. "/home" or "/profile"
  const router = useRouter();

  return (
    <View style={[styles.dock, { bottom: Math.max(insets.bottom, 20) }]}>
      {tabs.map((tab) => {
        const isActive = pathname === `/${tab.key}`;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.dockItem}
            onPress={() => router.push(`/${tab.key}` as any)}
            activeOpacity={0.6}
          >
            <View style={[styles.iconBox, isActive && styles.iconBoxActive]}>
              <Ionicons
                name={(isActive ? tab.icon : `${tab.icon}-outline`) as any}
                size={22}
                color={isActive ? brandBlue : textMuted}
              />
            </View>
            {isActive && <Text style={styles.label}>{tab.label}</Text>}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    left: 20,
    right: 20,
    height: 70,
    borderRadius: 35,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 10,
  },
  dockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: {
    backgroundColor: '#E5EFFF',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: brandBlue,
    marginLeft: 6,
  },
});