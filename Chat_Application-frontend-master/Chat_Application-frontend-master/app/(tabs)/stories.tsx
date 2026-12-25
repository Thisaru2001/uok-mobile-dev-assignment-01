// app/(tabs)/stories.tsx
import React, { useState, useRef, useCallback, useEffect, memo } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  StatusBar,
  TextInput,
  Modal,
  Pressable,
  Animated,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { API_URL, getToken, getUserId } from "../../utils/api";
import * as ImagePicker from "expo-image-picker";
import { VideoView, useVideoPlayer, type VideoPlayer } from "expo-video";

// ── Theme ──
const theme = {
  bgApp: "#F4F7FB",
  bgCard: "#FFFFFF",
  primary: "#0055CC",
  primarySoft: "#E5EFFF",
  primaryHighlight: "#0A84FF",
  textDark: "#0B1527",
  textMuted: "#6B7A90",
  borderSoft: "#E8EEF5",
  heart: "#FF2D55",
};

export default function StoriesScreen() {
  const [stories, setStories] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [selectedStoryId, setSelectedStoryId] = useState<number | null>(null);
  const [newComment, setNewComment] = useState("");
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [storyText, setStoryText] = useState("");
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"text" | "image" | "video">(
    "text",
  );
  const [visibility, setVisibility] = useState<"public" | "contacts">("public");
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [presenceMap, setPresenceMap] = useState<Record<number, { status: string; lastSeen: string | null }>>({});
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerItem, setViewerItem] = useState<any | null>(null);
  const [mediaChoiceVisible, setMediaChoiceVisible] = useState(false);
  const [mediaChoiceMode, setMediaChoiceMode] = useState<"camera" | "gallery" | null>(null);

  // Comments Modal State
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [storyComments, setStoryComments] = useState<any[]>([]);

  // Fetch stories feed when screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchStories();
    }, []),
  );

  useEffect(() => {
    const loadCurrentUser = async () => {
      const uid = await getUserId();
      setCurrentUserId(uid);
    };
    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (!createModalVisible) return;
    loadContacts();
  }, [createModalVisible]);

  const previewPlayer = useVideoPlayer(
    mediaType === "video" && mediaUri ? mediaUri : null,
    (player) => {
      player.loop = true;
      player.muted = false;
      player.play();
    },
  );

  const loadContacts = async () => {
    try {
      setContactsLoading(true);
      const token = await getToken();
      const res = await fetch(`${API_URL}/user/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.users || []);
      }
    } catch (err) {
      console.error("Load contacts error:", err);
    } finally {
      setContactsLoading(false);
    }
  };

  const fetchStories = async () => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/story/feed`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load stories");
      const data = await res.json();
      const nextStories = data.stories || [];
      setStories(nextStories);
      loadPresenceForStories(nextStories);
    } catch (err) {
      console.error("Fetch stories error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadPresenceForStories = async (items: any[]) => {
    const userIds = Array.from(new Set(items.map((item) => item.user?.id).filter(Boolean))) as number[];
    if (userIds.length === 0) return;

    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/presence?userIds=${userIds.join(",")}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const nextPresence: Record<number, { status: string; lastSeen: string | null }> = {};
      (data || []).forEach((entry: any) => {
        nextPresence[Number(entry.userId)] = {
          status: entry.status || "offline",
          lastSeen: entry.lastSeen || null,
        };
      });
      setPresenceMap((prev) => ({ ...prev, ...nextPresence }));
    } catch (err) {
      console.error("Load presence error:", err);
    }
  };

  // ── Create a new story ──
  //  const cropperOptions: Options = {
  //   cropping: true,
  //   cropperToolbarColor: '#000000',
  //   cropperStatusBarColor: '#000000',
  //   cropperToolbarWidgetColor: '#FFFFFF',
  //   cropperActiveWidgetColor: '#FFFFFF',
  //   compressImageQuality: 0.8,
  //   mediaType: 'any',
  // };

  const openMediaChoice = (mode: "camera" | "gallery") => {
    setMediaChoiceMode(mode);
    setMediaChoiceVisible(true);
  };

  const pickMedia = async (kind: "image" | "video") => {
    setMediaChoiceVisible(false);
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photos and videos to upload stories.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === "video" ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
      videoMaxDuration: 60,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setMediaUri(asset.uri);
      setMediaType(
        asset.type === "video"
          ? "video"
          : asset.type === "image"
          ? "image"
          : kind,
      );
      setCreateModalVisible(true);
    }
  };

  const captureMedia = async (kind: "image" | "video") => {
    setMediaChoiceVisible(false);
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.status !== "granted") {
      Alert.alert("Permission needed", "Please allow camera access to capture stories.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: kind === "video" ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
      videoMaxDuration: 60,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      setMediaUri(asset.uri);
      setMediaType(
        asset.type === "video"
          ? "video"
          : asset.type === "image"
          ? "image"
          : kind,
      );
      setCreateModalVisible(true);
    }
  };

  const handleCreateStory = async () => {
    if (mediaType === "text") {
      if (!storyText.trim()) return;
    } else if (!mediaUri) {
      return;
    }

    try {
      const token = await getToken();
      let res: Response | undefined;

      const payload = {
        type: mediaType === "text" ? "text" : mediaType,
        content: storyText.trim() || undefined,
        visibility,
        targetUserIds: visibility === "contacts" ? selectedContacts : undefined,
      };

      if (mediaType === "text") {
        res = await fetch(`${API_URL}/story`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      } else if (mediaUri) {
        const filename = mediaUri.split("/").pop() || `story_${Date.now()}`;
        const match = /\.(\w+)(?:\?.*)?$/.exec(filename);
        const extension = match ? match[1].toLowerCase() : mediaType === "video" ? "mp4" : "jpg";
        const inferredMediaType = mediaType === "video"
          ? (extension === "mp4" ? "video/mp4" : extension === "mov" ? "video/quicktime" : "video/mp4")
          : (extension === "png" ? "image/png" : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : "image/jpeg");
        const localFilename = filename || `story_${Date.now()}.${extension}`;

        const uploadUri = mediaUri;
        const preparedMedia: any = {
          uri: uploadUri,
          name: localFilename,
          type: inferredMediaType,
        };

        const formData = new FormData();
        formData.append("type", mediaType);
        if (storyText.trim()) {
          formData.append("content", storyText.trim());
        }
        formData.append("visibility", visibility);
        if (visibility === "contacts" && selectedContacts.length > 0) {
          formData.append("targetUserIds", JSON.stringify(selectedContacts));
        }
        console.log("FormData media payload", { uri: preparedMedia.uri, name: preparedMedia.name, type: preparedMedia.type });
        formData.append("media", preparedMedia as any);

        try {
          console.log("Starting story upload to", `${API_URL}/story`);
          res = await fetch(`${API_URL}/story`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            body: formData,
          });
          console.log("Upload response status", res.status, res.ok);
        } catch (uploadError) {
          console.error("Story upload fetch failed", uploadError);
          Alert.alert("Upload failed", "Unable to upload story media. Please check your network and try again.");
          return;
        }
      }

      if (res && res.ok) {
        setStoryText("");
        setMediaUri(null);
        setMediaType("text");
        setVisibility("public");
        setSelectedContacts([]);
        setCreateModalVisible(false);
        fetchStories(); // refresh feed
      } else if (res) {
        const responseText = await res.text();
        console.log("Story upload response body", responseText);
        let errorMessage = "Failed to create story";
        try {
          const data = responseText ? JSON.parse(responseText) : null;
          if (data?.msg) errorMessage = data.msg;
        } catch {
          // ignore non-json response
        }
        Alert.alert("Error", errorMessage);
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "An unexpected error occurred while creating your story.");
    }
  };

  // ── Like / Unlike ──
  const handleLike = async (storyId: number) => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/story/${storyId}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        // Update the local state
        setStories((prev) =>
          prev.map((s) => {
            if (s.id === storyId) {
              const alreadyLiked = s.isLiked;
              return {
                ...s,
                isLiked: !alreadyLiked,
                likeCount: alreadyLiked ? s.likeCount - 1 : s.likeCount + 1,
              };
            }
            return s;
          }),
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Comment modal ──
  const fetchComments = async (storyId: number) => {
    setCommentsLoading(true);
    setStoryComments([]);
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/story/${storyId}/comments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStoryComments(data.comments || []);
      }
    } catch (err) {
      console.error("Fetch comments error:", err);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleCommentPress = (storyId: number) => {
    setSelectedStoryId(storyId);
    setCommentModalVisible(true);
    fetchComments(storyId);
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedStoryId) return;
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/story/${selectedStoryId}/comment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ comment: newComment.trim() }),
      });
      if (res.ok) {
        setNewComment("");
        setCommentModalVisible(false);
        // Increase comment count locally
        setStories((prev) =>
          prev.map((s) =>
            s.id === selectedStoryId
              ? { ...s, commentCount: s.commentCount + 1 }
              : s,
          ),
        );
      } else {
        const data = await res.json();
        Alert.alert("Error", data.msg || "Failed to add comment");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Share ──
  const handleDeleteStory = async (storyId: number) => {
    Alert.alert("Delete story", "Remove this story from your feed?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const token = await getToken();
            const res = await fetch(`${API_URL}/story/${storyId}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              setStories((prev) => prev.filter((s) => s.id !== storyId));
              Alert.alert("Deleted", "Story removed.");
            } else {
              const data = await res.json();
              Alert.alert("Error", data.msg || "Could not delete story");
            }
          } catch (err) {
            console.error(err);
            Alert.alert("Error", "Could not delete story");
          }
        },
      },
    ]);
  };

  const handleShare = async (storyId: number) => {
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/story/${storyId}/share`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId
              ? {
                  ...s,
                  isShared: data.isShared ?? true,
                  shareCount: data.shareCount ?? (s.shareCount || 0),
                }
              : s,
          ),
        );
        if (data.isShared) {
          Alert.alert("Shared!", data.msg || "Story has been shared.");
        }
      } else {
        const data = await res.json();
        Alert.alert("Error", data.msg || "Could not share");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Render each story card ──
  const StoryCard = memo(function StoryCard({ item, currentUserId, presence, isOwnStory }: { item: any; currentUserId: string | null; presence: { status: string; lastSeen: string | null } | undefined; isOwnStory: boolean }) {
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const isOnline = presence?.status === "online";
    const [isMuted, setIsMuted] = useState(true);
    const player = useVideoPlayer(
      item.type === "video" ? `${API_URL}${item.mediaUrl || item.content}` : null,
      (videoPlayer) => {
        videoPlayer.loop = true;
        videoPlayer.muted = isMuted;
        videoPlayer.play();
      },
    );

    useEffect(() => {
      if (item.type === "video") {
        player.muted = isMuted;
      }
    }, [isMuted, player, item.type, item.mediaUrl, item.content]);

    const openViewer = () => {
      if (item.type === "image" || item.type === "video") {
        setViewerItem(item);
        setViewerVisible(true);
      }
    };

    const onLikePress = () => {
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.3,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
      handleLike(item.id);
    };

    return (
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.cardHeader}>
          {item.user.profileImage ? (
            <View style={[styles.avatarBorder, isOnline && styles.avatarBorderOnline]}>
              <Image
                source={{ uri: `${API_URL}${item.user.profileImage}` }}
                style={styles.avatar}
              />
            </View>
          ) : item.user.avatarEmoji ? (
            <View style={[styles.avatarBorder, styles.avatarPlaceholder, isOnline && styles.avatarBorderOnline]}>
              <Text style={styles.avatarEmoji}>{item.user.avatarEmoji}</Text>
            </View>
          ) : (
            <View style={[styles.avatarBorder, styles.avatarPlaceholder, isOnline && styles.avatarBorderOnline]}>
              <Text style={styles.initials}>
                {item.user.initials ||
                  item.user.firstName?.charAt(0)?.toUpperCase() ||
                  "?"}
              </Text>
            </View>
          )}
          <View style={styles.userInfo}>
            <View style={styles.userHeaderRow}>
              <Text style={styles.userName}>{item.user.firstName}</Text>
            </View>
            <Text style={styles.time}>
              {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
            </Text>
          </View>
        </View>

        {/* Content */}
        {item.type === "text" && item.content ? (
          <Text style={styles.caption}>{item.content}</Text>
        ) : null}

        {(item.type === "image" || item.type === "video") && (item.mediaUrl || item.content) ? (
          <TouchableOpacity style={styles.mediaFrame} onPress={openViewer} activeOpacity={0.9}>
            {item.type === "image" ? (
              <Image
                source={{ uri: `${API_URL}${item.mediaUrl || item.content}` }}
                style={styles.storyMedia}
                resizeMode="contain"
              />
            ) : (
              <>
                <VideoView
                  player={player}
                  style={styles.storyMedia}
                  nativeControls={false}
                  contentFit="contain"
                />
                <TouchableOpacity
                  style={styles.soundToggle}
                  onPress={() => setIsMuted((prev) => !prev)}
                >
                  <Ionicons
                    name={isMuted ? "volume-mute" : "volume-high"}
                    size={20}
                    color="#fff"
                  />
                </TouchableOpacity>
              </>
            )}
          </TouchableOpacity>
        ) : null}

        {item.content && item.type !== "text" ? (
          <Text style={styles.caption}>{item.content}</Text>
        ) : null}

        {/* Actions */}
        <View style={styles.actionsRow}>
          {isOwnStory && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteStory(item.id)}
              activeOpacity={0.7}
            >
              <Ionicons name="trash-outline" size={20} color={theme.textMuted} />
              <Text style={styles.actionText}>Delete</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onLikePress}
            activeOpacity={0.7}
          >
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
              <Ionicons
                name={item.isLiked ? "heart" : "heart-outline"}
                size={22}
                color={item.isLiked ? theme.heart : theme.textMuted}
              />
            </Animated.View>
            <Text
              style={[
                styles.actionText,
                item.isLiked && { color: theme.heart },
              ]}
            >
              {item.likeCount}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleCommentPress(item.id)}
            activeOpacity={0.7}
          >
            <Ionicons
              name="chatbubble-outline"
              size={22}
              color={theme.textMuted}
            />
            <Text style={styles.actionText}>{item.commentCount}</Text>
          </TouchableOpacity>

        </View>
      </View>
    );
  });

  const renderStoryItem = useCallback(({ item }: { item: any }) => {
    const storyPresence = presenceMap[item.user?.id];
    const ownStory = Boolean(currentUserId && String(item.user.id) === String(currentUserId));
    return <StoryCard item={item} currentUserId={currentUserId} presence={storyPresence} isOwnStory={ownStory} />;
  }, [currentUserId, presenceMap]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Stories</Text>
        </View>
        <ActivityIndicator
          size="large"
          color={theme.primary}
          style={{ marginTop: 50 }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Stories</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerButton} onPress={() => openMediaChoice("camera")}>
            <Ionicons name="camera-outline" size={24} color={theme.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerButton} onPress={() => openMediaChoice("gallery")}>
            <Ionicons name="images-outline" size={24} color={theme.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => {
              setMediaType("text");
              setCreateModalVisible(true);
            }}
          >
            <Ionicons name="text-outline" size={24} color={theme.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={stories}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderStoryItem}
        extraData={currentUserId}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons
              name="newspaper-outline"
              size={48}
              color={theme.textMuted}
            />
            <Text style={styles.emptyText}>No stories yet</Text>
          </View>
        }
      />

      <Modal visible={mediaChoiceVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setMediaChoiceVisible(false)}>
          <View style={styles.createModal}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                {mediaChoiceMode === "camera" ? "Capture media" : "Choose media"}
              </Text>
              <TouchableOpacity onPress={() => setMediaChoiceVisible(false)}>
                <Ionicons name="close" size={24} color={theme.textDark} />
              </TouchableOpacity>
            </View>

            <View style={styles.mediaChoiceGrid}>
              <TouchableOpacity style={styles.mediaChoiceCard} onPress={() => mediaChoiceMode === "camera" ? captureMedia("image") : pickMedia("image")}>
                <Ionicons name="image-outline" size={28} color={theme.primary} />
                <Text style={styles.mediaChoiceText}>{mediaChoiceMode === "camera" ? "Take Photo" : "Choose Photo"}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.mediaChoiceCard} onPress={() => mediaChoiceMode === "camera" ? captureMedia("video") : pickMedia("video")}>
                <Ionicons name="videocam-outline" size={28} color={theme.primary} />
                <Text style={styles.mediaChoiceText}>{mediaChoiceMode === "camera" ? "Record Video" : "Choose Video"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Create Story Modal */}
      <Modal visible={createModalVisible} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setCreateModalVisible(false)}
        >
          <View style={styles.createModal}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                New {mediaType === "text" ? "Story" : "Media Story"}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setCreateModalVisible(false);
                  setMediaUri(null);
                }}
              >
                <Ionicons name="close" size={24} color={theme.textDark} />
              </TouchableOpacity>
            </View>

            {mediaUri && mediaType === "image" && (
              <Image
                source={{ uri: mediaUri }}
                style={styles.previewMedia}
                resizeMode="cover"
              />
            )}

            {mediaUri && mediaType === "video" && (
              <VideoView
                player={previewPlayer}
                style={styles.previewMedia}
                nativeControls={true}
                contentFit="cover"
              />
            )}

            <TextInput
              style={styles.storyInput}
              placeholder={
                mediaType === "text"
                  ? "What's on your mind?"
                  : "Add a caption..."
              }
              placeholderTextColor={theme.textMuted}
              value={storyText}
              onChangeText={setStoryText}
              multiline
            />

            <View style={styles.visibilitySection}>
              <Text style={styles.visibilityTitle}>Who can see this?</Text>
              <View style={styles.visibilityRow}>
                <TouchableOpacity
                  style={[styles.visibilityOption, visibility === 'public' && styles.visibilityOptionActive]}
                  onPress={() => setVisibility('public')}
                >
                  <Text style={[styles.visibilityOptionText, visibility === 'public' && styles.visibilityOptionTextActive]}>Public</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.visibilityOption, visibility === 'contacts' && styles.visibilityOptionActive]}
                  onPress={() => setVisibility('contacts')}
                >
                  <Text style={[styles.visibilityOptionText, visibility === 'contacts' && styles.visibilityOptionTextActive]}>My Contacts</Text>
                </TouchableOpacity>
              </View>
            </View>

            {visibility === 'contacts' && (
              <View style={styles.contactsSection}>
                <Text style={styles.contactsTitle}>Select contacts</Text>
                {contactsLoading ? (
                  <ActivityIndicator size="small" color={theme.primary} />
                ) : (
                  <View style={styles.contactsList}>
                    {contacts.map((contact: any) => {
                      const selected = selectedContacts.includes(String(contact.id));
                      return (
                        <TouchableOpacity
                          key={contact.id}
                          style={[styles.contactChip, selected && styles.contactChipSelected]}
                          onPress={() => {
                            const id = String(contact.id);
                            setSelectedContacts((prev) =>
                              prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
                            );
                          }}
                        >
                          <Text style={[styles.contactChipText, selected && styles.contactChipTextSelected]}>
                            {contact.first_name || contact.mobile}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.createButton,
                (mediaType === "text" ? !storyText.trim() : !mediaUri) && { opacity: 0.5 },
              ]}
              onPress={handleCreateStory}
              disabled={mediaType === "text" ? !storyText.trim() : !mediaUri}
            >
              <Text style={styles.createButtonText}>Post Story</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={viewerVisible} transparent animationType="fade">
        <View style={styles.viewerOverlay}>
          <View style={styles.viewerHeader}>
            <TouchableOpacity onPress={() => setViewerVisible(false)}>
              <Ionicons name="close" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
          {viewerItem?.type === "video" ? (
            <VideoView
              player={viewerPlayer}
              style={styles.viewerMedia}
              nativeControls={true}
              contentFit="contain"
            />
          ) : viewerItem?.type === "image" ? (
            <Image
              source={{ uri: `${API_URL}${viewerItem?.mediaUrl || viewerItem?.content}` }}
              style={styles.viewerMedia}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* Comment Modal */}
      <Modal
        visible={commentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCommentModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.commentModal}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.commentModalTitle}>Comments</Text>
              <TouchableOpacity onPress={() => setCommentModalVisible(false)}>
                <Ionicons name="close" size={24} color={theme.textDark} />
              </TouchableOpacity>
            </View>

            {commentsLoading ? (
              <ActivityIndicator
                size="small"
                color={theme.primary}
                style={{ marginVertical: 20 }}
              />
            ) : (
              <FlatList
                data={storyComments}
                keyExtractor={(c) => c.id.toString()}
                style={styles.commentsList}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <Text style={styles.emptyCommentsText}>
                    No comments yet. Be the first!
                  </Text>
                }
                renderItem={({ item }) => (
                  <View style={styles.commentItem}>
                    {item.profile_image_url ? (
                      <Image
                        source={{ uri: `${API_URL}${item.profile_image_url}` }}
                        style={styles.commentAvatar}
                      />
                    ) : (
                      <View style={styles.commentAvatarPlaceholder}>
                        <Text style={styles.commentInitials}>
                          {item.initials ||
                            item.first_name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.commentBubble}>
                      <Text style={styles.commentName}>{item.first_name}</Text>
                      <Text style={styles.commentText}>{item.comment}</Text>
                      <Text style={styles.commentTime}>
                        {new Date(item.created_at).toLocaleString()}
                      </Text>
                    </View>
                  </View>
                )}
              />
            )}

            <View style={styles.commentInputRow}>
              <TextInput
                style={styles.commentInput}
                placeholder="Write a comment..."
                placeholderTextColor={theme.textMuted}
                value={newComment}
                onChangeText={setNewComment}
              />
              <TouchableOpacity
                onPress={handleAddComment}
                style={styles.sendButton}
              >
                <Ionicons name="send" size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bgApp },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: theme.primary,
    letterSpacing: -0.5,
  },
  headerActions: { flexDirection: "row", gap: 12 },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  listContainer: { paddingHorizontal: 16, paddingBottom: 120 },
  card: {
    backgroundColor: theme.bgCard,
    borderRadius: 20,
    marginBottom: 16,
    shadowColor: theme.textDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
    overflow: "hidden",
  },
  cardHeader: { flexDirection: "row", alignItems: "center", padding: 16 },
  avatarBorder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    padding: 2,
    marginRight: 12,
    backgroundColor: theme.bgCard,
    borderWidth: 1,
    borderColor: theme.borderSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarBorderOnline: {
    borderColor: "#2ECC71",
    borderWidth: 2,
    shadowColor: "#2ECC71",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarPlaceholder: {
    backgroundColor: theme.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarEmoji: { fontSize: 22 },
  initials: { fontSize: 18, fontWeight: "700", color: theme.primary },
  userInfo: { flex: 1 },
  userHeaderRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  userName: { fontSize: 16, fontWeight: "700", color: theme.textDark },
  presenceBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 8,
  },
  presenceDot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  presenceDotOnline: { backgroundColor: "#2ECC71" },
  presenceDotAway: { backgroundColor: "#F5A623" },
  presenceDotOffline: { backgroundColor: theme.textMuted },
  presenceText: { fontSize: 11, color: theme.primary, fontWeight: "700", textTransform: "capitalize" },
  time: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
  caption: {
    fontSize: 15,
    color: theme.textDark,
    paddingHorizontal: 16,
    paddingBottom: 12,
    lineHeight: 22,
  },
  mediaFrame: {
    width: "100%",
    height: 320,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  storyMedia: { width: "100%", height: "100%", backgroundColor: "#FFF" },
  soundToggle: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.borderSoft,
    gap: 20,
  },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontSize: 14, fontWeight: "600", color: theme.textMuted },
  emptyState: { alignItems: "center", marginTop: 80 },
  emptyText: { fontSize: 16, color: theme.textMuted, marginTop: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(11,21,39,0.4)",
    justifyContent: "flex-end",
  },
  createModal: {
    backgroundColor: theme.bgCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 40 : 20,
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: theme.textDark },
  previewMedia: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: "#000",
  },
  storyInput: {
    backgroundColor: theme.bgApp,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: theme.textDark,
    minHeight: 80,
  },
  visibilitySection: { marginTop: 16, marginBottom: 12 },
  visibilityTitle: { fontSize: 14, fontWeight: "700", color: theme.textDark, marginBottom: 8 },
  visibilityRow: { flexDirection: "row", gap: 10 },
  visibilityOption: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.borderSoft,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: theme.bgApp,
  },
  visibilityOptionActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  visibilityOptionText: { fontSize: 14, fontWeight: "600", color: theme.textMuted },
  visibilityOptionTextActive: { color: "#FFFFFF" },
  contactsSection: { marginBottom: 12 },
  contactsTitle: { fontSize: 13, fontWeight: "700", color: theme.textDark, marginBottom: 8 },
  contactsList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  contactChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: theme.bgApp,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  contactChipSelected: { backgroundColor: theme.primarySoft, borderColor: theme.primary },
  contactChipText: { fontSize: 13, color: theme.textDark, fontWeight: "600" },
  contactChipTextSelected: { color: theme.primary },
  createButton: {
    backgroundColor: theme.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  createButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  viewerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  viewerHeader: {
    position: "absolute",
    top: 48,
    right: 20,
    zIndex: 1,
    padding: 8,
  },
  viewerMedia: {
    width: "100%",
    height: "100%",
    backgroundColor: "#000",
  },
  commentModal: {
    backgroundColor: theme.bgCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === "ios" ? 40 : 20,
    maxHeight: "80%",
  },
  commentModalTitle: { fontSize: 20, fontWeight: "800", color: theme.textDark },
  commentsList: { marginBottom: 16 },
  emptyCommentsText: {
    textAlign: "center",
    color: theme.textMuted,
    marginVertical: 20,
  },
  commentItem: { flexDirection: "row", marginBottom: 16 },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 12 },
  commentAvatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  commentInitials: { fontSize: 14, fontWeight: "700", color: theme.primary },
  commentBubble: {
    flex: 1,
    backgroundColor: theme.bgApp,
    padding: 12,
    borderRadius: 16,
  },
  commentName: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.textDark,
    marginBottom: 4,
  },
  commentText: { fontSize: 14, color: theme.textDark, lineHeight: 20 },
  commentTime: {
    fontSize: 11,
    color: theme.textMuted,
    marginTop: 6,
    textAlign: "right",
  },
  commentInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.bgApp,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 48,
  },
  commentInput: { flex: 1, fontSize: 15, color: theme.textDark },
  sendButton: { marginLeft: 8, padding: 4 },
});
