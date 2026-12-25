// app/welcome.tsx
import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Animated,
    Dimensions,
    StatusBar,
    Pressable,
    ImageBackground,
    Image,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import * as NavigationBar from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');
const brandColor = '#007AFF';
const brandColorDark = '#0055CC';

export default function WelcomeScreen() {
    // Animation refs
    const fadeAnim1 = useRef(new Animated.Value(0)).current;
    const fadeAnim2 = useRef(new Animated.Value(0)).current;
    const fadeAnim3 = useRef(new Animated.Value(0)).current;
    const slideAnim1 = useRef(new Animated.Value(40)).current;
    const slideAnim2 = useRef(new Animated.Value(30)).current;
    const slideAnim3 = useRef(new Animated.Value(20)).current;
    const buttonScale = useRef(new Animated.Value(1)).current;

    // --- Navigation bar colour (Android, edge‑to‑edge safe) ---
    useEffect(() => {
        if (Platform.OS === 'android') {
            SystemUI.setBackgroundColorAsync(brandColor);
            NavigationBar.setButtonStyleAsync('light');
        }
    }, []);

    // ✅ INSTANT AUTH CHECK – redirect logged‑in users directly to the app
    useEffect(() => {
        const checkToken = async () => {
            const token = await AsyncStorage.getItem('authToken');
            if (token) {
                router.replace('/home');
            }
        };
        checkToken();
    }, []);

    // Staggered entrance animations
    useEffect(() => {
        Animated.stagger(200, [
            Animated.parallel([
                Animated.timing(fadeAnim1, { toValue: 1, duration: 600, useNativeDriver: true }),
                Animated.timing(slideAnim1, { toValue: 0, duration: 600, useNativeDriver: true }),
            ]),
            Animated.parallel([
                Animated.timing(fadeAnim2, { toValue: 1, duration: 600, useNativeDriver: true }),
                Animated.timing(slideAnim2, { toValue: 0, duration: 600, useNativeDriver: true }),
            ]),
            Animated.parallel([
                Animated.timing(fadeAnim3, { toValue: 1, duration: 600, useNativeDriver: true }),
                Animated.timing(slideAnim3, { toValue: 0, duration: 600, useNativeDriver: true }),
            ]),
        ]).start();
    }, []);

    const handlePressIn = () => {
        Animated.spring(buttonScale, { toValue: 0.95, useNativeDriver: true }).start();
    };

    const handlePressOut = () => {
        Animated.spring(buttonScale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    };

    const handleNext = () => {
        router.push('/login');
    };

    return (
        <SafeAreaView style={styles.safe}>
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <View style={styles.container}>
                {/* Top Graphic */}
                <Animated.View style={[styles.graphicContainer, { opacity: fadeAnim1, transform: [{ translateY: slideAnim1 }] }]}>
                    <LinearGradient
                        colors={[brandColor, brandColorDark]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.heroCircle}
                    >
                        <ImageBackground
                            source={require('../assets/images/wallpaper.png')}
                            style={styles.backgroundImage}
                            imageStyle={styles.backgroundImageStyle}
                        />
                    </LinearGradient>
                    <View style={styles.heroCircleOverlay}>
                        <Image
                            source={require('../assets/images/logo.png')}
                            style={styles.logoImage}
                            resizeMode="contain"
                        />
                    </View>
                </Animated.View>

                {/* Typography */}
                <View style={styles.contentBlock}>
                    <Animated.View style={{ opacity: fadeAnim2, transform: [{ translateY: slideAnim2 }] }}>
                        <Text style={styles.overline}>WELCOME TO HELLO</Text>
                        <Text style={styles.headline}>
                            Experience the{'\n'}
                            future of <Text style={styles.highlightText}>connection.</Text>
                        </Text>
                        <Text style={styles.bodyText}>
                            Join a global community where conversations are fluid, secure, and tailored entirely around you.
                        </Text>
                    </Animated.View>
                </View>

                {/* Footer with Button */}
                <Animated.View style={[styles.footer, { opacity: fadeAnim3, transform: [{ translateY: slideAnim3 }] }]}>
                    <Animated.View style={{ transform: [{ scale: buttonScale }], width: '100%' }}>
                        <Pressable
                            onPressIn={handlePressIn}
                            onPressOut={handlePressOut}
                            onPress={handleNext}
                            style={styles.nextButton}
                        >
                            <Text style={styles.nextButtonText}>Get Started</Text>
                            <View style={styles.arrowIconCircle}>
                                <MaterialIcons name="arrow-forward" size={24} color={brandColor} />
                            </View>
                        </Pressable>
                    </Animated.View>
                </Animated.View>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#FFFFFF' },
    container: { flex: 1, justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF' },
    graphicContainer: {
        width: width,
        height: height * 0.42,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroCircle: {
        width: width * 1.3,
        height: width * 1.3,
        borderRadius: (width * 1.3) / 2,
        position: 'absolute',
        top: -width * 0.45,
        overflow: 'hidden',
    },
    backgroundImage: {
        flex: 1,
        width: '100%',
        height: '100%',
    },
    backgroundImageStyle: {
        opacity: 0.15,
        backgroundColor: 'rgba(240, 241, 242, 0.2)',
    },
    heroCircleOverlay: {
        width: 130,
        height: 130,
        borderRadius: 65,
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderWidth: 4,
        borderColor: 'rgba(255,255,255,0.4)',
        marginTop: 50,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: brandColorDark,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
        elevation: 8,
    },
    logoImage: {
        width: '70%',
        height: '70%',
    },
    contentBlock: {
        width: '100%',
        paddingHorizontal: 32,
        alignItems: 'flex-start',
    },
    overline: {
        fontSize: 12,
        fontWeight: '800',
        color: brandColor,
        letterSpacing: 2,
        marginBottom: 12,
    },
    headline: {
        fontSize: 36,
        fontWeight: '800',
        color: '#0A2540',
        lineHeight: 44,
        letterSpacing: -0.5,
    },
    highlightText: {
        color: brandColor,
    },
    bodyText: {
        fontSize: 16,
        color: '#627D98',
        lineHeight: 24,
        marginTop: 16,
        fontWeight: '400',
    },
    footer: {
        width: '100%',
        paddingHorizontal: 32,
        paddingBottom: 120,
        alignItems: 'center',
    },
    nextButton: {
        backgroundColor: brandColor,
        width: '100%',
        height: 64,
        borderRadius: 32,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 32,
        paddingRight: 8,
        shadowColor: brandColorDark,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 6,
    },
    nextButtonText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 0.2,
    },
    arrowIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
    },
});