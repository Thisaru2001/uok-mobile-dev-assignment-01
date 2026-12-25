import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, getToken } from '../utils/api';

const theme = {
  bgApp: '#F4F7FB',
  bgCard: '#FFFFFF',
  primary: '#0055CC',
  primarySoft: '#E5EFFF',
  textDark: '#0B1527',
  textMuted: '#6B7A90',
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};

const welcomeMessage: Message = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hello! I can help with questions, summaries, writing, and general chat. I can also look up information using web and Wikipedia-style knowledge when available.',
};

export default function AiChatScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    fetchAiHistory();
  }, []);

  useEffect(() => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
  }, [messages]);

  const fetchAiHistory = async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/ai/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load AI history');
      const data = await res.json();
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        setMessages(data.messages.map((msg: any) => ({
          id: String(msg.id),
          role: msg.role,
          content: msg.content,
        })));
      } else {
        setMessages([welcomeMessage]);
      }
    } catch (err) {
      console.error('Load AI history error:', err);
      setMessages([welcomeMessage]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setInput('');

    let latestConversation: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    const userMessage: Message = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    setMessages((prev) => {
      const next = [...prev, userMessage];
      latestConversation = next.slice(-8).map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
      return next;
    });

    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: trimmed,
          conversation: latestConversation,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || 'AI request failed');
      }

      const assistantMessage: Message = {
        id: `${Date.now()}-ai`,
        role: 'assistant',
        content: data.reply || 'No answer returned.',
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not contact AI');
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.messageRow, isUser ? styles.messageRowRight : styles.messageRowLeft]}>
        <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
          <Text style={[styles.messageText, isUser ? styles.userText : styles.aiText]}>{item.content}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={theme.textDark} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>AI Assistant</Text>
          <Text style={styles.headerSubtitle}>Text chat • Groq</Text>
        </View>
      </View>

      {loadingHistory ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Ask the AI anything..."
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity style={styles.sendButton} onPress={sendMessage} disabled={sending}>
            {sending ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.bgCard },
  backButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft, marginRight: 10 },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.textDark },
  headerSubtitle: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
  list: { padding: 16, paddingBottom: 24 },
  messageRow: { flexDirection: 'row', marginBottom: 10 },
  messageRowLeft: { justifyContent: 'flex-start' },
  messageRowRight: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '85%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  userBubble: { backgroundColor: theme.primary, borderBottomRightRadius: 4 },
  aiBubble: { backgroundColor: theme.bgCard, borderBottomLeftRadius: 4 },
  messageText: { fontSize: 14, lineHeight: 20 },
  userText: { color: '#fff' },
  aiText: { color: theme.textDark },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, backgroundColor: theme.bgCard, borderTopWidth: 1, borderTopColor: '#e7ebf2' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.bgApp, color: theme.textDark, marginRight: 8 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
