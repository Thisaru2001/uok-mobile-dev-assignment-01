// app/(tabs)/profile/about.tsx
import React from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, StatusBar, Linking, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import Constants from 'expo-constants';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  primarySoft: '#E5EFFF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  borderSoft: '#E8EEF5',
};

const LINKS = [
  {
    icon: 'globe-outline',
    label: 'Website',
    url: 'https://hello-app.com',
    color: '#007AFF',
    bg: '#E5F4FF',
  },
  {
    icon: 'logo-twitter',
    label: 'Twitter',
    url: 'https://twitter.com/hello_app',
    color: '#1DA1F2',
    bg: '#E8F5FE',
  },
  {
    icon: 'document-text-outline',
    label: 'Terms of Service',
    url: 'https://hello-app.com/terms',
    color: '#FF9500',
    bg: '#FFF3E0',
  },
  {
    icon: 'shield-checkmark-outline',
    label: 'Privacy Policy',
    url: 'https://hello-app.com/privacy',
    color: '#34C759',
    bg: '#E8FFE8',
  },
];

export default function AboutScreen() {
  const version = Application.nativeApplicationVersion || Constants.expoConfig?.version || '1.0.0';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>About</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* App Logo & Version */}
        <View style={styles.hero}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.appName}>Hello</Text>
          <Text style={styles.version}>Version {version}</Text>
          <Text style={styles.description}>
            A modern, fast, and secure messaging application designed to connect you with the people who matter most.
          </Text>
        </View>

        {/* Links */}
        <Text style={styles.sectionTitle}>Links & Legal</Text>
        <View style={styles.card}>
          {LINKS.map((link, index) => (
            <React.Fragment key={link.label}>
              <TouchableOpacity
                style={styles.row}
                activeOpacity={0.7}
                onPress={() => Linking.openURL(link.url)}
              >
                <View style={styles.rowLeft}>
                  <View style={[styles.iconBox, { backgroundColor: link.bg }]}>
                    <Ionicons name={link.icon as any} size={20} color={link.color} />
                  </View>
                  <Text style={styles.rowLabel}>{link.label}</Text>
                </View>
                <Ionicons name="open-outline" size={18} color={theme.textMuted} />
              </TouchableOpacity>
              {index < LINKS.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.copyright}>© {new Date().getFullYear()} Hello Inc.</Text>
          <Text style={styles.copyright}>All rights reserved.</Text>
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

  hero: {
    alignItems: 'center', paddingVertical: 40,
  },
  logoContainer: {
    width: 100, height: 100, borderRadius: 30,
    backgroundColor: theme.bgCard,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
    marginBottom: 20, overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  appName: { fontSize: 28, fontWeight: '800', color: theme.textDark, marginBottom: 4 },
  version: { fontSize: 14, fontWeight: '600', color: theme.primary, marginBottom: 16 },
  description: {
    fontSize: 15, color: theme.textMuted, textAlign: 'center',
    lineHeight: 22, paddingHorizontal: 20,
  },

  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: theme.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.7,
    marginTop: 10, marginBottom: 10, marginLeft: 4,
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
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  divider: { height: 1, backgroundColor: theme.borderSoft, marginLeft: 68 },

  footer: { marginTop: 40, alignItems: 'center', gap: 4 },
  copyright: { fontSize: 12, color: theme.textMuted },
});