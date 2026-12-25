// app/chat/[chatId].tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { Audio, ResizeMode, Video } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Clipboard,
  Dimensions,
  FlatList,
  Image,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_URL, getToken, getUserId } from "../../utils/api";

const { width, height } = Dimensions.get("window");

// ---------- Theme ----------
const lightTheme = {
  bg: "#F0F4FF",
  headerGradientStart: "#007AFF",
  headerGradientEnd: "#0055CC",
  textDark: "#0A2540",
  textMuted: "#6B7A90",
  myBubbleGradient: ["#E3F2FD", "#D0E1FD"],
  myBubbleText: "#0A2540",
  otherBubbleBg: "#FFFFFF",
  otherBubbleText: "#0A2540",
  inputBg: "#FFFFFF",
  inputBorder: "#E2E8F0",
  attachIconColor: "#007AFF",
  micIconBg: "#E5EFFF",
  micIconColor: "#007AFF",
  sendButtonColor: "#007AFF",
  placeholderText: "#8E8E93",
  wallpaperOverlay: "rgba(240, 244, 255, 0.85)",
  dateSeparatorBg: "rgba(0,0,0,0.08)",
  dateText: "#6B7A90",
  onlineColor: "#4CD964",
  reactionBg: "#F4F7FA",
  primary: "#007AFF",
  primarySoft: "#E5EFFF",
};

const darkTheme = {
  bg: "#0A0D14",
  headerGradientStart: "#1A1C2B",
  headerGradientEnd: "#12141F",
  textDark: "#FFFFFF",
  textMuted: "#8E8E93",
  myBubbleGradient: ["#1C2A3A", "#2D3A4F"], // Soft dark blue in dark mode
  myBubbleText: "#FFFFFF",
  otherBubbleBg: "#1C1C1E",
  otherBubbleText: "#FFFFFF",
  inputBg: "#1C1C1E",
  inputBorder: "#333",
  attachIconColor: "#007AFF",
  micIconBg: "#333",
  micIconColor: "#007AFF",
  sendButtonColor: "#007AFF",
  placeholderText: "#666",
  wallpaperOverlay: "rgba(0,0,0,0.7)",
  dateSeparatorBg: "rgba(255,255,255,0.1)",
  dateText: "#8E8E93",
  onlineColor: "#4CD964",
  reactionBg: "#2C2C2E",
  primary: "#0A84FF",
  primarySoft: "#1C2A3A",
};

const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡"];
const AI_CHAT_HISTORY_PREFIX = "ai-chat-history";
const AI_AVATAR_STORAGE_KEY = "ai-chat-avatar";
const AI_AVATAR_FALLBACK = "https://ui-avatars.com/api/?name=AI&background=0A84FF&color=fff";

const resolveAvatarUri = (value?: string | null) => {
  if (!value) return AI_AVATAR_FALLBACK;
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("file://")) {
    return value;
  }
  return `${API_URL}${value.startsWith("/") ? value : `/${value}`}`;
};

const POPULAR_EMOJIS = [
  "😀",
  "😃",
  "😄",
  "😁",
  "😆",
  "😅",
  "😂",
  "🤣",
  "😊",
  "😇",
  "🙂",
  "🙃",
  "😉",
  "😌",
  "😍",
  "🥰",
  "😘",
  "😗",
  "😙",
  "😚",
  "😋",
  "😛",
  "😝",
  "😜",
  "🤪",
  "🤨",
  "🧐",
  "😎",
  "🤩",
  "🥳",
  "😏",
  "😒",
  "😞",
  "😔",
  "😟",
  "😕",
  "🙁",
  "☹️",
  "😣",
  "😖",
  "😫",
  "😩",
  "🥺",
  "😢",
  "😭",
  "😤",
  "😠",
  "😡",
  "🤬",
  "🤯",
  "👋",
  "👍",
  "👎",
  "👊",
  "👌",
  "✌️",
  "💪",
  "🙏",
  "❤️",
  "🔥",
];

const DateSeparator = ({ date, theme }: { date: string; theme: any }) => {
  let display = date;
  const today = new Date();
  const messageDate = new Date(date);
  const diff = Math.floor(
    (today.getTime() - messageDate.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diff === 0) display = "Today";
  else if (diff === 1) display = "Yesterday";
  else if (messageDate.getFullYear() === today.getFullYear()) {
    display = messageDate.toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
  }
  return (
    <View style={styles.dateSeparator}>
      <View
        style={[styles.dateBubble, { backgroundColor: theme.dateSeparatorBg }]}
      >
        <Text style={[styles.dateText, { color: theme.dateText }]}>
          {display}
        </Text>
      </View>
    </View>
  );
};

const TypingIndicator = ({ theme }: { theme: any }) => {
  const [dots] = useState([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]);
  useEffect(() => {
    const animations = dots.map((dot, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 200),
          Animated.timing(dot, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, []);
  return (
    <View style={styles.typingRow}>
      <View
        style={[styles.typingBubble, { backgroundColor: theme.primarySoft }]}
      >
        {dots.map((dot, i) => (
          <Animated.View
            key={i}
            style={[
              styles.typingDot,
              { opacity: dot, backgroundColor: theme.primary },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

// ---------- Main Component ----------
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const theme = colorScheme === "dark" ? darkTheme : lightTheme;

  const { chatId, name, avatar, avatarEmoji, initials, otherUserId, isGroup } =
    useLocalSearchParams<{
      chatId: string;
      name?: string;
      avatar?: string;
      avatarEmoji?: string;
      initials?: string;
      otherUserId?: string;
      isGroup?: string;
    }>();

  const isAiChat = typeof chatId === "string" && chatId.startsWith("ai-");
  const aiWelcomeMessage = useMemo(
    () => ({
      id: "ai-welcome",
      sender_id: 0,
      role: "assistant",
      message:
        "Hello! I can help with questions, summaries, writing, and general chat. I’m ready whenever you are.",
      sent_at: new Date().toISOString(),
      message_type: "text",
    }),
    [],
  );

  const [messages, setMessages] = useState<any[]>(() =>
    isAiChat ? [aiWelcomeMessage] : [],
  );
  const [loading, setLoading] = useState(true);
  const [groupAvatar, setGroupAvatar] = useState<string | null>(
    typeof avatar === "string" && avatar ? avatar : null,
  );

  const [aiAvatarUri, setAiAvatarUri] = useState<string | null>(
    typeof avatar === "string" && avatar ? avatar : null,
  );
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const userIdRef = useRef<string | null>(null);
  const sendAnim = useRef(new Animated.Value(1)).current;
  const ws = useRef<WebSocket | null>(null);
  const aiAbortControllerRef = useRef<AbortController | null>(null);
  const isMounted = useRef(true);
  const typingTimeoutRef = useRef<any>(null);

  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [editedText, setEditedText] = useState("");
  const [reactionPickerVisible, setReactionPickerVisible] = useState(false);
  const [emojiModalVisible, setEmojiModalVisible] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Array<number | string>>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);

  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const recordInterval = useRef<any>(null);

  // Search
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Media picker sheet
  const [mediaPickerVisible, setMediaPickerVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  const pickAiAvatar = async () => {
    if (!isAiChat) return;

    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Allow access to your photos to change the AI profile image.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.85,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        const nextUri = result.assets[0].uri;
        setAiAvatarUri(nextUri);
        await AsyncStorage.setItem(AI_AVATAR_STORAGE_KEY, nextUri);
        Alert.alert("Success", "AI profile image updated.");
      }
    } catch (err) {
      console.error("Pick AI avatar error:", err);
      Alert.alert("Error", "Could not change the AI profile image.");
    }
  };

  useEffect(() => {
    if (!isAiChat) return;

    const loadStoredAiAvatar = async () => {
      try {
        const stored = await AsyncStorage.getItem(AI_AVATAR_STORAGE_KEY);
        if (stored) {
          setAiAvatarUri(stored);
        } else if (typeof avatar === "string" && avatar) {
          setAiAvatarUri(avatar);
        }
      } catch (err) {
        console.error("Load AI avatar error:", err);
      }
    };

    loadStoredAiAvatar();
  }, [isAiChat, avatar]);

  useEffect(() => {
    if (isGroup !== "true" || !chatId) return;

    const loadGroupAvatar = async () => {
      if (groupAvatar) return;
      try {
        const token = await getToken();
        const res = await fetch(`${API_URL}/chat/${chatId}/group-info`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const nextAvatar = data?.groupInfo?.profile_image_url
            ? `${API_URL}${data.groupInfo.profile_image_url}`
            : null;
          setGroupAvatar(nextAvatar);
        }
      } catch (err) {
        console.error("Load group avatar error:", err);
      }
    };

    loadGroupAvatar();
  }, [chatId, isGroup, groupAvatar]);

  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvt, (e) => {
      setIsKeyboardVisible(true);
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });

    const hideSub = Keyboard.addListener(hideEvt, () => {
      setIsKeyboardVisible(false);
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const startRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission denied",
          "Voice recording permission is required to send voice messages.",
        );
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      console.log("Starting recording..");
      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(newRecording);
      setIsRecording(true);
      setRecordDuration(0);

      recordInterval.current = setInterval(() => {
        setRecordDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Failed to start recording", err);
      Alert.alert("Error", "Failed to start recording");
    }
  };

  const stopAndSendRecording = async () => {
    if (!recording) return;

    console.log("Stopping recording..");
    setIsRecording(false);
    if (recordInterval.current) clearInterval(recordInterval.current);

    // Capture ref before clearing state
    const currentRecording = recording;
    setRecording(null);

    try {
      await currentRecording.stopAndUnloadAsync();
      const uri = currentRecording.getURI();
      console.log("Recording stopped and stored at", uri);

      if (!uri) {
        Alert.alert("Error", "Recording URI not found");
        return;
      }

      // ✅ Wait for OS to finish flushing the file to disk
      await new Promise((resolve) => setTimeout(resolve, 500));

      setSending(true);
      const token = await getToken();

      // ✅ Retry upload up to 3 times on network failure
      let uploadData: any = null;
      let lastError: any = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          console.log(`Upload attempt ${attempt}...`);
          const formData = new FormData();
          formData.append("media", {
            uri,
            name: "voice.m4a",
            type: "audio/mp4",
          } as any);

          const uploadRes = await fetch(`${API_URL}/chat/upload-media`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });

          if (!uploadRes.ok) {
            const errText = await uploadRes.text();
            throw new Error(`Upload failed (${uploadRes.status}): ${errText}`);
          }

          uploadData = await uploadRes.json();
          console.log("Upload successful:", uploadData.url);
          break; // success, exit retry loop
        } catch (err) {
          lastError = err;
          console.warn(`Upload attempt ${attempt} failed:`, err);
          if (attempt < 3) {
            // Wait before retrying
            await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
          }
        }
      }

      if (!uploadData) {
        throw lastError || new Error("Upload failed after 3 attempts");
      }

      // Send voice message
      const msgRes = await fetch(`${API_URL}/chat/${chatId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: uploadData.url,
          messageType: "voice",
        }),
      });

      if (!msgRes.ok) throw new Error("Failed to send voice message");
      const msgData = await msgRes.json();
      setMessages((prev) => [...prev, msgData.message]);
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (err: any) {
      console.error("Voice send error:", err);
      Alert.alert("Error", err?.message || "Could not send voice message");
    } finally {
      setSending(false);
    }
  };

  const cancelRecording = async () => {
    if (!recording) return;
    setIsRecording(false);
    if (recordInterval.current) clearInterval(recordInterval.current);
    try {
      await recording.stopAndUnloadAsync();
      setRecording(null);
    } catch (err) {
      console.error("Error cancelling recording", err);
    }
  };

  useEffect(() => {
    if (isAiChat || !otherUserId) return;
    const fetchPresence = async () => {
      try {
        const token = await getToken();
        const res = await fetch(`${API_URL}/presence/${otherUserId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setIsOnline(data.status === "online");
          setLastSeen(data.lastSeen);
        }
      } catch (err) {
        console.error("Presence fetch error:", err);
      }
    };
    fetchPresence();
    // Refresh presence status every 15 seconds
    const interval = setInterval(fetchPresence, 15000);
    return () => clearInterval(interval);
  }, [isAiChat, otherUserId]);

  const markAsRead = useCallback(async () => {
    if (!chatId) return;
    try {
      const token = await getToken();
      await fetch(`${API_URL}/chat/${chatId}/read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error("Mark as read error:", err);
    }
  }, [chatId]);

  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated });
    });
  }, []);

  const uploadAndSendMedia = async (uri: string, isVideo: boolean) => {
    const token = await getToken();
    const formData = new FormData();
    const ext = isVideo ? "mp4" : "jpg";
    const mime = isVideo ? "video/mp4" : "image/jpeg";
    formData.append("media", { uri, name: `media.${ext}`, type: mime } as any);
    try {
      const res = await fetch(`${API_URL}/chat/upload-media`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed to upload media");
      const msgRes = await fetch(`${API_URL}/chat/${chatId}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: data.url,
          messageType: isVideo ? "video" : "image",
        }),
      });
      if (!msgRes.ok) throw new Error("Failed to send");
      const msgData = await msgRes.json();
      setMessages((prev) => [...prev, msgData.message]);
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Could not send media");
    }
  };

  const pickFromGallery = async () => {
    setMediaPickerVisible(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission required",
        "Allow access to your photos to send media.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    await uploadAndSendMedia(asset.uri, asset.type === "video");
  };

  const takePhoto = async () => {
    setMediaPickerVisible(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Allow camera access to take photos.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    await uploadAndSendMedia(result.assets[0].uri, false);
  };

  const recordVideo = async () => {
    setMediaPickerVisible(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission required",
        "Allow camera access to record video.",
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["videos"],
      allowsEditing: false,
      videoMaxDuration: 60,
    });
    if (result.canceled || !result.assets[0]) return;
    await uploadAndSendMedia(result.assets[0].uri, true);
  };

  const fetchMessages = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/${chatId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load messages");
      const data = await res.json();
      const sorted = (data.messages || []).sort(
        (a: any, b: any) =>
          new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime(),
      );
      setMessages(sorted);
      setTimeout(() => {
        markAsRead();
        scrollToBottom(false);
      }, 400);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [chatId, markAsRead]);

  const saveAiChatHistory = useCallback(async (nextMessages: any[]) => {
    if (!isAiChat || !chatId) return;
    try {
      const storageKey = `${AI_CHAT_HISTORY_PREFIX}:${chatId}`;
      if (nextMessages.length === 0 || (nextMessages.length === 1 && nextMessages[0]?.id === aiWelcomeMessage.id)) {
        await AsyncStorage.removeItem(storageKey);
      } else {
        await AsyncStorage.setItem(storageKey, JSON.stringify(nextMessages));
      }
    } catch (err) {
      console.error("Save AI chat history error:", err);
    }
  }, [aiWelcomeMessage.id, chatId, isAiChat]);

  const loadAiChatHistory = useCallback(async () => {
    if (!isAiChat || !chatId) return;
    try {
      const storageKey = `${AI_CHAT_HISTORY_PREFIX}:${chatId}`;
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          setHistoryReady(true);
          setLoading(false);
          setTimeout(() => scrollToBottom(false), 300);
          return;
        }
      }
      setMessages([aiWelcomeMessage]);
    } catch (err) {
      console.error("Load AI chat history error:", err);
      setMessages([aiWelcomeMessage]);
    } finally {
      setHistoryReady(true);
      setLoading(false);
    }
  }, [aiWelcomeMessage, chatId, isAiChat]);

  useEffect(() => {
    if (isAiChat) {
      loadAiChatHistory();
      getUserId().then((uid) => {
        if (uid) userIdRef.current = uid;
      });
      return;
    }

    fetchMessages();
    getUserId().then((uid) => {
      if (uid) userIdRef.current = uid;
    });
  }, [fetchMessages, isAiChat, loadAiChatHistory]);

  useEffect(() => {
    if (!isAiChat || !historyReady || !chatId) return;
    saveAiChatHistory(messages);
  }, [chatId, historyReady, isAiChat, messages, saveAiChatHistory]);

  useEffect(() => {
    if (!loading && messages.length > 0) {
      const timer = setTimeout(() => scrollToBottom(false), 250);
      return () => clearTimeout(timer);
    }
  }, [loading, messages.length, scrollToBottom]);

  useEffect(() => {
    if (isAiChat) return;

    let socket: WebSocket | null = null;
    const connectSocket = async () => {
      const token = await getToken();
      if (!token) return;
      const wsUrl = API_URL.replace(/^http/, "ws");
      socket = new WebSocket(wsUrl);
      ws.current = socket;

      socket.onopen = async () => {
        console.log("WebSocket connected");
        socket?.send(JSON.stringify({ type: "auth", token }));
      };

      socket.onmessage = (event) => {
        if (!isMounted.current) return;
        try {
          const msg = JSON.parse(event.data);

              if (
            msg.type === "chat:message" &&
            msg.data?.chat_id === Number(chatId)
          ) {
            setMessages((prev) =>
              prev.some((m) => m.id === msg.data.id)
                ? prev
                : [...prev, msg.data],
            );
            setTimeout(
              () => flatListRef.current?.scrollToEnd({ animated: true }),
              100,
            );
            markAsRead();
          }

          if (msg.type === "typing:start" || msg.type === "typing:stop") {
            if (
              msg.data.chatId === Number(chatId) &&
              msg.data.userId !== Number(userIdRef.current)
            ) {
              setIsTyping(msg.type === "typing:start");
            }
          }

          if (msg.type === "message:status") {
            const { messageId, status } = msg.data;
            setMessages((prev) =>
              prev.map((m) => (m.id === messageId ? { ...m, status } : m)),
            );
          }

          if (msg.type === "message:deleted" && msg.data?.chatId === Number(chatId)) {
            const ids = msg.data.messageIds || [msg.data.messageId];
            setMessages((prev) => prev.filter((m) => !ids.includes(m.id)));
          }

          if (msg.type === "message:reaction" && msg.data?.chatId === Number(chatId)) {
            const { messageId, userId, reaction, removed } = msg.data;
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== messageId) return m;
                const existing = m.reactions || [];
                const idx = existing.findIndex(
                  (r: any) => r.userId === Number(userId) && r.reaction === reaction,
                );
                return {
                  ...m,
                  reactions:
                    removed
                      ? existing.filter((_: any, i: number) => i !== idx)
                      : idx >= 0
                        ? existing
                        : [...existing, { userId: Number(userId), reaction }],
                };
              }),
            );
          }
        } catch (err) {
          console.error("WebSocket message error:", err);
        }
      };

      socket.onerror = (e) => console.error("WebSocket error", e);
      socket.onclose = (e) => console.log("WebSocket closed", e.code, e.reason);
    };
    connectSocket();
    return () => {
      isMounted.current = false;
      if (ws.current) {
        ws.current.close();
        ws.current = null;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (recordInterval.current) clearInterval(recordInterval.current);
    };
  }, [chatId, markAsRead]);

  const sendTypingEvent = (isTypingNow: boolean) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(
        JSON.stringify({
          type: isTypingNow ? "typing:start" : "typing:stop",
          chatId: Number(chatId),
        }),
      );
    }
  };

  const handleInputChange = (text: string) => {
    setInputText(text);
    if (!isAiChat) {
      sendTypingEvent(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => sendTypingEvent(false), 2000);
    }
  };

  const stopGeneration = useCallback(() => {
    if (aiAbortControllerRef.current) {
      aiAbortControllerRef.current.abort();
      aiAbortControllerRef.current = null;
    }
    setIsTyping(false);
    setSending(false);
  }, []);

  const sendMessage = async () => {
    const text = inputText.trim();
    if (!text || sending) return;

    const currentUserId = userIdRef.current || (await getUserId());
    if (currentUserId) userIdRef.current = currentUserId;

    const userMessage = {
      id: Date.now().toString(),
      sender_id: Number(currentUserId) || 0,
      role: "user",
      message: text,
      sent_at: new Date().toISOString(),
      message_type: "text",
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInputText("");
    setSending(true);

    if (!isAiChat) {
      sendTypingEvent(false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      Animated.sequence([
        Animated.spring(sendAnim, { toValue: 0.8, useNativeDriver: true }),
        Animated.spring(sendAnim, { toValue: 1, useNativeDriver: true }),
      ]).start();
    }

    try {
      const token = await getToken();

      if (isAiChat) {
        setIsTyping(true);
        const controller = new AbortController();
        aiAbortControllerRef.current = controller;

        try {
          const res = await fetch(`${API_URL}/ai/chat`, {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              message: text,
              conversation: nextMessages.slice(-8).map((msg: any) => ({
                role: msg.role || (msg.sender_id && msg.sender_id.toString() === currentUserId ? "user" : "assistant"),
                content: msg.message,
              })),
            }),
          });

          const data = await res.json();
          if (!res.ok) {
            const errorMessage = data?.msg || data?.error || "Failed to contact AI";
            const displayMessage = errorMessage.toLowerCase().includes("rate-limited")
              ? "AI is temporarily rate-limited. Please try again in a few moments."
              : errorMessage;
            Alert.alert("AI Error", displayMessage);
            return;
          }

          const assistantMessage = {
            id: `${Date.now()}-ai`,
            sender_id: 0,
            role: "assistant",
            message: data.reply || "No answer returned.",
            sent_at: new Date().toISOString(),
            message_type: "text",
          };

          setMessages((prev) => [...prev, assistantMessage]);
        } catch (err: any) {
          if (err?.name === "AbortError") {
            console.log("AI generation stopped by user");
          } else {
            console.error(err);
            const errorMessage = typeof err?.message === "string" && err.message.trim()
              ? err.message
              : "Could not contact AI";
            Alert.alert("Error", errorMessage);
          }
        }
      } else {
        const res = await fetch(`${API_URL}/chat/${chatId}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: text }),
        });
        if (!res.ok) throw new Error("Failed to send");
        const data = await res.json();
        setMessages((prev) => [...prev, data.message]);
      }

      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (err) {
      if ((err as any)?.name !== "AbortError") {
        console.error(err);
        const errorMessage = typeof err?.message === "string" && err.message.trim()
          ? err.message
          : isAiChat
            ? "Could not contact AI"
            : "Failed to send";
        Alert.alert("Error", errorMessage);
      }
    } finally {
      if (aiAbortControllerRef.current) {
        aiAbortControllerRef.current = null;
      }
      setIsTyping(false);
      setSending(false);
    }
  };

  const handleEditSave = async () => {
    if (!editingMessageId || !editedText.trim()) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/messages/${editingMessageId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: editedText.trim() }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === editingMessageId
              ? {
                  ...m,
                  message: editedText.trim(),
                  edited_at: new Date().toISOString(),
                }
              : m,
          ),
        );
      } else {
        Alert.alert("Error", "Could not edit message");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setEditingMessageId(null);
      setEditedText("");
    }
  };

  const clearSelection = () => {
    setSelectionMode(false);
    setSelectedMessageIds([]);
  };

  const handleClearChat = () => {
    if (!isAiChat) return;
    Alert.alert("Clear chat", "Delete this AI chat history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          setMessages([aiWelcomeMessage]);
          await AsyncStorage.removeItem(`${AI_CHAT_HISTORY_PREFIX}:${chatId}`);
          clearSelection();
        },
      },
    ]);
  };

  const deleteMessages = async (messageIds: Array<number | string>) => {
    if (!messageIds.length) return;

    setIsDeleting(true);
    try {
      if (isAiChat) {
        setMessages((prev) => {
          const nextMessages = prev.filter((m) => !messageIds.includes(m.id));
          const finalMessages = nextMessages.length > 0 ? nextMessages : [aiWelcomeMessage];
          saveAiChatHistory(finalMessages);
          return finalMessages;
        });
        clearSelection();
        return;
      }

      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/messages/delete-bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageIds }),
      });

      if (!res.ok) {
        throw new Error("Could not delete message");
      }

      setMessages((prev) => prev.filter((m) => !messageIds.includes(m.id)));
      clearSelection();
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Could not delete message");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteMessage = (messageId: number | string) => {
    Alert.alert("Delete message", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteMessages([messageId]),
      },
    ]);
  };

  const toggleMessageSelection = (message: any) => {
    if (!message) return;
    const isOwnMessage = message.sender_id?.toString() === userIdRef.current;
    if (!isAiChat && !isOwnMessage) return;

    setSelectionMode(true);
    setSelectedMessageIds((prev) =>
      prev.includes(message.id)
        ? prev.filter((id) => id !== message.id)
        : [...prev, message.id],
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedMessageIds.length) return;
    Alert.alert(
      "Delete selected messages",
      `Delete ${selectedMessageIds.length} selected message(s)?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteMessages(selectedMessageIds),
        },
      ],
    );
  };

  const handleReact = async (messageId: number, emoji: string) => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/chat/messages/${messageId}/react`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reaction: emoji }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id === messageId) {
              const existing = m.reactions || [];
              const idx = existing.findIndex(
                (r: any) =>
                  r.userId === Number(userIdRef.current) &&
                  r.reaction === emoji,
              );
              return {
                ...m,
                reactions:
                  idx >= 0
                    ? existing.filter((_: any, i: number) => i !== idx)
                    : [
                        ...existing,
                        { userId: Number(userIdRef.current), reaction: emoji },
                      ],
              };
            }
            return m;
          }),
        );
      }
      setReactionPickerVisible(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLongPress = (message: any) => {
    setSelectedMessage(message);
    setActionSheetVisible(true);
  };

  const groupedMessages = useMemo(() => {
    const sections: { date: string; data: any[] }[] = [];
    messages
      .filter((m) => !m.deleted_at)
      .forEach((msg) => {
        const dateStr = new Date(msg.sent_at).toDateString();
        const lastSection = sections[sections.length - 1];
        if (lastSection && lastSection.date === dateStr) {
          lastSection.data.push(msg);
        } else {
          sections.push({ date: dateStr, data: [msg] });
        }
      });
    return sections;
  }, [messages]);

  const renderItem = useCallback(
    ({ item }: { item: { date: string; data: any[] } }) => (
      <View>
        <DateSeparator date={item.date} theme={theme} />
        {item.data.map((msg) => (
          <View key={msg.id}>
            {editingMessageId === msg.id ? (
              <View style={styles.editContainer}>
                <TextInput
                  style={styles.editInput}
                  value={editedText}
                  onChangeText={setEditedText}
                  multiline
                  autoFocus
                />
                <View style={styles.editButtons}>
                  <TouchableOpacity
                    onPress={() => setEditingMessageId(null)}
                    style={styles.editCancelButton}
                  >
                    <Ionicons name="close" size={20} color={theme.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleEditSave}
                    style={styles.editSaveButton}
                  >
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={theme.primary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  if (selectionMode) {
                    toggleMessageSelection(msg);
                  }
                }}
                onLongPress={() => {
                  if (selectionMode) {
                    toggleMessageSelection(msg);
                  } else {
                    handleLongPress(msg);
                  }
                }}
              >
                <MessageBubble
                  message={msg}
                  theme={theme}
                  isMine={msg.sender_id.toString() === userIdRef.current}
                  avatar={isAiChat ? (aiAvatarUri || avatar || "") : avatar}
                  initials={initials}
                  isGroup={isGroup === "true"}
                  isAiChat={isAiChat}
                  onImagePress={(url: string) => setSelectedImageUrl(url)}
                  onLongPress={() => handleLongPress(msg)}
                />
              </Pressable>
            )}
            {msg.reactions && msg.reactions.length > 0 && (
              <View
                style={[
                  styles.reactionBar,
                  msg.sender_id.toString() === userIdRef.current
                    ? { alignSelf: "flex-end", marginRight: 12 }
                    : { alignSelf: "flex-start", marginLeft: 44 },
                ]}
              >
                {msg.reactions.map((r: any, idx: number) => (
                  <Text key={idx} style={styles.reactionEmoji}>
                    {r.reaction}
                  </Text>
                ))}
              </View>
            )}
          </View>
        ))}
      </View>
    ),
    [theme, avatar, initials, userIdRef.current, editingMessageId, editedText, selectionMode, selectedMessageIds, aiAvatarUri, isAiChat, resolveAvatarUri],
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.headerGradientStart} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      <LinearGradient
        colors={[theme.headerGradientStart, theme.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 6 }]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Pressable
          style={styles.headerUser}
          onPress={() => {
            if (isAiChat) {
              pickAiAvatar();
              return;
            }
            if (isGroup === "true") {
              router.push({
                pathname: "/group-info",
                params: { chatId, name },
              } as any);
            }
          }}
        >
          <View style={styles.avatarWrapper}>
            {isGroup === "true" ? (
              groupAvatar ? (
                <Image
                  source={{ uri: groupAvatar.startsWith("http") ? groupAvatar : `${API_URL}${groupAvatar}` }}
                  style={styles.headerAvatar}
                />
              ) : (
                <View
                  style={[
                    styles.headerAvatarPlaceholder,
                    { backgroundColor: "rgba(255,255,255,0.2)" },
                  ]}
                >
                  <Ionicons name="people" size={24} color="#FFF" />
                </View>
              )
            ) : avatar || isAiChat ? (
              <Image
                source={{
                  uri: isAiChat
                    ? resolveAvatarUri(aiAvatarUri)
                    : resolveAvatarUri(avatar),
                }}
                style={styles.headerAvatar}
              />
            ) : (
              <View
                style={[
                  styles.headerAvatarPlaceholder,
                  { backgroundColor: "rgba(255,255,255,0.2)" },
                ]}
              >
                <Text style={styles.headerInitials}>{initials || "?"}</Text>
              </View>
            )}
            {isGroup !== "true" && !isAiChat && (
              <View
                style={[
                  styles.onlineDot,
                  { backgroundColor: isOnline ? theme.onlineColor : "#8E8E93" },
                ]}
              />
            )}
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {name || (isGroup === "true" ? "Group Chat" : "Chat")}
            </Text>
            {isGroup !== "true" && !isAiChat && (
              <Text style={styles.headerStatus}>
                {isOnline
                  ? "online"
                  : (() => {
                      if (!lastSeen) return "offline";
                      try {
                        const date = new Date(lastSeen);
                        const now = new Date();
                        const diffMs = now.getTime() - date.getTime();
                        const diffDays = Math.floor(
                          diffMs / (1000 * 60 * 60 * 24),
                        );
                        const timeStr = date.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        if (diffDays === 0)
                          return `last seen today at ${timeStr}`;
                        if (diffDays === 1)
                          return `last seen yesterday at ${timeStr}`;
                        const dateStr = date.toLocaleDateString([], {
                          day: "2-digit",
                          month: "2-digit",
                        });
                        return `last seen ${dateStr} at ${timeStr}`;
                      } catch {
                        return "offline";
                      }
                    })()}
              </Text>
            )}
          </View>
        </Pressable>
        <View style={styles.headerActions}>
          {isAiChat && (
            <TouchableOpacity style={styles.headerIcon} onPress={handleClearChat}>
              <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.headerIcon}
            onPress={() => setSearchVisible((v) => !v)}
          >
            <Ionicons name="search-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Inline search bar */}
      {searchVisible && (
        <View
          style={[
            styles.searchBar,
            { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
          ]}
        >
          <Ionicons
            name="search"
            size={18}
            color={theme.textMuted}
            style={{ marginRight: 8 }}
          />
          <TextInput
            style={[styles.searchInput, { color: theme.textDark }]}
            placeholder="Search messages..."
            placeholderTextColor={theme.placeholderText}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => {
              setSearchVisible(false);
              setSearchQuery("");
            }}
            style={{ marginLeft: 8 }}
          >
            <Text
              style={{ color: theme.primary, fontWeight: "600", fontSize: 14 }}
            >
              Done
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <ImageBackground
          source={require("../../assets/images/wallpaper.png")}
          style={styles.chatArea}
          resizeMode="cover"
        >
          <View
            style={[
              styles.wallpaperOverlay,
              { backgroundColor: theme.wallpaperOverlay },
            ]}
          >
            <FlatList
              ref={flatListRef}
              data={
                searchQuery.trim()
                  ? groupedMessages
                      .map((group) => ({
                        ...group,
                        messages: group.data.filter((m: any) =>
                          m.message
                            ?.toLowerCase()
                            .includes(searchQuery.toLowerCase()),
                        ),
                      }))
                      .filter((group) => group.messages.length > 0)
                  : groupedMessages
              }
              keyExtractor={(item) => item.date}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
              onContentSizeChange={() =>
                flatListRef.current?.scrollToEnd({ animated: false })
              }
              onLayout={() =>
                flatListRef.current?.scrollToEnd({ animated: false })
              }
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            />
            {isTyping && <TypingIndicator theme={theme} />}
          </View>
        </ImageBackground>

        <View
          style={{
            backgroundColor: theme.bg,
            paddingBottom:
              Platform.OS === "android"
                ? isKeyboardVisible
                  ? keyboardHeight
                  : insets.bottom
                : isKeyboardVisible
                  ? 0
                  : insets.bottom,
          }}
        >
          {selectionMode && (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: theme.inputBg,
                borderTopWidth: 1,
                borderColor: theme.inputBorder,
              }}
            >
              <Text style={{ color: theme.textDark, fontWeight: "600" }}>
                {selectedMessageIds.length} selected
              </Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={clearSelection}>
                  <Text style={{ color: theme.primary, fontWeight: "600" }}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleDeleteSelected} disabled={isDeleting}>
                  <Text style={{ color: "#FF3B30", fontWeight: "700" }}>
                    {isDeleting ? "Deleting..." : "Delete"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          <View
            style={[
              styles.inputBar,
              {
                paddingBottom: 8,
                backgroundColor: theme.inputBg,
                borderColor: theme.inputBorder,
              },
            ]}
          >
            {isAiChat ? (
              <>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor:
                        colorScheme === "dark" ? "#2C2C2E" : "#F4F7FA",
                      color: theme.textDark,
                    },
                  ]}
                  placeholder="Message"
                  placeholderTextColor={theme.placeholderText}
                  value={inputText}
                  onChangeText={handleInputChange}
                  multiline
                  maxLength={500}
                />
                {isTyping || sending ? (
                  <Animated.View style={{ transform: [{ scale: sendAnim }] }}>
                    <TouchableOpacity
                      style={styles.stopButton}
                      onPress={stopGeneration}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="stop-circle" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                  </Animated.View>
                ) : inputText.trim().length > 0 ? (
                  <Animated.View style={{ transform: [{ scale: sendAnim }] }}>
                    <TouchableOpacity
                      style={[
                        styles.sendButton,
                        { backgroundColor: theme.sendButtonColor },
                      ]}
                      onPress={sendMessage}
                      disabled={sending}
                    >
                      <Ionicons name="send" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                  </Animated.View>
                ) : null}
              </>
            ) : isRecording ? (
              <View style={styles.recordingRow}>
                <View style={styles.recordingIndicator}>
                  <View style={styles.recordingDot} />
                  <Text
                    style={[styles.recordingText, { color: theme.textDark }]}
                  >
                    Recording: {recordDuration}s
                  </Text>
                </View>
                <View style={styles.recordingActions}>
                  <TouchableOpacity
                    onPress={cancelRecording}
                    style={styles.recordingCancelBtn}
                  >
                    <Ionicons name="trash-outline" size={24} color="red" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={stopAndSendRecording}
                    style={styles.recordingSendBtn}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={32}
                      color={theme.sendButtonColor}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => setEmojiModalVisible(true)}
                >
                  <Ionicons
                    name="happy-outline"
                    size={28}
                    color={theme.attachIconColor}
                  />
                </TouchableOpacity>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      backgroundColor:
                        colorScheme === "dark" ? "#2C2C2E" : "#F4F7FA",
                      color: theme.textDark,
                    },
                  ]}
                  placeholder="Message"
                  placeholderTextColor={theme.placeholderText}
                  value={inputText}
                  onChangeText={handleInputChange}
                  multiline
                  maxLength={500}
                />
                {inputText.trim().length > 0 ? (
                  <Animated.View style={{ transform: [{ scale: sendAnim }] }}>
                    <TouchableOpacity
                      style={[
                        styles.sendButton,
                        { backgroundColor: theme.sendButtonColor },
                      ]}
                      onPress={sendMessage}
                      disabled={sending}
                    >
                      <Ionicons name="send" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                  </Animated.View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.micButton,
                      { backgroundColor: theme.micIconBg },
                    ]}
                    onPress={startRecording}
                  >
                    <Ionicons
                      name="mic-outline"
                      size={24}
                      color={theme.micIconColor}
                    />
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={actionSheetVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setActionSheetVisible(false)}
        >
          <View style={styles.actionSheet}>
            {selectedMessage &&
              (isAiChat || selectedMessage.sender_id.toString() === userIdRef.current) && (
                <>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={() => {
                      setActionSheetVisible(false);
                      setEditingMessageId(selectedMessage.id);
                      setEditedText(selectedMessage.message);
                    }}
                  >
                    <Ionicons
                      name="create-outline"
                      size={20}
                      color={theme.textDark}
                    />
                    <Text style={styles.actionText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={() => {
                      setActionSheetVisible(false);
                      handleDeleteMessage(selectedMessage.id);
                    }}
                  >
                    <Ionicons name="trash-outline" size={20} color="red" />
                    <Text style={[styles.actionText, { color: "red" }]}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionItem}
                    onPress={() => {
                      setActionSheetVisible(false);
                      setSelectionMode(true);
                      setSelectedMessageIds([selectedMessage.id]);
                    }}
                  >
                    <Ionicons name="checkmark-circle-outline" size={20} color={theme.primary} />
                    <Text style={[styles.actionText, { color: theme.primary }]}>Select & Delete</Text>
                  </TouchableOpacity>
                </>
              )}
            {isAiChat && (
              <TouchableOpacity
                style={styles.actionItem}
                onPress={() => {
                  setActionSheetVisible(false);
                  handleClearChat();
                }}
              >
                <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                <Text style={[styles.actionText, { color: "#FF3B30" }]}>Clear Chat</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => {
                setActionSheetVisible(false);
                setReactionPickerVisible(true);
              }}
            >
              <Ionicons name="happy-outline" size={20} color={theme.textDark} />
              <Text style={styles.actionText}>React</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => setActionSheetVisible(false)}
            >
              <Ionicons name="close" size={20} color={theme.textDark} />
              <Text style={styles.actionText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={reactionPickerVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setReactionPickerVisible(false)}
        >
          <View style={styles.reactionPicker}>
            <Text style={styles.reactionPickerTitle}>Choose a reaction</Text>
            <View style={styles.emojiRow}>
              {REACTION_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  style={styles.emojiButton}
                  onPress={() => handleReact(selectedMessage.id, emoji)}
                >
                  <Text style={styles.emoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Image Viewer Modal */}
      <Modal
        visible={selectedImageUrl !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedImageUrl(null)}
      >
        <Pressable
          style={[
            styles.modalOverlay,
            {
              backgroundColor: "rgba(0,0,0,0.9)",
              justifyContent: "center",
              alignItems: "center",
            },
          ]}
          onPress={() => setSelectedImageUrl(null)}
        >
          <Image
            source={{ uri: selectedImageUrl || "" }}
            style={{ width: "100%", height: "80%" }}
            resizeMode="contain"
          />
          <TouchableOpacity
            style={{ position: "absolute", top: 40, right: 20, padding: 10 }}
            onPress={() => setSelectedImageUrl(null)}
          >
            <Ionicons name="close-circle" size={36} color="#FFF" />
          </TouchableOpacity>
        </Pressable>
      </Modal>

      {/* Emoji Picker Modal */}
      <Modal visible={emojiModalVisible} transparent animationType="slide">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setEmojiModalVisible(false)}
        >
          <View style={styles.emojiPickerSheet}>
            <View style={styles.emojiPickerHeader}>
              <Text style={styles.emojiPickerTitle}>Emojis</Text>
              <TouchableOpacity onPress={() => setEmojiModalVisible(false)}>
                <Ionicons name="close" size={22} color="#6B7A90" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={POPULAR_EMOJIS}
              keyExtractor={(item, index) => `emoji-${index}`}
              numColumns={8}
              showsVerticalScrollIndicator={false}
              renderItem={({ item: emoji }) => (
                <TouchableOpacity
                  style={styles.emojiGridButton}
                  onPress={() => {
                    setInputText((prev) => prev + emoji);
                  }}
                >
                  <Text style={styles.emojiGridText}>{emoji}</Text>
                </TouchableOpacity>
              )}
              contentContainerStyle={{ paddingBottom: 20 }}
            />
          </View>
        </Pressable>
      </Modal>
      {/* Media Picker Bottom Sheet */}
      <Modal
        visible={mediaPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMediaPickerVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setMediaPickerVisible(false)}
        >
          <View
            style={[
              styles.mediaPickerSheet,
              { backgroundColor: theme.inputBg },
            ]}
          >
            <View style={styles.mediaPickerHandle} />
            <Text style={[styles.mediaPickerTitle, { color: theme.textDark }]}>
              Send Media
            </Text>
            <View style={styles.mediaPickerGrid}>
              <TouchableOpacity
                style={[
                  styles.mediaPickerOption,
                  { backgroundColor: theme.primarySoft },
                ]}
                onPress={pickFromGallery}
              >
                <Ionicons
                  name="images-outline"
                  size={30}
                  color={theme.primary}
                />
                <Text
                  style={[styles.mediaPickerLabel, { color: theme.primary }]}
                >
                  Gallery
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.mediaPickerOption,
                  { backgroundColor: "#FFF3E5" },
                ]}
                onPress={takePhoto}
              >
                <Ionicons name="camera-outline" size={30} color="#FF9500" />
                <Text style={[styles.mediaPickerLabel, { color: "#FF9500" }]}>
                  Camera
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.mediaPickerOption,
                  { backgroundColor: "#FFE5E5" },
                ]}
                onPress={recordVideo}
              >
                <Ionicons name="videocam-outline" size={30} color="#FF3B30" />
                <Text style={[styles.mediaPickerLabel, { color: "#FF3B30" }]}>
                  Video
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

type RichTextBlock =
  | { type: "paragraph"; content: string }
  | { type: "heading"; content: string; level: number }
  | { type: "bullet"; content: string }
  | { type: "numbered"; content: string; index: number }
  | { type: "code"; content: string; language?: string };

const parseRichTextBlocks = (text: string): RichTextBlock[] => {
  const lines = text.split(/\r?\n/);
  const blocks: RichTextBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const rawLine = lines[index] ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ type: "code", content: codeLines.join("\n"), language: language || undefined });
      continue;
    }

    if (/^#{1,3}\s+/.test(trimmed)) {
      const level = trimmed.match(/^#+/)?.[0].length ?? 1;
      blocks.push({ type: "heading", content: trimmed.replace(/^#{1,3}\s+/, ""), level });
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      blocks.push({ type: "bullet", content: trimmed.replace(/^[-*]\s+/, "") });
      index += 1;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const match = trimmed.match(/^(\d+)\.\s+(.*)$/);
      blocks.push({ type: "numbered", content: match?.[2] || trimmed, index: Number(match?.[1] || 1) });
      index += 1;
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const current = lines[index].trim();
      if (!current || /^#{1,3}\s+/.test(current) || /^[-*]\s+/.test(current) || /^\d+\.\s+/.test(current) || current.startsWith("```")) {
        break;
      }
      paragraphLines.push(current);
      index += 1;
    }

    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", content: paragraphLines.join(" ") });
    }
  }

  return blocks;
};

const renderInlineText = (text: string, baseStyle: any, codeStyle?: any) => {
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|[^*`]+)/g;
  const parts: Array<{ type: "text" | "bold" | "code"; content: string }> = [];
  let match: RegExpExecArray | null;
  let lastIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index);
      if (plain) parts.push({ type: "text", content: plain });
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push({ type: "bold", content: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push({ type: "code", content: token.slice(1, -1) });
    } else {
      parts.push({ type: "text", content: token });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", content: text.slice(lastIndex) });
  }

  return (
    <Text style={baseStyle}>
      {parts.map((part, index) => {
        if (part.type === "bold") {
          return (
            <Text key={`${index}-bold`} style={[baseStyle, { fontWeight: "700" }]}>
              {part.content}
            </Text>
          );
        }
        if (part.type === "code") {
          return (
            <Text key={`${index}-code`} style={[baseStyle, codeStyle || styles.inlineCode]}>
              {part.content}
            </Text>
          );
        }
        return <Text key={`${index}-text`} style={baseStyle}>{part.content}</Text>;
      })}
    </Text>
  );
};

// Voice Message Player
const VoicePlayer = ({
  url,
  theme,
  isMine,
}: {
  url: string;
  theme: any;
  isMine: boolean;
}) => {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(true);

  const onPlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setPosition(status.positionMillis || 0);
      if (status.durationMillis && status.durationMillis > 0) {
        setDuration(status.durationMillis);
      }
      if (status.didJustFinish) {
        setIsPlaying(false);
        setPosition(0);
      }
    }
  };

  // ✅ Pre-load on mount to get duration immediately
  useEffect(() => {
    let mounted = true;
    const preload = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
        const { sound: newSound, status } = await Audio.Sound.createAsync(
          { uri: `${API_URL}${url}` },
          { shouldPlay: false },
          onPlaybackStatusUpdate,
        );
        if (!mounted) {
          newSound.unloadAsync();
          return;
        }
        setSound(newSound);
        if ((status as any).isLoaded && (status as any).durationMillis) {
          setDuration((status as any).durationMillis);
        }
      } catch (err) {
        console.error("VoicePlayer preload error:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    preload();
    return () => {
      mounted = false;
    };
  }, [url]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (sound) sound.unloadAsync();
    };
  }, [sound]);

  const playPauseAudio = async () => {
    if (!sound) return;
    try {
      if (isPlaying) {
        await sound.pauseAsync();
        setIsPlaying(false);
      } else {
        await sound.playAsync();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error("Error playing sound", err);
    }
  };

  const formatMs = (ms: number) => {
    if (!ms || ms <= 0) return "0:00";
    const totalSecs = Math.floor(ms / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const progress = duration > 0 ? position / duration : 0;
  const tintColor = isMine ? theme.myBubbleText : theme.primary;
  const trackColor = isMine ? "rgba(0,0,0,0.15)" : "rgba(0,122,255,0.15)";

  return (
    <View style={styles.voicePlayerContainer}>
      <TouchableOpacity
        onPress={playPauseAudio}
        disabled={loading}
        style={[
          styles.voicePlayButton,
          { backgroundColor: isMine ? "rgba(0,0,0,0.07)" : theme.primarySoft },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={tintColor} />
        ) : (
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={20}
            color={tintColor}
          />
        )}
      </TouchableOpacity>
      <View style={styles.voiceProgressContainer}>
        {/* Waveform-style progress bar */}
        <View
          style={[styles.voiceProgressBarBg, { backgroundColor: trackColor }]}
        >
          <View
            style={[
              styles.voiceProgressBarFill,
              {
                width: `${progress * 100}%` as any,
                backgroundColor: tintColor,
              },
            ]}
          />
        </View>
        {/* Duration: shows total duration when stopped, current position when playing */}
        <Text
          style={[
            styles.voiceDurationText,
            { color: isMine ? theme.myBubbleText : theme.textMuted },
          ]}
        >
          {formatMs(isPlaying ? position : duration)}
        </Text>
      </View>
    </View>
  );
};

// Message Bubble – no Image/Video inside Text
const MessageBubble = ({
  message,
  theme,
  isMine,
  avatar,
  initials,
  isGroup,
  isAiChat,
  onImagePress,
  onLongPress,
}: any) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, []);

  const getStatusIcon = () => {
    if (!isMine) return null;
    const isDarkText = theme.myBubbleText !== "#FFFFFF";
    switch (message.status) {
      case "read":
        return { name: "checkmark-done", color: "#007AFF" };
      case "delivered":
        return {
          name: "checkmark-done",
          color: isDarkText ? "rgba(10,37,64,0.6)" : "rgba(255,255,255,0.7)",
        };
      default:
        return {
          name: "checkmark",
          color: isDarkText ? "rgba(10,37,64,0.6)" : "rgba(255,255,255,0.7)",
        };
    }
  };
  const statusIcon = getStatusIcon();

  const renderContent = () => {
    if (message.message_type === "image") {
      const fullUrl = `${API_URL}${message.message}`;
      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onImagePress && onImagePress(fullUrl)}
          onLongPress={() => onLongPress && onLongPress()}
          delayLongPress={250}
        >
          <Image
            source={{ uri: fullUrl }}
            style={{
              width: 200,
              height: 200,
              borderRadius: 12,
              marginBottom: 4,
            }}
            resizeMode="cover"
          />
        </TouchableOpacity>
      );
    }
    if (message.message_type === "video") {
      return (
        <TouchableOpacity onLongPress={() => onLongPress && onLongPress()} delayLongPress={250}>
          <Video
            source={{ uri: `${API_URL}${message.message}` }}
            style={{ width: 200, height: 200, borderRadius: 12, marginBottom: 4 }}
            useNativeControls
            resizeMode={ResizeMode.CONTAIN}
          />
        </TouchableOpacity>
      );
    }
    if (message.message_type === "voice") {
      return (
        <TouchableOpacity onLongPress={() => onLongPress && onLongPress()} delayLongPress={250}>
          <VoicePlayer url={message.message} theme={theme} isMine={isMine} />
        </TouchableOpacity>
      );
    }
    if (isAiChat && !isMine) {
      const blocks = parseRichTextBlocks(message.message || "");
      return (
        <View style={styles.aiMessageContent}>
          {blocks.map((block, index) => {
            if (block.type === "code") {
              return (
                <View key={`${message.id}-code-${index}`} style={styles.codeBlock}>
                  <View style={styles.codeHeader}>
                    <Text style={styles.codeLanguage}>{block.language || "code"}</Text>
                    <TouchableOpacity
                      style={styles.copyButton}
                      onPress={async () => {
                        Clipboard.setString(block.content);
                        setCopiedCode(block.content);
                        setTimeout(() => setCopiedCode(null), 1200);
                      }}
                    >
                      <Text style={styles.copyText}>{copiedCode === block.content ? "Copied" : "Copy"}</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.codeText}>{block.content}</Text>
                </View>
              );
            }

            if (block.type === "heading") {
              return (
                <Text key={`${message.id}-heading-${index}`} style={styles.headingText}>
                  {block.content}
                </Text>
              );
            }

            if (block.type === "bullet") {
              return (
                <View key={`${message.id}-bullet-${index}`} style={styles.listRow}>
                  <View style={styles.bulletDot} />
                  {renderInlineText(block.content, [styles.messageText, { color: isMine ? theme.myBubbleText : theme.otherBubbleText }], styles.inlineCode)}
                </View>
              );
            }

            if (block.type === "numbered") {
              return (
                <View key={`${message.id}-numbered-${index}`} style={styles.listRow}>
                  <Text style={styles.listNumber}>{block.index}.</Text>
                  {renderInlineText(block.content, [styles.messageText, { color: isMine ? theme.myBubbleText : theme.otherBubbleText }], styles.inlineCode)}
                </View>
              );
            }

            return (
              <View key={`${message.id}-paragraph-${index}`} style={styles.paragraphBlock}>
                {renderInlineText(block.content, [styles.messageText, { color: isMine ? theme.myBubbleText : theme.otherBubbleText }], styles.inlineCode)}
              </View>
            );
          })}
          {message.edited_at && <Text style={styles.editedLabel}> (edited)</Text>}
        </View>
      );
    }

    return (
      <Text
        style={[
          styles.messageText,
          { color: isMine ? theme.myBubbleText : theme.otherBubbleText },
        ]}
      >
        {message.message}
        {message.edited_at && <Text style={styles.editedLabel}> (edited)</Text>}
      </Text>
    );
  };

  return (
    <Animated.View style={{ opacity: fadeAnim }}>
      <View
        style={[styles.messageRow, isMine ? styles.myRow : styles.otherRow]}
      >
        {!isMine && (
          <View style={styles.avatarSmall}>
            {!isGroup && (avatar || isAiChat) ? (
              <Image
                source={{
                  uri: isAiChat
                    ? resolveAvatarUri(avatar)
                    : resolveAvatarUri(avatar),
                }}
                style={styles.avatarImage}
              />
            ) : (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { backgroundColor: theme.headerGradientStart },
                ]}
              >
                <Text style={styles.avatarInitials}>
                  {isGroup
                    ? message.sender_name
                      ? message.sender_name.charAt(0).toUpperCase()
                      : "?"
                    : initials || "?"}
                </Text>
              </View>
            )}
          </View>
        )}
        <View style={styles.bubbleContainer}>
          {isGroup && !isMine && (
            <Text style={[styles.groupSenderName, { color: theme.primary }]}>
              {message.sender_name}
            </Text>
          )}
          {isMine ? (
            <LinearGradient
              colors={theme.myBubbleGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.bubble, styles.myBubble]}
            >
              {renderContent()}
              <View style={styles.messageFooter}>
                <Text
                  style={[
                    styles.timeText,
                    {
                      color:
                        theme.myBubbleText === "#FFFFFF"
                          ? "rgba(255,255,255,0.7)"
                          : "rgba(10,37,64,0.6)",
                    },
                  ]}
                >
                  {new Date(message.sent_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
                {statusIcon && (
                  <Ionicons
                    name={statusIcon.name as any}
                    size={14}
                    color={statusIcon.color}
                    style={{ marginLeft: 4 }}
                  />
                )}
              </View>
            </LinearGradient>
          ) : (
            <View
              style={[
                styles.bubble,
                styles.otherBubble,
                { backgroundColor: theme.otherBubbleBg },
              ]}
            >
              {renderContent()}
              <Text style={[styles.timeText, { color: theme.textMuted }]}>
                {new Date(message.sent_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Animated.View>
  );
};

// ---------- Styles ----------
const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 10,
  },
  backButton: { padding: 4, marginRight: 8 },
  headerUser: { flex: 1, flexDirection: "row", alignItems: "center" },
  avatarWrapper: { position: "relative", marginRight: 12 },
  headerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.5)",
  },
  headerAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.5)",
  },
  headerInitials: { color: "#FFFFFF", fontWeight: "700", fontSize: 18 },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  headerInfo: { flex: 1, marginLeft: 0 },
  headerName: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  headerStatus: { color: "rgba(255,255,255,0.8)", fontSize: 13 },
  headerActions: { flexDirection: "row", gap: 16 },
  headerIcon: { padding: 4 },
  chatComposerArea: { flex: 1 },
  chatArea: { flex: 1 },
  wallpaperOverlay: { flex: 1 },
  listContent: { paddingHorizontal: 10, paddingVertical: 8, paddingBottom: 16 },
  dateSeparator: { alignItems: "center", marginVertical: 8 },
  dateBubble: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  dateText: { fontSize: 13, fontWeight: "600" },
  messageRow: {
    flexDirection: "row",
    marginVertical: 2,
    alignItems: "flex-end",
  },
  myRow: { justifyContent: "flex-end" },
  otherRow: { justifyContent: "flex-start" },
  avatarSmall: { marginRight: 8 },
  avatarImage: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E5EFFF",
  },
  avatarPlaceholder: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitials: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  bubbleContainer: { maxWidth: "85%" },
  bubble: {
    padding: 10,
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  myBubble: {
    borderBottomRightRadius: 2,
    borderBottomLeftRadius: 18,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    marginRight: 4,
  },
  otherBubble: {
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 18,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    marginLeft: 4,
  },
  messageText: { fontSize: 16, lineHeight: 22 },
  aiMessageContent: { flexShrink: 1 },
  paragraphBlock: { marginBottom: 6 },
  headingText: { fontSize: 16, fontWeight: "700", lineHeight: 22, marginBottom: 4 },
  listRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 6, flexShrink: 1 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#007AFF",
    marginTop: 8,
    marginRight: 8,
  },
  listNumber: {
    width: 18,
    fontSize: 15,
    fontWeight: "700",
    color: "#007AFF",
    marginRight: 6,
  },
  inlineCode: {
    backgroundColor: "rgba(0,122,255,0.12)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    fontFamily: "monospace",
    fontSize: 13,
    overflow: "hidden",
  },
  codeBlock: {
    marginTop: 6,
    marginBottom: 8,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0F172A",
  },
  codeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  codeLanguage: { color: "#E2E8F0", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  copyButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  copyText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  codeText: {
    color: "#F8FAFC",
    fontSize: 13,
    lineHeight: 20,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontFamily: "monospace",
  },
  editedLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    fontStyle: "italic",
  },
  messageFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 4,
  },
  timeText: { fontSize: 11 },
  typingRow: { flexDirection: "row", paddingHorizontal: 12, marginBottom: 8 },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E5EFFF",
    padding: 10,
    borderRadius: 18,
  },
  typingDot: { width: 6, height: 6, borderRadius: 3, marginHorizontal: 2 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingTop: 8,
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 3,
  },
  iconButton: { padding: 6, marginRight: 4 },
  textInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    maxHeight: 100,
    marginHorizontal: 4,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
  },
  stopButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
    backgroundColor: "#FF3B30",
  },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  actionSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  actionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  actionText: { fontSize: 16, color: "#0A2540" },
  reactionPicker: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  reactionPickerTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 12,
    color: "#0A2540",
  },
  emojiRow: { flexDirection: "row", gap: 12 },
  emojiButton: { padding: 8 },
  emoji: { fontSize: 28 },
  reactionBar: {
    flexDirection: "row",
    backgroundColor: "#F4F7FA",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 4,
  },
  reactionEmoji: { fontSize: 16, marginHorizontal: 2 },
  editContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginVertical: 4,
  },
  editInput: {
    flex: 1,
    backgroundColor: "#F4F7FA",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: "#0A2540",
  },
  editButtons: {
    flexDirection: "row",
    marginLeft: 8,
    gap: 8,
  },
  editCancelButton: { padding: 6 },
  editSaveButton: { padding: 6 },

  // Voice recording bar
  recordingRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  recordingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "red",
  },
  recordingText: {
    fontSize: 15,
    fontWeight: "600",
  },
  recordingActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  recordingCancelBtn: { padding: 6 },
  recordingSendBtn: { padding: 4 },

  // Voice player
  voicePlayerContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 160,
  },
  voicePlayButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  voiceProgressContainer: {
    flex: 1,
    gap: 4,
  },
  voiceProgressBarBg: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  voiceProgressBarFill: {
    height: 4,
    borderRadius: 2,
  },
  voiceDurationText: { fontSize: 12, marginTop: 4, fontWeight: "500" },
  groupSenderName: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 2,
    marginLeft: 2,
  },

  // Emoji picker sheet
  emojiPickerSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 8,
    maxHeight: "60%",
  },
  emojiPickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  emojiPickerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0A2540",
  },
  emojiGridButton: {
    flex: 1,
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 4,
  },
  emojiGridText: {
    fontSize: 26,
  },

  // Search bar
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 4,
  },

  // Media picker bottom sheet
  mediaPickerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  mediaPickerHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
    alignSelf: "center",
    marginBottom: 16,
  },
  mediaPickerTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 20,
  },
  mediaPickerGrid: {
    flexDirection: "row",
    gap: 16,
  },
  mediaPickerOption: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    borderRadius: 20,
    gap: 8,
  },
  mediaPickerLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
});
