//index.tsx
import React, { useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, Animated, Dimensions, StatusBar, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');
const brandColor = '#007AFF';
const brandColorDark = '#0055CC';

export default function WelcomeScreen() {
    const logoScale   = useRef(new Animated.Value(0)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const titleY      = useRef(new Animated.Value(30)).current;
    const titleOp     = useRef(new Animated.Value(0)).current;
    const subY        = useRef(new Animated.Value(20)).current;
    const subOp       = useRef(new Animated.Value(0)).current;
    const dotsOp      = useRef(new Animated.Value(0)).current;
    const ring1Scale  = useRef(new Animated.Value(0.6)).current;
    const ring1Op     = useRef(new Animated.Value(0.6)).current;
    const ring2Scale  = useRef(new Animated.Value(0.6)).current;
    const ring2Op     = useRef(new Animated.Value(0.4)).current;

    const hasNavigated = useRef(false);

    useEffect(() => {
        // Ripple ring 1
        Animated.loop(
            Animated.parallel([
                Animated.sequence([
                    Animated.timing(ring1Scale, { toValue: 3.0, duration: 1800, useNativeDriver: true }),
                    Animated.timing(ring1Scale, { toValue: 0.6, duration: 0, useNativeDriver: true }),
                ]),
                Animated.sequence([
                    Animated.timing(ring1Op, { toValue: 0, duration: 1800, useNativeDriver: true }),
                    Animated.timing(ring1Op, { toValue: 0.6, duration: 0, useNativeDriver: true }),
                ]),
            ])
        ).start();

        // Ripple ring 2 (offset)
        setTimeout(() => {
            Animated.loop(
                Animated.parallel([
                    Animated.sequence([
                        Animated.timing(ring2Scale, { toValue: 3.0, duration: 1800, useNativeDriver: true }),
                        Animated.timing(ring2Scale, { toValue: 0.6, duration: 0, useNativeDriver: true }),
                    ]),
                    Animated.sequence([
                        Animated.timing(ring2Op, { toValue: 0, duration: 1800, useNativeDriver: true }),
                        Animated.timing(ring2Op, { toValue: 0.4, duration: 0, useNativeDriver: true }),
                    ]),
                ])
            ).start();
        }, 600);

        // Entrance sequence
        Animated.sequence([
            Animated.delay(300),
            Animated.parallel([
                Animated.spring(logoScale, { toValue: 1, friction: 6, tension: 50, useNativeDriver: true }),
                Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
            ]),
            Animated.delay(200),
            Animated.parallel([
                Animated.timing(titleY, { toValue: 0, duration: 500, useNativeDriver: true }),
                Animated.timing(titleOp, { toValue: 1, duration: 500, useNativeDriver: true }),
            ]),
            Animated.delay(150),
            Animated.parallel([
                Animated.timing(subY, { toValue: 0, duration: 400, useNativeDriver: true }),
                Animated.timing(subOp, { toValue: 1, duration: 400, useNativeDriver: true }),
            ]),
            Animated.delay(200),
            Animated.timing(dotsOp, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]).start();

      // After animation, decide where to go
  const timer = setTimeout(async () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;

    try {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
         router.replace('/home');
      } else {
        router.replace('/welcome');
      }
    } catch (err) {
      router.replace('/welcome');
    }
  }, 4000);

    return () => clearTimeout(timer);
  }, []);

    return (
        <SafeAreaView style={styles.safe}>
            <StatusBar barStyle="light-content" backgroundColor={brandColor} />
            <LinearGradient
                colors={[brandColor, brandColorDark, '#003A99']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.container}
            >
                {/* Decorative background shapes */}
                <View style={styles.bgCircle1} />
                <View style={styles.bgCircle2} />
                <View style={styles.bgCircle3} />

                {/* Center content */}
                <View style={styles.center}>
                    {/* Ripple rings */}
                    <Animated.View style={[styles.ring, { transform: [{ scale: ring1Scale }], opacity: ring1Op }]} />
                    <Animated.View style={[styles.ring, styles.ring2, { transform: [{ scale: ring2Scale }], opacity: ring2Op }]} />

                    {/* Logo */}
                    <Animated.View style={[styles.logoWrapper, {
                        transform: [{ scale: logoScale }],
                        opacity: logoOpacity,
                    }]}>
                        <Image
                            source={require('../assets/images/logo.png')}
                            style={styles.logo}
                            resizeMode="contain"
                        />
                    </Animated.View>

                    {/* App name */}
                    <Animated.Text style={[styles.appName, {
                        transform: [{ translateY: titleY }],
                        opacity: titleOp,
                    }]}>
                        Hello
                    </Animated.Text>

                    {/* Tagline */}
                    <Animated.Text style={[styles.tagline, {
                        transform: [{ translateY: subY }],
                        opacity: subOp,
                    }]}>
                        Connect. Chat. Belong.
                    </Animated.Text>
                </View>

                {/* Loading dots */}
                <Animated.View style={[styles.dotsRow, { opacity: dotsOp }]}>
                    <LoadingDot delay={0} />
                    <LoadingDot delay={200} />
                    <LoadingDot delay={400} />
                </Animated.View>

                {/* Footer */}
                <Animated.Text style={[styles.bottomTxt, { opacity: subOp }]}>
                    Powered by Antaxis.
                </Animated.Text>
            </LinearGradient>
        </SafeAreaView>
    );
}

function LoadingDot({ delay }: { delay: number }) {
    const anim = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.delay(delay),
                Animated.timing(anim, { toValue: 1, duration: 400, useNativeDriver: true }),
                Animated.timing(anim, { toValue: 0.3, duration: 400, useNativeDriver: true }),
            ])
        ).start();
    }, []);

    return <Animated.View style={[styles.dot, { opacity: anim }]} />;
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: brandColor },
    container: { flex: 1, alignItems: 'center', justifyContent: 'center' },

    bgCircle1: {
        position: 'absolute', width: width * 0.9, height: width * 0.9,
        borderRadius: width * 0.45, backgroundColor: 'rgba(255,255,255,0.04)',
        top: -width * 0.3, right: -width * 0.2,
    },
    bgCircle2: {
        position: 'absolute', width: width * 0.7, height: width * 0.7,
        borderRadius: width * 0.35, backgroundColor: 'rgba(255,255,255,0.05)',
        bottom: -width * 0.2, left: -width * 0.15,
    },
    bgCircle3: {
        position: 'absolute', width: width * 0.4, height: width * 0.4,
        borderRadius: width * 0.2, backgroundColor: 'rgba(255,255,255,0.04)',
        bottom: height * 0.2, right: -width * 0.1,
    },

    center: { alignItems: 'center', justifyContent: 'center' },

    ring: {
        position: 'absolute',
        width: 180, height: 180, borderRadius: 90,
        borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)',
        top: '-10%',
  //  left: '50%',
    // marginLeft: -90,  // half of width (180/2)
    // marginTop: -90,   // half of height (180/2)
        
    },
    ring2: { borderColor: 'rgba(255,255,255,0.25)' },

    logoWrapper: {
        width: 130, height: 130, borderRadius: 65,
        backgroundColor: 'rgba(255,255,255,0.95)',
        justifyContent: 'center', alignItems: 'center',
        overflow: 'hidden',
        borderWidth: 3, borderColor: 'rgba(255,255,255,0.6)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
        elevation: 16,
    },
    logo: { width: '85%', height: '85%' },

    appName: {
        marginTop: 28,
        fontSize: 38,
        fontWeight: '800',
        color: '#fff',
        letterSpacing: 1.5,
        textAlign: 'center',
    },
    tagline: {
        marginTop: 10,
        fontSize: 16,
        color: 'rgba(255,255,255,0.8)',
        letterSpacing: 1,
        textAlign: 'center',
    },

    dotsRow: {
        position: 'absolute',
        bottom: 80,
        flexDirection: 'row',
        gap: 10,
    },
    dot: {
        width: 8, height: 8, borderRadius: 4,
        backgroundColor: 'rgba(255,255,255,0.85)',
    },

    bottomTxt: {
        position: 'absolute',
        bottom: 36,
        fontSize: 12,
        color: 'rgba(255,255,255,0.45)',
        letterSpacing: 0.5,
    },
});