// app/setup-profile-image.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  ScrollView, Platform, StatusBar, Alert, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '../utils/api';   // adjust path if needed – it’s one level up from app/

const brandColor = '#007AFF';
const brandColorDark = '#0055CC';
//const API_URL = 'http://192.168.236.156:3000'; // change to your actual backend URL

const AVATAR_OPTIONS = ['😎', '🦊', '🐼', '🐨', '🤖', '👽', '🐸', '🦁'];

export default function SetupProfileImage() {
  const { firstName, mobile, fromProfile } = useLocalSearchParams<{
    firstName?: string;
    mobile?: string;
    fromProfile?: string;
  }>();
  const displayName = firstName || 'User';

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [initials, setInitials] = useState(displayName.slice(0, 2).toUpperCase());
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [activeMethod, setActiveMethod] = useState<'image' | 'avatar' | 'initials' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Permission helpers
  const requestPermission = async (type: 'camera' | 'gallery') => {
    if (type === 'camera') {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      return status === 'granted';
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    return status === 'granted';
  };

  const pickImage = async () => {
    const hasPermission = await requestPermission('gallery');
    if (!hasPermission) {
      Alert.alert('Permission required', 'Allow access to your photos in Settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
      setActiveMethod('image');
      setSelectedAvatar(null);
    }
  };

  const takePhoto = async () => {
    const hasPermission = await requestPermission('camera');
    if (!hasPermission) {
      Alert.alert('Permission required', 'Allow camera access in Settings.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
      setActiveMethod('image');
      setSelectedAvatar(null);
    }
  };

  const selectAvatar = (avatar: string) => {
    setSelectedAvatar(avatar);
    setActiveMethod('avatar');
    setSelectedImage(null);
  };

  const useInitials = () => {
    setActiveMethod('initials');
    setSelectedImage(null);
    setSelectedAvatar(null);
  };

  // Upload / Save to backend
  const handleContinue = async () => {
    if (!activeMethod) {
      if (fromProfile === 'true') {
        router.back();
      } else {
        router.push({
          pathname: '/termsOfService&PP',
          params: { mobile },
        });
      }
      return;
    }

    if (!mobile && fromProfile !== 'true') {
      Alert.alert('Error', 'Mobile number is missing. Please go back and try again.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      // 1. RETRIEVE THE TOKEN SAVED DURING SIGNUP
      const token = await AsyncStorage.getItem('authToken'); 

      if (!token) {
        throw new Error('Authentication token missing. Please log in again.');
      }

      let response;

      if (activeMethod === 'image' && selectedImage) {
        const formData = new FormData();
        formData.append('profile_image', {
          uri: selectedImage,
          name: 'profile.jpg',
          type: 'image/jpeg',
        } as any);

        response = await fetch(`${API_URL}/user/update-profile`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`, // <--- ADDED THIS
          },
          body: formData,
        });
      } else {
        const body: any = { };
        if (activeMethod === 'avatar' && selectedAvatar) {
          body.avatar = selectedAvatar;
        } else if (activeMethod === 'initials') {
          body.initials = initials;
        }

        response = await fetch(`${API_URL}/user/update-profile`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`, // <--- ADDED THIS
          },
          body: JSON.stringify(body),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.msg || 'Failed to save profile');
      }

      if (fromProfile === 'true') {
        router.back();
      } else {
        router.push({
          pathname: '/termsOfService&PP',
          params: { mobile },
        });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={brandColor} />

      <LinearGradient
        colors={[brandColor, brandColorDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile Picture</Text>
          <Text style={styles.headerSubtitle}>How would you like to appear?</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Preview */}
        <View style={styles.previewContainer}>
          {activeMethod === 'image' && selectedImage ? (
            <Image source={{ uri: selectedImage }} style={styles.previewImage} />
          ) : activeMethod === 'avatar' && selectedAvatar ? (
            <View style={[styles.previewImage, styles.avatarPreview]}>
              <Text style={styles.avatarEmoji}>{selectedAvatar}</Text>
            </View>
          ) : activeMethod === 'initials' ? (
            <View style={[styles.previewImage, styles.initialsPreview]}>
              <Text style={styles.initialsText}>{initials}</Text>
            </View>
          ) : (
            <View style={[styles.previewImage, styles.placeholderPreview]}>
              <Ionicons name="person-circle-outline" size={80} color="#A0B3CC" />
            </View>
          )}
        </View>

        {/* Options Grid */}
        <View style={styles.optionsGrid}>
          <TouchableOpacity style={[styles.optionCard, { width: '31%' }]} onPress={pickImage} activeOpacity={0.7}>
            <View style={styles.optionIconBox}>
              <Ionicons name="images-outline" size={24} color={brandColor} />
            </View>
            <Text style={styles.optionText}>Upload</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.optionCard, { width: '31%' }]} onPress={takePhoto} activeOpacity={0.7}>
            <View style={styles.optionIconBox}>
              <Ionicons name="camera-outline" size={24} color={brandColor} />
            </View>
            <Text style={styles.optionText}>Camera</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.optionCard, { width: '31%' }]}
            onPress={() => {
              if (activeMethod === 'avatar' && selectedAvatar) {
                setSelectedAvatar(null);
                setActiveMethod(null);
              } else {
                selectAvatar(AVATAR_OPTIONS[0]);
              }
            }}
            activeOpacity={0.7}
          >
            <View style={styles.optionIconBox}>
              <MaterialIcons name="emoji-emotions" size={24} color={brandColor} />
            </View>
            <Text style={styles.optionText}>Avatar</Text>
          </TouchableOpacity>
        </View>

        {/* Avatar / Initials controls */}
        {activeMethod === 'avatar' && (
          <View style={styles.avatarSelector}>
            <Text style={styles.sectionTitle}>Choose your avatar</Text>
            <View style={styles.avatarRow}>
              {AVATAR_OPTIONS.map((avatar, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.avatarOption,
                    selectedAvatar === avatar && styles.avatarOptionSelected,
                  ]}
                  onPress={() => selectAvatar(avatar)}
                >
                  <Text style={styles.avatarEmojiSmall}>{avatar}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {activeMethod === 'initials' && (
          <View style={styles.initialsEditor}>
            <Text style={styles.sectionTitle}>Your initials</Text>
            <TextInput
              style={styles.initialsInput}
              value={initials}
              onChangeText={(text) => setInitials(text.toUpperCase().slice(0, 2))}
              maxLength={2}
              placeholder="AB"
              placeholderTextColor="#A0B3CC"
              autoCapitalize="characters"
            />
          </View>
        )}

        {/* Error message */}
        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        {/* Continue Button */}
        <TouchableOpacity
          style={[styles.continueButton, isLoading && { opacity: 0.6 }]}
          onPress={handleContinue}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={[brandColor, brandColorDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.btnGradient}
          >
            <Text style={styles.btnText}>
              {isLoading ? 'Saving…' : 'Continue'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4FF' },
  headerGradient: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 10 : 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: { alignItems: 'center' },
  backButton: {
    position: 'absolute',
    left: 0,
    top: Platform.OS === 'ios' ? 0 : 4,
    padding: 4,
  },
  headerTitle: {
    fontWeight: '800',
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
  },
  scrollContent: { paddingBottom: 40, paddingHorizontal: 20 },
  previewContainer: { alignItems: 'center', marginTop: 30, marginBottom: 30 },
  previewImage: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: brandColor,
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarPreview: { backgroundColor: '#E5F0FF' },
  avatarEmoji: { fontSize: 50 },
  initialsPreview: { backgroundColor: brandColor },
  initialsText: { fontSize: 42, fontWeight: '800', color: '#FFFFFF' },
  placeholderPreview: { backgroundColor: '#F4F7FA', borderColor: '#E2E8F0' },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  optionCard: {
    width: '47%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  optionIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E5F0FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  optionText: { fontSize: 15, fontWeight: '600', color: '#0A2540' },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0A2540',
    marginBottom: 12,
    marginTop: 8,
  },
  avatarSelector: { marginBottom: 24 },
  avatarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  avatarOption: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F4F7FA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarOptionSelected: { borderColor: brandColor, backgroundColor: '#E5F0FF' },
  avatarEmojiSmall: { fontSize: 22 },
  initialsEditor: { marginBottom: 24 },
  initialsInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    fontSize: 32,
    fontWeight: '800',
    color: '#0A2540',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: 100,
    alignSelf: 'center',
  },
  continueButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 20,
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  btnGradient: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  errorText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
});