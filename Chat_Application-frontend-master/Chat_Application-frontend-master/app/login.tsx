import React, { useState, useRef, useEffect } from "react";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Animated,
  StatusBar,
  TouchableOpacity,
  LayoutChangeEvent,
  ImageBackground,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../utils/api";   // ✅ add this

const brandColor = "#007AFF";
const brandColorDark = "#0055CC";

export default function Login() {
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const scrollViewRef = useRef<ScrollView>(null);
  const mobileRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const inputY = useRef<Record<string, number>>({});

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 700, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 50, useNativeDriver: true, delay: 200 }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 2200, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 2200, useNativeDriver: true }),
        ]),
      ),
    ]).start();
  }, []);

  const handleLayout = (key: string) => (e: LayoutChangeEvent) => {
    inputY.current[key] = e.nativeEvent.layout.y;
  };

  const scrollToInput = (key: string) => {
    const y = inputY.current[key];
    if (y == null) return;
    scrollViewRef.current?.scrollTo({ y: y - 120, animated: true });
  };

  const mobileOk = mobile.length === 9 && /^7\d{8}$/.test(mobile);
  const passwordOk = password.length >= 6;

  const handleLogin = async () => {
    setErrorMsg("");

    if (!mobileOk) {
      setErrorMsg("Please enter a valid mobile number");
      return;
    }
    if (!passwordOk) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/user/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, passkey: password }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.msg || "Invalid credentials");

      // Try to register push notifications (safe in Expo Go)
      // try {
      //   const { registerForPushNotificationsAsync } = require("../utils/notifications");
      //   const expoPushToken = await registerForPushNotificationsAsync();
      //   if (expoPushToken) {
      //     await fetch(`${API_URL}/user/push-token`, {
      //       method: "POST",
      //       headers: {
      //         "Content-Type": "application/json",
      //         Authorization: `Bearer ${data.token}`,
      //       },
      //       body: JSON.stringify({ token: expoPushToken }),
      //     });
      //   }
      // } catch (err) {
      //   console.log("Push token not sent (Expo Go or error):", err);
      // }

      await AsyncStorage.setItem("authToken", data.token);
      await AsyncStorage.setItem("userId", data.user.id.toString());
      await AsyncStorage.setItem("mobile", data.user.mobile);
      router.replace("/dance");
    } catch (err: any) {
      setErrorMsg(err.message || "Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBiometricAuth = () => {
    Alert.alert(
      "Coming Soon",
      "Biometric login will be available in a future update.",
      [{ text: "OK" }],
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={brandColor} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
      >
        <ImageBackground
          source={require("../assets/images/wallpaper.png")}
          style={{ flex: 1, backgroundColor: "#F0F4FF" }}
          imageStyle={{ opacity: 0.15 }}
        >
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {/* ── Header Area ── */}
            <LinearGradient
              colors={[brandColor, brandColorDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.headerGradient}
            >
              <Animated.View style={[styles.headerContent, { opacity: fadeAnim }]}>
                <View style={styles.logoContainer}>
                  <Animated.View style={[styles.logoGlow, { opacity: glowAnim }]} />
                  <Image
                    source={require("../assets/images/logo.png")}
                    style={styles.img}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.titleTxt}>Welcome Back</Text>
                <Text style={styles.descriptionTxt}>
                  Sign in with your Sri Lankan mobile number
                </Text>
              </Animated.View>
            </LinearGradient>

            {/* ── Credential Card ── */}
            <Animated.View
              style={[
                styles.formContainer,
                { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] },
              ]}
            >
              <View style={styles.glassCard}>
                {/* Sri Lankan Mobile Field with locked +94 */}
                <View style={styles.inputContainer} onLayout={handleLayout("mobile")}>
                  <FontAwesome6 name="mobile-screen" size={20} color={brandColor} style={styles.inputIcon} />
                  <Text style={styles.countryCodeText}>+94</Text>
                  <TextInput
                    ref={mobileRef}
                    style={styles.input}
                    placeholder="7X XXX XXXX"
                    placeholderTextColor="#A0B3CC"
                    value={mobile}
                    onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ""))}
                    keyboardType="phone-pad"
                    maxLength={9}
                    selectionColor={brandColor}
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    onFocus={() => scrollToInput("mobile")}
                  />
                  {mobile.length > 0 && (
                    <Ionicons
                      name={mobileOk ? "checkmark-circle" : "close-circle"}
                      size={20}
                      color={mobileOk ? "#00C853" : "#FF3B30"}
                    />
                  )}
                </View>

                {/* Password Field */}
                <View style={styles.inputContainer} onLayout={handleLayout("password")}>
                  <MaterialIcons name="lock-outline" size={20} color={brandColor} style={styles.inputIcon} />
                  <TextInput
                    ref={passwordRef}
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#A0B3CC"
                    value={password}
                    onChangeText={setPassword}
                    keyboardType="default"
                    secureTextEntry={!showPassword}
                    selectionColor={brandColor}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    onFocus={() => scrollToInput("password")}
                  />
                  <TouchableOpacity onPress={() => setShowPassword((p) => !p)} style={styles.eyeIcon}>
                    <MaterialIcons
                      name={showPassword ? "visibility" : "visibility-off"}
                      size={20}
                      color="#A0B3CC"
                    />
                  </TouchableOpacity>
                  {password.length > 0 && (
                    <Ionicons
                      name={passwordOk ? "checkmark-circle" : "close-circle"}
                      size={20}
                      color={passwordOk ? "#00C853" : "#FF3B30"}
                    />
                  )}
                </View>

                {/* Error Message */}
                {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

                {/* Forgot Password */}
                <Pressable style={styles.forgotBtn} onPress={() => router.push("/forgot-password")}>
                  <Text style={styles.forgotTxt}>Forgot Password?</Text>
                </Pressable>

                {/* Login Primary Action Button */}
                <TouchableOpacity
                  style={[styles.button, isLoading && styles.btnDisabled]}
                  onPress={handleLogin}
                  disabled={isLoading}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={[brandColor, brandColorDark]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btnGradient}
                  >
                    <Text style={styles.btnText}>{isLoading ? "Verifying…" : "Sign In"}</Text>
                  </LinearGradient>
                </TouchableOpacity>

                {/* Biometric Option Divider Row */}
                <View style={styles.biometricDividerRow}>
                  <View style={styles.hairline} />
                  <Text style={styles.dividerText}>OR LOGIN WITH</Text>
                  <View style={styles.hairline} />
                </View>

                {/* Biometrics Action Row */}
                <TouchableOpacity
                  style={styles.biometricActionButton}
                  onPress={handleBiometricAuth}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="fingerprint" size={24} color={brandColor} />
                  <Text style={styles.biometricButtonText}>Fingerprint / Face ID</Text>
                </TouchableOpacity>

                {/* Sign Up Alternative Option Block */}
                <View style={styles.signupView}>
                  <Text style={styles.signupTxt}>Don't have an account? </Text>
                  <Pressable onPress={() => router.push("/signup")}>
                    <Text style={styles.signupLink}>Sign Up</Text>
                  </Pressable>
                </View>
              </View>
            </Animated.View>
          </ScrollView>
        </ImageBackground>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0F4FF" },
  headerGradient: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 20 : 40,
    paddingBottom: 44,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    marginBottom: 20,
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  headerContent: { alignItems: "center" },
  logoContainer: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.3)",
    overflow: "hidden",
    position: "relative",
  },
  logoGlow: {
    position: "absolute",
    width: "140%",
    height: "140%",
    backgroundColor: "rgba(255,255,255,0.4)",
  },
  img: { width: "70%", height: "70%" },
  titleTxt: {
    fontWeight: "800",
    fontSize: 28,
    color: "#FFFFFF",
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  descriptionTxt: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  formContainer: { paddingHorizontal: 20 },
  glassCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 22,
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F4F7FA",
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    minHeight: 56,
    marginBottom: 14,
  },
  inputIcon: { marginRight: 10 },
  countryCodeText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0A2540",
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#0A2540",
    fontWeight: "600",
    paddingVertical: Platform.OS === "ios" ? 14 : 10,
  },
  eyeIcon: { padding: 6 },
  forgotBtn: { alignSelf: "flex-end", marginTop: 2, marginBottom: 18 },
  forgotTxt: { color: brandColor, fontSize: 14, fontWeight: "600" },
  button: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  btnGradient: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
  biometricDividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 20 },
  hairline: { flex: 1, height: 1, backgroundColor: "#E2E8F0" },
  dividerText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#A0B3CC",
    marginHorizontal: 12,
    letterSpacing: 1,
  },
  biometricActionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: brandColor,
    borderRadius: 16,
    paddingVertical: 14,
    gap: 10,
    marginBottom: 8,
  },
  biometricButtonText: { color: brandColor, fontWeight: "700", fontSize: 15 },
  signupView: { flexDirection: "row", justifyContent: "center", marginTop: 16 },
  signupTxt: { color: "#627D98", fontSize: 15 },
  signupLink: { color: brandColor, fontSize: 15, fontWeight: "700" },
  errorText: {
    color: "#FF3B30",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
});
