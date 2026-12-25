// app/dance.tsx
import React, { useEffect, useRef } from 'react';
import { 
    StyleSheet, Text, View, StatusBar, TouchableOpacity, 
    Animated, Dimensions, Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const brandColor = '#007AFF';
const brandColorDark = '#0055CC';
const ambientBlue = '#84C1FF';
const skyBlue = '#D6E4FF';
const deepNavy = '#0A2540';
const slateGray = '#486581';

export default function DanceIntro() {
    const orb1X = useRef(new Animated.Value(0)).current;
    const orb1Y = useRef(new Animated.Value(0)).current;
    const orb2X = useRef(new Animated.Value(0)).current;
    const orb2Y = useRef(new Animated.Value(0)).current;
    const pulseScale = useRef(new Animated.Value(1)).current;

    const contentFade = useRef(new Animated.Value(0)).current;
    const contentSlide = useRef(new Animated.Value(40)).current;
    const buttonScale = useRef(new Animated.Value(0.9)).current;

    useEffect(() => {
        const createDanceLoop = (animatedVal: Animated.Value, toValue: number, duration: number) => {
            return Animated.loop(
                Animated.sequence([
                    Animated.timing(animatedVal, { toValue, duration, useNativeDriver: true }),
                    Animated.timing(animatedVal, { toValue: -toValue, duration: duration * 1.2, useNativeDriver: true }),
                    Animated.timing(animatedVal, { toValue: 0, duration, useNativeDriver: true })
                ])
            );
        };

        Animated.parallel([
            createDanceLoop(orb1X, width * 0.22, 6500),
            createDanceLoop(orb1Y, height * 0.12, 8500),
            createDanceLoop(orb2X, -width * 0.18, 7500),
            createDanceLoop(orb2Y, -height * 0.18, 9500),
            
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseScale, { toValue: 1.05, duration: 2500, useNativeDriver: true }),
                    Animated.timing(pulseScale, { toValue: 0.97, duration: 2500, useNativeDriver: true })
                ])
            )
        ]).start();

        Animated.stagger(180, [
            Animated.timing(contentFade, { toValue: 1, duration: 800, useNativeDriver: true }),
            Animated.timing(contentSlide, { toValue: 0, duration: 800, useNativeDriver: true }),
            Animated.spring(buttonScale, { toValue: 1, friction: 6, tension: 40, useNativeDriver: true })
        ]).start();
    }, []);

    const handleEnterChat = () => {
        // Corrected Route targeting the /home path directly
        router.replace('/home');
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

            <LinearGradient
                colors={['#FFFFFF', '#F5F8FF', '#EBF2FF']}
                style={StyleSheet.absoluteFillObject}
            />

            <Animated.View 
                style={[
                    styles.blurOrb, 
                    styles.orbPrimaryBlue, 
                    { transform: [{ translateX: orb1X }, { translateY: orb1Y }] }
                ]} 
            />
            <Animated.View 
                style={[
                    styles.blurOrb, 
                    styles.orbSkyBlue, 
                    { transform: [{ translateX: orb2X }, { translateY: orb2Y }] }
                ]} 
            />

            <SafeAreaView style={styles.safeArea}>
                <View style={styles.topSpacer} />

                <View style={styles.centerGraphicWrapper}>
                    <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseScale }] }]}>
                        <LinearGradient
                            colors={['rgba(0,122,255,0.08)', 'transparent']}
                            style={styles.ringGradient}
                        />
                    </Animated.View>

                    <Animated.View style={[styles.mainIconContainer, { transform: [{ scale: pulseScale }] }]}>
                        <LinearGradient
                            colors={[brandColor, brandColorDark]}
                            style={styles.iconGradient}
                        >
                            <MaterialCommunityIcons name="lightning-bolt" size={48} color="#FFFFFF" />
                        </LinearGradient>

                        <View style={[styles.miniBubble, styles.bubbleLeft]}>
                            <Ionicons name="chatbubble-ellipses" size={20} color={brandColor} />
                        </View>
                        <View style={[styles.miniBubble, styles.bubbleRight]}>
                            <Ionicons name="sparkles" size={18} color="#FFB000" />
                        </View>
                    </Animated.View>
                </View>

                <Animated.View 
                    style={[
                        styles.textBlock, 
                        { opacity: contentFade, transform: [{ translateY: contentSlide }] }
                    ]}
                >
                    <Text style={styles.superTitle}>EXPERIENCE THE VIBE</Text>
                    <Text style={styles.mainTitle}>
                        Feel the Rhythm of {'\n'}
                        <Text style={styles.highlightText}>Conversations</Text>
                    </Text>
                    <Text style={styles.subtitle}>
                        Connect instantly with vibrant audio rooms, instant encryption messaging, and fluid dynamic chat feeds custom tailored for you.
                    </Text>
                </Animated.View>

                <Animated.View 
                    style={[
                        styles.footerWrapper, 
                        { opacity: contentFade, transform: [{ scale: buttonScale }] }
                    ]}
                >
                    <TouchableOpacity 
                        activeOpacity={0.85} 
                        style={styles.actionButton}
                        onPress={handleEnterChat}
                    >
                        <LinearGradient
                            colors={[brandColor, brandColorDark]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.btnGradient}
                        >
                            <Text style={styles.btnText}>Let's Step In</Text>
                            <Ionicons name="flash" size={18} color="#FFFFFF" style={styles.btnIcon} />
                        </LinearGradient>
                    </TouchableOpacity>
                    
                    <Text style={styles.securePromptText}>
                        <Ionicons name="shield-checkmark" size={12} color="rgba(10, 37, 64, 0.4)" /> Fully secured peer network framework.
                    </Text>
                </Animated.View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    safeArea: { flex: 1, justifyContent: 'space-between' },
    topSpacer: { height: 24 },
    blurOrb: {
        position: 'absolute',
        width: width * 0.8,
        height: width * 0.8,
        borderRadius: (width * 0.8) / 2,
        opacity: 0.12,
    },
    orbPrimaryBlue: {
        top: height * 0.12,
        left: -40,
        backgroundColor: ambientBlue,
        ...Platform.select({ ios: { shadowColor: ambientBlue, shadowRadius: 100, shadowOpacity: 0.8 } })
    },
    orbSkyBlue: {
        bottom: height * 0.3,
        right: -50,
        backgroundColor: skyBlue,
        ...Platform.select({ ios: { shadowColor: skyBlue, shadowRadius: 100, shadowOpacity: 0.8 } })
    },
    centerGraphicWrapper: { alignItems: 'center', justifyContent: 'center', marginTop: 10 },
    pulseRing: { position: 'absolute', width: 220, height: 220, borderRadius: 110, alignItems: 'center', justifyContent: 'center' },
    ringGradient: { width: '100%', height: '100%', borderRadius: 110, borderWidth: 1.5, borderColor: 'rgba(0,122,255,0.1)' },
    mainIconContainer: {
        width: 110,
        height: 110,
        borderRadius: 55,
        backgroundColor: '#FFFFFF',
        padding: 6,
        position: 'relative',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: brandColor,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 4,
    },
    iconGradient: {
        width: '100%',
        height: '100%',
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: brandColorDark,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 6,
    },
    miniBubble: {
        position: 'absolute',
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 14,
        padding: 8,
        shadowColor: brandColorDark,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
        elevation: 3,
    },
    bubbleLeft: { bottom: -4, left: -14 },
    bubbleRight: { top: -4, right: -10 },
    textBlock: { paddingHorizontal: 32, alignItems: 'center', marginVertical: 10 },
    superTitle: { fontSize: 12, fontWeight: '800', color: brandColor, letterSpacing: 3, marginBottom: 12 },
    mainTitle: { fontSize: 32, fontWeight: '900', color: deepNavy, textAlign: 'center', lineHeight: 40, letterSpacing: -0.5 },
    highlightText: { color: brandColor },
    subtitle: { fontSize: 14, color: slateGray, textAlign: 'center', lineHeight: 22, marginTop: 16, fontWeight: '500' },
    footerWrapper: { paddingHorizontal: 32, paddingBottom: Platform.OS === 'ios' ? 30 : 40, alignItems: 'center', width: '100%' },
    actionButton: {
        width: '100%',
        borderRadius: 20,
        overflow: 'hidden',
        shadowColor: brandColor,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 14,
        elevation: 6,
    },
    btnGradient: { flexDirection: 'row', paddingVertical: 18, alignItems: 'center', justifyContent: 'center', gap: 8 },
    btnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
    btnIcon: { marginTop: 1 },
    securePromptText: { fontSize: 11, color: 'rgba(10, 37, 64, 0.45)', marginTop: 16, fontWeight: '600', letterSpacing: 0.2 },
});