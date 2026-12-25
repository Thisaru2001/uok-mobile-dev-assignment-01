import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    StyleSheet, Text, View, FlatList, TextInput,
    TouchableOpacity, Image, StatusBar, Platform, Modal, Pressable,
    Animated, ActivityIndicator, Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, router } from 'expo-router';
import { API_URL, getToken, getUserId } from '../../utils/api';
import * as Contacts from 'expo-contacts';

type HelloHomeScreenProps = {
    showOwnHeader?: boolean;
};

const theme = {
    bgApp: '#F4F7FB',
    bgCard: '#FFFFFF',
    primary: '#0055CC',
    primarySoft: '#E5EFFF',
    primaryHighlight: '#0A84FF',
    textDark: '#0B1527',
    textMuted: '#6B7A90',
    borderSoft: '#E8EEF5',
    success: '#00C853',
};

const FILTERS = ['All', 'Favorites', 'Groups'];
const AI_AVATAR_STORAGE_KEY = 'ai-chat-avatar';
const AI_FAVORITE_KEY_PREFIX = 'ai-chat-favorite';
const AI_CHAT_HISTORY_PREFIX = 'ai-chat-history';
const AI_AVATAR_FALLBACK = 'https://ui-avatars.com/api/?name=AI&background=0A84FF&color=fff';

export default function HelloHomeScreen({
    showOwnHeader = true,
}: HelloHomeScreenProps) {
    const [activeFilter, setActiveFilter] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [menuVisible, setMenuVisible] = useState(false);
    const [chats, setChats] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    
    // Multi-select state
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedChats, setSelectedChats] = useState<string[]>([]);

    const fabScale = useRef(new Animated.Value(1)).current;
    const menuFade = useRef(new Animated.Value(0)).current;
    const headerFade = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(headerFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, []);

    useEffect(() => {
        Animated.timing(menuFade, { toValue: menuVisible ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    }, [menuVisible]);

    useFocusEffect(
        useCallback(() => {
            fetchChats();

            // Refresh chat presence every 15 seconds while focused
            const presenceInterval = setInterval(fetchChats, 15000);

            return () => {
                clearInterval(presenceInterval);
            };
        }, [])
    );

    const fetchChats = async () => {
        try {
            const token = await getToken();
            const userId = await getUserId();
            if (!token || !userId) {
                setErrorMsg('You are not logged in.');
                setLoading(false);
                return;
            }

            const res = await fetch(`${API_URL}/chat`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!res.ok) throw new Error('Failed to load chats');

            const data = await res.json();
            const storedAiAvatar = await AsyncStorage.getItem(AI_AVATAR_STORAGE_KEY);
            const aiFavoriteKey = `${AI_FAVORITE_KEY_PREFIX}:${userId}`;
            const aiFavoriteStored = await AsyncStorage.getItem(aiFavoriteKey);
            const aiFavorite = aiFavoriteStored === 'true';
            const aiHistoryStorageKey = `${AI_CHAT_HISTORY_PREFIX}:ai-${userId}`;
            let aiHistoryMessages: any[] = [];
            try {
                const storedAiHistory = await AsyncStorage.getItem(aiHistoryStorageKey);
                if (storedAiHistory) {
                    const parsed = JSON.parse(storedAiHistory);
                    if (Array.isArray(parsed)) {
                        aiHistoryMessages = parsed;
                    }
                }
            } catch (e) {
                console.error('Home AI history read error:', e);
            }

            // Fetch local contacts to match names
            const { status: contactStatus } = await Contacts.requestPermissionsAsync();
            const localContactMap: Record<string, string> = {};
            if (contactStatus === 'granted') {
                try {
                    const { data: contacts } = await Contacts.getContactsAsync({
                        fields: [Contacts.Fields.PhoneNumbers],
                    });
                    contacts.forEach(contact => {
                        if (contact.phoneNumbers) {
                            contact.phoneNumbers.forEach(phone => {
                                if (phone.number) {
                                    let digits = phone.number.replace(/\D/g, '');
                                    if (digits.startsWith('94')) {
                                        digits = digits.slice(2);
                                    } else if (digits.startsWith('0')) {
                                        digits = digits.slice(1);
                                    }
                                    if (digits.length === 9 && digits.startsWith('7')) {
                                        const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();
                                        localContactMap[digits] = fullName || contact.name || '';
                                    }
                                }
                            });
                        }
                    });
                } catch (e) {
                    console.error('Home contacts read error:', e);
                }
            }

            // Map chats to UI format
            const mapped = data.map((chat: any) => {
                const mappedName = chat.isAiBot
                    ? 'Hello AI Bot'
                    : (chat.isGroup
                        ? chat.name
                        : (chat.otherUser ? (localContactMap[chat.otherUser.mobile] || chat.otherUser.first_name || 'Unknown') : 'Unknown'));

                const aiLatestMessage = chat.isAiBot && aiHistoryMessages.length > 0
                    ? aiHistoryMessages[aiHistoryMessages.length - 1]
                    : null;
                const latestMessage = chat.isAiBot ? aiLatestMessage : chat.lastMessage;
                const previewText = (() => {
                    if (!latestMessage?.message) return 'No messages yet';
                    const t = latestMessage.message_type;
                    if (t === 'voice') return '🎤 Voice message';
                    if (t === 'image') return '📷 Photo';
                    if (t === 'video') return '🎥 Video';
                    return latestMessage.message;
                })();

                const latestTimestamp = latestMessage?.sent_at ? new Date(latestMessage.sent_at).getTime() : 0;
                return {
                    id: chat.chatId.toString(),
                    name: mappedName,
                    message: previewText,
                    time: latestMessage?.sent_at
                        ? formatTime(latestMessage.sent_at)
                        : '',
                    status: latestMessage?.status || null,
                    unread: 0,
                    avatar: chat.isAiBot
                        ? (storedAiAvatar || AI_AVATAR_FALLBACK)
                        : (chat.isGroup
                            ? (chat.profileImageUrl ? (chat.profileImageUrl.startsWith('http') ? chat.profileImageUrl : `${API_URL}${chat.profileImageUrl}`) : null)
                            : (chat.otherUser?.profile_image_url ? (chat.otherUser.profile_image_url.startsWith('http') ? chat.otherUser.profile_image_url : `${API_URL}${chat.otherUser.profile_image_url}`) : null)),
                    avatarEmoji: chat.isAiBot ? '🤖' : (chat.otherUser?.avatar_emoji || null),
                    initials: chat.isAiBot
                        ? 'AI'
                        : (chat.otherUser?.initials || (mappedName !== 'Unknown' ? mappedName.charAt(0).toUpperCase() : '?')),
                    sender: latestMessage?.sender_id
                        ? (latestMessage.sender_id.toString() === userId ? 'me' : 'them')
                        : null,
                    favorite: chat.isAiBot ? aiFavorite : !!chat.isFavorite,
                    isGroup: chat.isGroup,
                    isAiBot: !!chat.isAiBot,
                    online: false,
                    otherUserId: chat.otherUser?.id?.toString(),
                    latestTimestamp,
                    // Track whether this chat has any messages and who created it
                    hasMessages: chat.isAiBot || !!chat.lastMessage || !!aiLatestMessage,
                    createdByMe: chat.isAiBot || (
                        chat.createdBy?.toString() === userId ||
                        chat.created_by?.toString() === userId
                    ),
                };
            });

            // Fetch presence for all other users
            const otherIds = [...new Set(mapped.map((c: any) => c.otherUserId).filter(Boolean))];
            if (otherIds.length > 0) {
                try {
                    const presRes = await fetch(`${API_URL}/presence?userIds=${otherIds.join(',')}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    });
                    if (presRes.ok) {
                        const presences = await presRes.json();
                        const presenceMap = new Map(presences.map((p: any) => [p.userId, p.status]));
                        mapped.forEach((c: any) => {
                            if (c.otherUserId) {
                                c.online = presenceMap.get(Number(c.otherUserId)) === 'online';
                            }
                        });
                    }
                } catch (e) {
                    console.error('Presence fetch error:', e);
                }
            }

            const sortedChats = mapped.sort((a: any, b: any) => b.latestTimestamp - a.latestTimestamp);
            setChats(sortedChats);
        } catch (err: any) {
            console.error(err);
            setErrorMsg(err.message || 'Network error');
        } finally {
            setLoading(false);
        }
    };

    const formatTime = (isoString: string) => {
        const date = new Date(isoString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        if (diffDays === 1) return 'Yesterday';
        return date.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' });
    };

    const filteredChats = chats.filter((chat) => {
        // Hide chats with no messages that the current user did NOT create.
        // This prevents User B from seeing User A in their list just because
        // A added them — B should only see A after A sends the first message.
        if (!chat.hasMessages && !chat.createdByMe && !chat.isGroup) return false;

        const searchLower = searchQuery.toLowerCase();
        const matchesSearch = searchQuery === '' || chat.name.toLowerCase().includes(searchLower) || chat.message.toLowerCase().includes(searchLower);
        if (!matchesSearch) return false;
        switch (activeFilter) {
            case 'Favorites': return chat.favorite;
            case 'Groups': return chat.isGroup;
            default: return true;
        }
    });

    const handleFabPress = () => {
        Animated.sequence([
            Animated.timing(fabScale, { toValue: 0.95, duration: 100, useNativeDriver: true }),
            Animated.spring(fabScale, { toValue: 1, friction: 4, useNativeDriver: true }),
        ]).start();
        router.push('/new-chat');
    };

    const renderCheckmark = (status: string) => {
        if (status === 'sent') return <MaterialCommunityIcons name="check" size={16} color={theme.textMuted} style={styles.receiptCheck} />;
        if (status === 'delivered') return <MaterialCommunityIcons name="check-all" size={16} color={theme.textMuted} style={styles.receiptCheck} />;
        if (status === 'read') return <MaterialCommunityIcons name="check-all" size={16} color={theme.primaryHighlight} style={styles.receiptCheck} />;
        return null;
    };

    const renderEmptyState = () => (
        <View style={styles.emptyState}>
            <View style={styles.emptyIconBox}>
                <Ionicons name="chatbubbles-outline" size={36} color={theme.primaryHighlight} />
            </View>
            <Text style={styles.emptyTitle}>No Chats Yet</Text>
            <Text style={styles.emptySub}>{errorMsg ? errorMsg : "Start a new conversation!"}</Text>
        </View>
    );

    const toggleSelection = (chatId: string) => {
        if (selectedChats.includes(chatId)) {
            const next = selectedChats.filter(id => id !== chatId);
            setSelectedChats(next);
            if (next.length === 0) setSelectionMode(false);
        } else {
            setSelectedChats([...selectedChats, chatId]);
        }
    };

    const handleBulkDelete = () => {
        Alert.alert(
            'Delete Chats',
            `Are you sure you want to delete ${selectedChats.length} chat(s)?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const token = await getToken();
                            await Promise.all(
                                selectedChats.map(id => 
                                    fetch(`${API_URL}/chat/${id}`, {
                                        method: 'DELETE',
                                        headers: { Authorization: `Bearer ${token}` }
                                    })
                                )
                            );
                            setSelectionMode(false);
                            setSelectedChats([]);
                            fetchChats();
                        } catch (err) {
                            console.error(err);
                            Alert.alert('Error', 'Failed to delete some chats');
                        }
                    }
                }
            ]
        );
    };

    const handleClearAll = () => {
        Alert.alert(
            'Clear All Chats',
            'Are you sure you want to delete ALL your chats? This cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Clear All',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const token = await getToken();
                            const allChatIds = chats.map(c => c.id);
                            await Promise.all(
                                allChatIds.map(id => 
                                    fetch(`${API_URL}/chat/${id}`, {
                                        method: 'DELETE',
                                        headers: { Authorization: `Bearer ${token}` }
                                    })
                                )
                            );
                            setSelectionMode(false);
                            setSelectedChats([]);
                            fetchChats();
                        } catch (err) {
                            console.error(err);
                            Alert.alert('Error', 'Failed to clear all chats');
                        }
                    }
                }
            ]
        );
    };

    const handleMenuAction = (action: 'new-group' | 'preferences') => {
        setMenuVisible(false);
        if (action === 'new-group') {
            router.push('/new-chat');
        } else {
            Alert.alert('Preferences', 'Preferences screen is coming soon.');
        }
    };

    const toggleFavorite = async (chatId: string) => {
        const chat = chats.find(c => c.id === chatId);
        if (!chat) return;

        if (chat.isAiBot) {
            try {
                const userId = await getUserId();
                if (!userId) throw new Error('User not authenticated');
                const aiFavoriteKey = `${AI_FAVORITE_KEY_PREFIX}:${userId}`;
                const nextFavorite = !chat.favorite;
                await AsyncStorage.setItem(aiFavoriteKey, nextFavorite ? 'true' : 'false');
                setChats(prev => prev.map(c => c.id === chatId ? { ...c, favorite: nextFavorite } : c));
            } catch (err) {
                console.error('AI favorite toggle error:', err);
                Alert.alert('Error', 'Could not update AI favorite');
            }
            return;
        }

        try {
            const token = await getToken();
            const res = await fetch(`${API_URL}/chat/${chatId}/favorite`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const data = await res.json();
                Alert.alert('Error', data.msg || 'Could not update favorite');
                return;
            }

            setChats(prev => prev.map(chat =>
                chat.id === chatId ? { ...chat, favorite: !chat.favorite } : chat
            ));
        } catch (err) {
            console.error(err);
            Alert.alert('Error', 'Could not update favorite');
        }
    };

    const renderChatItem = ({ item }: any) => {
        const isSelected = selectedChats.includes(item.id);
        
        return (
        <Animated.View
            style={{
                opacity: headerFade,
                transform: [{ translateY: headerFade.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
            }}
        >
            <TouchableOpacity
                style={[
                    styles.cardItem,
                    item.isAiBot && styles.aiBotCard,
                    isSelected && { backgroundColor: theme.primarySoft },
                ]}
                activeOpacity={0.7}
                onPress={() => {
                    if (selectionMode) {
                        toggleSelection(item.id);
                    } else if (item.isAiBot) {
                        router.push({
                            pathname: `/chat/${item.id}` as any,
                            params: {
                                name: 'Hello AI Bot',
                                avatar: item.avatar || '',
                                avatarEmoji: '🤖',
                                initials: 'AI',
                                isGroup: 'false',
                                otherUserId: '',
                            },
                        });
                    } else {
                        router.push({
                            pathname: `/chat/${item.id}` as any,
                            params: {
                                name: item.name,
                                avatar: item.avatar || '',
                                avatarEmoji: item.avatarEmoji || '',
                                initials: item.initials || '?',
                                isGroup: item.isGroup ? 'true' : 'false',
                                otherUserId: item.otherUserId,
                            },
                        });
                    }
                }}
                onLongPress={() => {
                    if (!selectionMode) {
                        setSelectionMode(true);
                        setSelectedChats([item.id]);
                    }
                }}
            >
                {selectionMode && (
                    <View style={{ marginRight: 12, justifyContent: 'center' }}>
                        <Ionicons 
                            name={isSelected ? "checkmark-circle" : "ellipse-outline"} 
                            size={24} 
                            color={isSelected ? theme.primary : theme.textMuted} 
                        />
                    </View>
                )}
                <View style={styles.avatarWrapper}>
                    {item.avatar ? (
                        <Image source={{ uri: item.avatar }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatar, styles.initialsAvatar]}>
                            <Text style={styles.initialsText}>{item.initials || '?'}</Text>
                        </View>
                    )}
                    {item.online && <View style={styles.statusDot} />}
                </View>

                <View style={styles.cardContent}>
                    <View style={styles.cardHeader}>
                        <Text style={styles.contactName} numberOfLines={1}>{item.name}</Text>
                        <View style={styles.cardHeaderActions}>
                            <TouchableOpacity
                                style={styles.favoriteButton}
                                onPress={(e) => {
                                    e.stopPropagation();
                                    toggleFavorite(item.id);
                                }}
                                hitSlop={8}
                            >
                                <Ionicons
                                    name={item.favorite ? 'star' : 'star-outline'}
                                    size={18}
                                    color={item.favorite ? '#FFC107' : theme.textMuted}
                                />
                            </TouchableOpacity>
                            <Text style={[styles.timeText, item.unread > 0 && styles.timeTextUnread]}>{item.time}</Text>
                        </View>
                    </View>
                    <View style={styles.cardFooter}>
                        {item.sender === 'me' && renderCheckmark(item.status || '')}
                        <Text
                            style={[styles.messagePreview, item.unread > 0 && styles.messagePreviewUnread]}
                            numberOfLines={1}
                        >
                            {item.isGroup && item.sender === 'them' ? (
                                <Text style={{ fontWeight: '600', color: theme.primary }}>{item.message.split(':')[0]}: </Text>
                            ) : null}
                            {item.isGroup && item.sender === 'them'
                                ? item.message.split(':').slice(1).join(':').trim()
                                : item.message}
                        </Text>
                        {item.unread > 0 && (
                            <View style={styles.unreadBadge}>
                                <Text style={styles.unreadBadgeText}>{item.unread > 9 ? '9+' : item.unread}</Text>
                            </View>
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        </Animated.View>
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="dark-content" backgroundColor={theme.bgApp} />

            {showOwnHeader && (
                <Animated.View style={[styles.appHeader, { opacity: headerFade }]}>
                    {selectionMode ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <TouchableOpacity onPress={() => { setSelectionMode(false); setSelectedChats([]); }} style={{ marginRight: 16 }}>
                                <Ionicons name="close" size={24} color={theme.textDark} />
                            </TouchableOpacity>
                            <Text style={[styles.headerTitle, { flex: 1, fontSize: 20 }]}>{selectedChats.length} Selected</Text>
                            <View style={styles.headerActions}>
                                <TouchableOpacity style={styles.iconButton} onPress={handleBulkDelete}>
                                    <Ionicons name="trash-outline" size={22} color="red" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ) : (
                        <>
                            <Text style={styles.headerTitle}>Hello</Text>
                            <View style={styles.headerActions}>
                                {/* <TouchableOpacity style={styles.iconButton} onPress={handleClearAll}>
                                    <Ionicons name="trash-bin-outline" size={22} color={theme.textDark} />
                                </TouchableOpacity> */}
                                <TouchableOpacity style={styles.iconButton} onPress={() => setMenuVisible(true)}>
                                    <Ionicons name="ellipsis-vertical" size={22} color={theme.textDark} />
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </Animated.View>
            )}

            <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
                <Pressable style={styles.modalOverlay} onPress={() => setMenuVisible(false)}>
                    <View style={styles.dropdownMenu}>
                        <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuAction('new-group')}>
                            <Ionicons name="create-outline" size={20} color={theme.primary} style={styles.menuIcon} />
                            <Text style={styles.menuText}>New Group</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.menuItem} onPress={() => handleMenuAction('preferences')}>
                            <Ionicons name="settings-outline" size={20} color={theme.primary} style={styles.menuIcon} />
                            <Text style={styles.menuText}>Preferences</Text>
                        </TouchableOpacity>
                    </View>
                </Pressable>
            </Modal>

            <View style={styles.fixedHeader}>
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={18} color={theme.primary} style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search messages..."
                        placeholderTextColor={theme.textMuted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                            <Ionicons name="close-circle" size={18} color={theme.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>
                <View style={styles.filterRow}>
                    {FILTERS.map((item) => {
                        const isActive = activeFilter === item;
                        return (
                            <TouchableOpacity
                                key={item}
                                style={[styles.pillButton, isActive && styles.pillActive]}
                                onPress={() => setActiveFilter(item)}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.pillText, isActive && styles.pillTextActive]}>{item}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={theme.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredChats}
                    keyExtractor={(item) => item.id}
                    ListEmptyComponent={renderEmptyState}
                    renderItem={renderChatItem}
                    contentContainerStyle={styles.listContainer}
                    showsVerticalScrollIndicator={false}
                />
            )}

            <Animated.View style={[styles.extendedFabContainer, { transform: [{ scale: fabScale }], bottom: 140 }]}>
                <TouchableOpacity style={styles.extendedFab} activeOpacity={0.9} onPress={handleFabPress}>
                    <Ionicons name="add" size={24} color={theme.bgCard} />
                    <Text style={styles.extendedFabText}>New</Text>
                </TouchableOpacity>
            </Animated.View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.bgApp },
    appHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 10 : 20, paddingBottom: 10,
    },
    headerTitle: { fontSize: 32, fontWeight: '800', color: theme.primary, letterSpacing: -0.5 },
    headerActions: { flexDirection: 'row', gap: 12 },
    iconButton: {
        width: 40, height: 40, borderRadius: 20, backgroundColor: theme.bgCard,
        alignItems: 'center', justifyContent: 'center',
        shadowColor: theme.textDark, shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05, shadowRadius: 5, elevation: 2,
    },
    fixedHeader: {},
    searchContainer: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: theme.bgCard,
        marginHorizontal: 20, marginTop: 10, marginBottom: 16, paddingHorizontal: 16,
        height: 50, borderRadius: 16,
        shadowColor: theme.primary, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04, shadowRadius: 12, elevation: 2,
    },
    searchIcon: { marginRight: 10 },
    searchInput: { flex: 1, fontSize: 15, fontWeight: '500', color: theme.textDark },
    filterRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 12 },
    pillButton: {
        paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20,
        backgroundColor: theme.bgCard, borderWidth: 1, borderColor: theme.borderSoft,
    },
    pillActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    pillText: { fontSize: 14, fontWeight: '600', color: theme.textMuted },
    pillTextActive: { color: theme.bgCard },
    listContainer: { paddingHorizontal: 20, paddingBottom: 140 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    cardItem: {
        flexDirection: 'row', backgroundColor: theme.bgCard, padding: 16, borderRadius: 20,
        marginBottom: 12,
        shadowColor: theme.textDark, shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.03, shadowRadius: 10, elevation: 1,
    },
    aiBotCard: {
        borderWidth: 1,
        borderColor: '#3B82F6',
        shadowColor: '#3B82F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: 4,
    },
    avatarWrapper: { position: 'relative', marginRight: 16 },
    avatar: { width: 54, height: 54, borderRadius: 18, backgroundColor: theme.primarySoft },
    initialsAvatar: { justifyContent: 'center', alignItems: 'center' },
    initialsText: { fontSize: 20, fontWeight: '800', color: theme.primary },
    statusDot: {
        position: 'absolute', bottom: -2, right: -2, width: 16, height: 16,
        borderRadius: 8, backgroundColor: theme.success, borderWidth: 3, borderColor: theme.bgCard,
    },
    cardContent: { flex: 1, justifyContent: 'center' },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    cardHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    favoriteButton: { padding: 4 },
    contactName: { fontSize: 17, fontWeight: '700', color: theme.textDark, flex: 1, marginRight: 10, letterSpacing: -0.3 },
    timeText: { fontSize: 12, fontWeight: '600', color: theme.textMuted },
    timeTextUnread: { color: theme.primaryHighlight },
    cardFooter: { flexDirection: 'row', alignItems: 'center' },
    receiptCheck: { marginRight: 6 },
    messagePreview: { flex: 1, fontSize: 14, color: theme.textMuted, fontWeight: '500', paddingRight: 10 },
    messagePreviewUnread: { color: theme.textDark, fontWeight: '700' },
    unreadBadge: {
        backgroundColor: theme.primaryHighlight, minWidth: 22, height: 22, borderRadius: 11,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6,
    },
    unreadBadgeText: { color: theme.bgCard, fontSize: 11, fontWeight: '800' },
    extendedFabContainer: { position: 'absolute', right: 20, zIndex: 10 },
    extendedFab: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary,
        paddingHorizontal: 20, paddingVertical: 14, borderRadius: 30,
        shadowColor: theme.primaryHighlight, shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
    },
    extendedFabText: { color: theme.bgCard, fontSize: 16, fontWeight: '700', marginLeft: 6 },
    emptyState: { alignItems: 'center', justifyContent: 'center', marginTop: 80 },
    emptyIconBox: {
        width: 80, height: 80, borderRadius: 40, backgroundColor: theme.primarySoft,
        alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    },
    emptyTitle: { fontSize: 20, fontWeight: '800', color: theme.textDark, marginBottom: 8 },
    emptySub: { fontSize: 15, color: theme.textMuted, fontWeight: '500' },
    modalOverlay: {
        flex: 1, backgroundColor: 'rgba(11, 21, 39, 0.4)',
        justifyContent: 'flex-start', alignItems: 'flex-end',
    },
    dropdownMenu: {
        marginTop: Platform.OS === 'ios' ? 70 : 60, marginRight: 20,
        backgroundColor: theme.bgCard, borderRadius: 16, paddingVertical: 8, width: 220,
        shadowColor: theme.textDark, shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15, shadowRadius: 20, elevation: 10,
    },
    menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 },
    menuIcon: { marginRight: 12 },
    menuText: { fontSize: 16, fontWeight: '600', color: theme.textDark },
});