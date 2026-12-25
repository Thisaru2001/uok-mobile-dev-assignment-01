// app/(tabs)/profile/help.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, StatusBar, Linking, LayoutAnimation, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  primarySoft: '#E5EFFF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
  borderSoft: '#E8EEF5',
};

const FAQ = [
  {
    category: '💬 Messaging',
    items: [
      {
        q: 'How do I send a voice message?',
        a: 'Press and hold the microphone icon in the chat input bar. Release to send, or tap the trash icon to cancel. Tap the checkmark to send the recording.',
      },
      {
        q: 'Can I send images and videos?',
        a: 'Yes! Tap the + icon in any chat to open the media picker. You can choose photos from your gallery, take a photo with your camera, or record a short video.',
      },
      {
        q: 'How do I delete a message?',
        a: 'Long press on any message you sent to open the action menu, then tap "Delete". The message will be removed from the conversation.',
      },
      {
        q: 'What does the double-tick mean?',
        a: 'A single tick (✓) means sent. Double ticks (✓✓) mean delivered. Blue double ticks mean read by the recipient.',
      },
    ],
  },
  {
    category: '👤 Account',
    items: [
      {
        q: 'How do I change my profile picture?',
        a: 'Go to Profile → Edit Profile. Tap your avatar to pick a new photo from your gallery.',
      },
      {
        q: 'How do I change my name?',
        a: 'Go to Profile → Edit Profile and update your first name, then tap Save Changes.',
      },
      {
        q: 'Can I use Hello on multiple devices?',
        a: 'Currently Hello supports one active session per account. Logging in on a new device will end your previous session.',
      },
      {
        q: 'How do I log out?',
        a: 'Go to the Profile tab and scroll down to find the Logout button.',
      },
    ],
  },
  {
    category: '🔒 Privacy & Security',
    items: [
      {
        q: 'Who can see my online status?',
        a: 'By default, your contacts can see your online status. You can turn this off in Profile → Privacy → Show Online Status.',
      },
      {
        q: 'How do I block someone?',
        a: 'Go to Profile → Privacy → Blocked Contacts to manage blocked users.',
      },
      {
        q: 'Are my messages encrypted?',
        a: 'Yes. All messages are transmitted over secure HTTPS connections. We take your privacy seriously.',
      },
    ],
  },
  {
    category: '📖 Stories',
    items: [
      {
        q: 'How long do stories last?',
        a: 'Stories expire automatically after 24 hours.',
      },
      {
        q: 'Who can see my story?',
        a: 'Your story is visible to all Hello users. Use the audience selector when creating a story to limit visibility.',
      },
      {
        q: 'Can I add images to my story?',
        a: 'Yes! When creating a story, tap the photo icon to pick an image from your gallery.',
      },
    ],
  },
];

function FAQItem({ item }: { item: { q: string; a: string } }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={faqStyles.item}>
      <TouchableOpacity
        style={faqStyles.question}
        onPress={() => {
          if (Platform.OS === 'android') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setExpanded(v => !v);
        }}
        activeOpacity={0.7}
      >
        <Text style={faqStyles.questionText}>{item.q}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={theme.textMuted} />
      </TouchableOpacity>
      {expanded && (
        <View style={faqStyles.answer}>
          <Text style={faqStyles.answerText}>{item.a}</Text>
        </View>
      )}
    </View>
  );
}

export default function HelpScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero banner */}
        <View style={styles.heroBanner}>
          <Ionicons name="help-buoy-outline" size={48} color={theme.primary} />
          <Text style={styles.heroTitle}>How can we help?</Text>
          <Text style={styles.heroSub}>Browse FAQs below or contact our support team.</Text>
        </View>

        {/* FAQ sections */}
        {FAQ.map((section) => (
          <View key={section.category} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.category}</Text>
            <View style={styles.card}>
              {section.items.map((item, index) => (
                <React.Fragment key={index}>
                  <FAQItem item={item} />
                  {index < section.items.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        ))}

        {/* Contact support */}
        <Text style={styles.sectionTitle}>📧 Contact Support</Text>
        <TouchableOpacity
          style={styles.contactCard}
          activeOpacity={0.8}
          onPress={() => Linking.openURL('mailto:support@hello-app.com?subject=Help%20Request')}
        >
          <Ionicons name="mail-outline" size={24} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>Email Support</Text>
            <Text style={styles.contactSub}>support@hello-app.com · We reply within 24h</Text>
          </View>
          <Ionicons name="open-outline" size={18} color={theme.textMuted} />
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
  backButton: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: theme.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.textDark },
  placeholder: { width: 36 },
  scrollContent: { paddingBottom: 60, paddingHorizontal: 20 },
  heroBanner: {
    alignItems: 'center', paddingVertical: 28, gap: 10,
    backgroundColor: theme.bgCard, borderRadius: 20, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  heroTitle: { fontSize: 22, fontWeight: '800', color: theme.textDark },
  heroSub: { fontSize: 14, color: theme.textMuted, textAlign: 'center' },
  section: { marginTop: 20 },
  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: theme.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.7,
    marginBottom: 10, marginLeft: 4,
  },
  card: {
    backgroundColor: theme.bgCard, borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  divider: { height: 1, backgroundColor: theme.borderSoft, marginLeft: 16 },
  contactCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.bgCard, borderRadius: 16,
    padding: 16, marginTop: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  contactLabel: { fontSize: 16, fontWeight: '600', color: theme.textDark },
  contactSub: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
});

const faqStyles = StyleSheet.create({
  item: { overflow: 'hidden' },
  question: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, gap: 12,
  },
  questionText: { flex: 1, fontSize: 15, fontWeight: '600', color: theme.textDark },
  answer: { paddingHorizontal: 16, paddingBottom: 14 },
  answerText: { fontSize: 14, color: theme.textMuted, lineHeight: 21 },
});