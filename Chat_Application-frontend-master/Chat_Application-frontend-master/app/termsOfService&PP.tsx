import React, { useState } from 'react';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import {
    StyleSheet, Text, View, ScrollView, Platform, 
    StatusBar, TouchableOpacity, NativeSyntheticEvent, NativeScrollEvent
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../utils/api';

const brandColor = '#007AFF';
const brandColorDark = '#0055CC';

export default function TermsOfServiceAndPP() {
    const { mobile } = useLocalSearchParams<{ mobile?: string }>();
    const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
    const [isAccepted, setIsAccepted] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
        const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 30;
        if (isCloseToBottom && !hasScrolledToBottom) {
            setHasScrolledToBottom(true);
        }
    };

    const handleAcceptAndContinue = async () => {
        if (!isAccepted) return;
        if (!mobile) {
            setErrorMsg('Mobile number is missing. Please restart the signup process.');
            return;
        }

        setIsLoading(true);
        setErrorMsg('');

        try {
            const token = await AsyncStorage.getItem('authToken');
            if (!token) {
                throw new Error('Missing or invalid token. Please log in again.');
            }

            const response = await fetch(`${API_URL}/user/accept-terms`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({ mobile }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.msg || 'Failed to record acceptance');
            }

            // Navigate to main app
            router.replace('/dance');
        } catch (err: any) {
            setErrorMsg(err.message || 'Network error. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={brandColor} />
            
            <LinearGradient
                colors={[brandColor, brandColorDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.headerGradient}
            >
                <View style={styles.headerContent}>
                    <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.titleTxt}>Legal Agreements</Text>
                    <Text style={styles.descriptionTxt}>Terms of Service & Privacy Policy</Text>
                </View>
            </LinearGradient>

            <View style={styles.scrollWrapper}>
                <ScrollView
                    style={styles.textContainer}
                    contentContainerStyle={styles.scrollContent}
                    onScroll={handleScroll}
                    scrollEventThrottle={16}
                    showsVerticalScrollIndicator={true}
                >
                    <Text style={styles.sectionTitle}>1. Introduction</Text>
                    <Text style={styles.bodyText}>
                        Welcome to our platform. By creating an account or using our mobile application, 
                        you agree to be bound by these Terms of Service and our Privacy Policy. Please read 
                        them carefully before proceeding. If you do not agree to these terms, you must not 
                        access or use our services.
                    </Text>

                    <Text style={styles.sectionTitle}>2. Privacy Policy & Data Collection</Text>
                    <Text style={styles.bodyText}>
                        Your privacy matters to us. We collect essential profile data including your first name, 
                        email address, and mobile network coordinates to securely maintain your account profile. 
                        We do not pass, sell, or distribute your identity architecture to third-party ad networks 
                        without active explicit consent tokens.
                    </Text>

                    <Text style={styles.sectionTitle}>3. Account Credentials & Security</Text>
                    <Text style={styles.bodyText}>
                        You are entirely responsible for protecting your password. 
                        Any operations triggered under your authenticated session footprint are legally attributed 
                        to you. If you suspect credential leaks or unauthorized system penetration, notify local support 
                        immediately.
                    </Text>

                    <Text style={styles.sectionTitle}>4. Acceptable Use Policy</Text>
                    <Text style={styles.bodyText}>
                        You agree not to weaponize, reverse engineer, or scrape data assets out of the client layout frames. 
                        Malicious automation, payload injection, or synthetic load scaling configurations targeting our 
                        endpoints will trigger direct account suspension and block your associated hardware markers.
                    </Text>

                    <Text style={styles.sectionTitle}>5. Governing Law</Text>
                    <Text style={styles.bodyText}>
                        These operational boundaries, along with your platform usage terms, are strictly governed and 
                        interpreted under localized consumer laws and financial digital communication provisions.
                    </Text>

                    <View style={styles.endMarkerContainer}>
                        <MaterialIcons name="verified" size={20} color={brandColor} />
                        <Text style={styles.endMarkerText}>You have reached the end of the document.</Text>
                    </View>
                </ScrollView>
            </View>

            <View style={styles.footerContainer}>
                {!hasScrolledToBottom ? (
                    <View style={styles.scrollPromptRow}>
                        <Ionicons name="arrow-down-circle" size={18} color="#A0B3CC" />
                        <Text style={styles.promptText}>Please scroll to the bottom to unlock the agreement.</Text>
                    </View>
                ) : (
                    <TouchableOpacity 
                        style={styles.checkboxRow} 
                        onPress={() => setIsAccepted(prev => !prev)}
                        activeOpacity={0.7}
                    >
                        <MaterialIcons 
                            name={isAccepted ? 'check-box' : 'check-box-outline-blank'} 
                            size={24} 
                            color={isAccepted ? brandColor : '#627D98'} 
                        />
                        <Text style={styles.checkboxLabel}>
                            I have read and agree to the Terms & Privacy Policy
                        </Text>
                    </TouchableOpacity>
                )}

                {errorMsg ? (
                    <Text style={styles.errorText}>{errorMsg}</Text>
                ) : null}

                <TouchableOpacity
                    style={[styles.button, (!isAccepted || !hasScrolledToBottom || isLoading) && styles.btnDisabled]}
                    onPress={handleAcceptAndContinue}
                    disabled={!isAccepted || !hasScrolledToBottom || isLoading}
                    activeOpacity={0.8}
                >
                    <LinearGradient
                        colors={[brandColor, brandColorDark]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.btnGradient}
                    >
                        <Text style={styles.btnText}>
                            {isLoading ? 'Saving…' : 'Accept & Continue'}
                        </Text>
                    </LinearGradient>
                </TouchableOpacity>
            </View>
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
    headerContent: { position: 'relative', alignItems: 'center' },
    backButton: {
        position: 'absolute',
        left: 0,
        top: Platform.OS === 'ios' ? 0 : 4,
        padding: 4,
    },
    titleTxt: {
        fontWeight: '800',
        fontSize: 22,
        color: '#FFFFFF',
        marginBottom: 4,
        letterSpacing: 0.3,
    },
    descriptionTxt: {
        color: 'rgba(255,255,255,0.85)',
        fontSize: 13,
    },
    scrollWrapper: {
        flex: 1,
        marginHorizontal: 20,
        marginTop: 20,
        marginBottom: 10,
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: brandColorDark,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.04,
                shadowRadius: 12,
            },
            android: { elevation: 2 }
        }),
    },
    textContainer: { flex: 1 },
    scrollContent: { padding: 20 },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: '#0A2540',
        marginTop: 16,
        marginBottom: 8,
    },
    bodyText: {
        fontSize: 14,
        color: '#486581',
        lineHeight: 22,
        fontWeight: '500',
    },
    endMarkerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F4F7FA',
        padding: 12,
        borderRadius: 12,
        marginTop: 30,
        gap: 8,
    },
    endMarkerText: {
        fontSize: 12,
        color: brandColor,
        fontWeight: '700',
    },
    footerContainer: {
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: Platform.OS === 'ios' ? 10 : 20,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    scrollPromptRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F4F7FA',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginBottom: 14,
        gap: 8,
    },
    promptText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#627D98',
        textAlign: 'center',
    },
    checkboxRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
        paddingVertical: 6,
        gap: 10,
    },
    checkboxLabel: {
        flex: 1,
        fontSize: 14,
        fontWeight: '600',
        color: '#0A2540',
    },
    button: {
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: brandColorDark,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 4,
    },
    btnGradient: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
    btnDisabled: { opacity: 0.4 },
    btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
    errorText: {
        color: '#FF3B30',
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 10,
    },
});