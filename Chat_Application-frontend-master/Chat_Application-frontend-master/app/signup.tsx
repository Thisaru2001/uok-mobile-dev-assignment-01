import React, { useState, useRef, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { API_URL } from "../utils/api";

const brandColor = "#007AFF";
const brandColorDark = "#0055CC";

type InputKey = "firstName" | "email" | "mobile" | "password";

export default function Signup() {
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const scrollViewRef = useRef<ScrollView>(null);
  const inputRefs = useRef<Record<InputKey, TextInput | null>>({
    firstName: null,
    email: null,
    mobile: null,
    password: null,
  });
  const inputY = useRef<Record<string, number>>({});

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 45,
        useNativeDriver: true,
        delay: 150,
      }),
    ]).start();
  }, []);

  const handleLayout = (key: string) => (e: LayoutChangeEvent) => {
    inputY.current[key] = e.nativeEvent.layout.y;
  };

  const scrollToInput = (key: string) => {
    const y = inputY.current[key];
    if (y == null) return;
    scrollViewRef.current?.scrollTo({ y: y - 60, animated: true });
  };

  const focusNext = (key: InputKey) => inputRefs.current[key]?.focus();

  // ── Real‑time validation states ──
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobileRegex = /^7\d{8}$/;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const passwordLongEnough = password.length >= 8;

  const emailOk = email.length > 0 && emailRegex.test(email);
  const mobileOk = mobile.length === 9 && mobileRegex.test(mobile);
  const passwordOk = passwordLongEnough && hasLetter && hasDigit;

  const handleSendOtp = async () => {
    setErrorMsg("");

    if (!firstName || !email || !mobile || !password) {
      setErrorMsg("All fields are required.");
      return;
    }
    if (!emailOk) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (!mobileOk) {
      setErrorMsg("Mobile must be a 9-digit Sri Lankan number starting with 7.");
      return;
    }
    if (!passwordOk) {
      setErrorMsg("Password must be at least 8 characters with letters and numbers.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch(`${API_URL}/user/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || data.message || "Unable to generate OTP");
      }

      setIsOtpSent(true);
      setOtpCode("");
      setErrorMsg(`OTP sent to your mobile number.`);
    } catch (err: any) {
      setErrorMsg(err.message || "Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    setErrorMsg("");

    if (!isOtpSent) {
      setErrorMsg("Please generate and enter the OTP first.");
      return;
    }
    if (!otpCode || otpCode.length !== 4) {
      setErrorMsg("Please enter the 4-digit verification code.");
      return;
    }

    setIsLoading(true);

    try {
      const signupRes = await fetch(`${API_URL}/user/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          email,
          mobile,
          passkey: password,
          code: otpCode,
        }),
      });

      const signupData = await signupRes.json();
      if (!signupRes.ok) {
        throw new Error(signupData.msg || signupData.message || "Signup failed");
      }

      const loginRes = await fetch(`${API_URL}/user/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, passkey: password }),
      });

      const loginData = await loginRes.json();
      if (!loginRes.ok) {
        throw new Error(loginData.msg || loginData.message || "Auto-login after signup failed");
      }

      const authToken =
        loginData.token ||
        loginData.accessToken ||
        loginData.access_token ||
        loginData.jwt ||
        loginData.authToken;

      if (!authToken) {
        throw new Error("Could not retrieve auth token. Please log in manually.");
      }

      await AsyncStorage.setItem("authToken", authToken);
      const userId = loginData.user?.id ?? loginData.userId ?? loginData.user_id ?? loginData.id;
      if (userId != null) {
        await AsyncStorage.setItem("userId", userId.toString());
      }

      await AsyncStorage.setItem("mobile", mobile);
      router.push({
        pathname: "/setup-profile-image",
        params: { firstName, mobile },
      });
    } catch (err: any) {
      setErrorMsg(err.message || "Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBiometricSignUp = () => {
    // Handle Biometric Onboarding hooks here
  };

  // Button is always clickable – validation errors appear after tap
  const isFormValid = true; // always enabled

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={brandColor} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* ── Beautiful Gradient Header ── */}
          <LinearGradient
            colors={[brandColor, brandColorDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerGradient}
          >
            <Animated.View
              style={[styles.headerContent, { opacity: fadeAnim }]}
            >
              <View style={styles.logoContainer}>
                <Image
                  source={require("../assets/images/logo.png")}
                  style={styles.img}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.titleTxt}>Create Account</Text>
              <Text style={styles.descriptionTxt}>
                Join our community today
              </Text>
            </Animated.View>
          </LinearGradient>

          {/* ── Card Container Form Block ── */}
          <Animated.View
            style={[
              styles.formContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
              },
            ]}
          >
            <View style={styles.glassCard}>
              {/* First Name Field */}
              <View
                style={styles.inputContainer}
                onLayout={handleLayout("firstName")}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={brandColor}
                  style={styles.inputIcon}
                />
                <TextInput
                  ref={(r) => {
                    inputRefs.current.firstName = r;
                  }}
                  style={styles.input}
                  placeholder="First Name"
                  placeholderTextColor="#A0B3CC"
                  value={firstName}
                  onChangeText={setFirstName}
                  selectionColor={brandColor}
                  returnKeyType="next"
                  onSubmitEditing={() => focusNext("email")}
                  onFocus={() => scrollToInput("firstName")}
                />
                {/* No real‑time indicator for name, just presence */}
              </View>

              {/* Email Address Field */}
              <View
                style={styles.inputContainer}
                onLayout={handleLayout("email")}
              >
                <MaterialIcons
                  name="mail-outline"
                  size={20}
                  color={brandColor}
                  style={styles.inputIcon}
                />
                <TextInput
                  ref={(r) => {
                    inputRefs.current.email = r;
                  }}
                  style={styles.input}
                  placeholder="Email Address"
                  placeholderTextColor="#A0B3CC"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  selectionColor={brandColor}
                  returnKeyType="next"
                  onSubmitEditing={() => focusNext("mobile")}
                  onFocus={() => scrollToInput("email")}
                />
                {/* Real‑time validation icon */}
                {email.length > 0 && (
                  <Ionicons
                    name={emailOk ? "checkmark-circle" : "close-circle"}
                    size={20}
                    color={emailOk ? "#00C853" : "#FF3B30"}
                  />
                )}
              </View>

              {/* Sri Lankan Phone Field with Locked +94 Prefix */}
              <View
                style={styles.inputContainer}
                onLayout={handleLayout("mobile")}
              >
                <FontAwesome6
                  name="mobile-screen"
                  size={20}
                  color={brandColor}
                  style={styles.inputIcon}
                />
                <Text style={styles.countryCodeText}>+94</Text>
                <TextInput
                  ref={(r) => {
                    inputRefs.current.mobile = r;
                  }}
                  style={styles.input}
                  placeholder="7X XXX XXXX"
                  placeholderTextColor="#A0B3CC"
                  value={mobile}
                  onChangeText={(text) =>
                    setMobile(text.replace(/[^0-9]/g, ""))
                  }
                  keyboardType="phone-pad"
                  maxLength={9}
                  selectionColor={brandColor}
                  returnKeyType="next"
                  onSubmitEditing={() => focusNext("password")}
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
              <View
                style={styles.inputContainer}
                onLayout={handleLayout("password")}
              >
                <MaterialIcons
                  name="lock-outline"
                  size={20}
                  color={brandColor}
                  style={styles.inputIcon}
                />
                <TextInput
                  ref={(r) => {
                    inputRefs.current.password = r;
                  }}
                  style={styles.input}
                  placeholder="Create Password"
                  placeholderTextColor="#A0B3CC"
                  value={password}
                  onChangeText={setPassword}
                  keyboardType="default"
                  secureTextEntry={!showPassword}
                  selectionColor={brandColor}
                  returnKeyType="done"
                  onSubmitEditing={handleSignUp}
                  onFocus={() => scrollToInput("password")}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((p) => !p)}
                  style={styles.eyeIcon}
                >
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

              {/* Password strength hints */}
              {password.length > 0 && !passwordOk && (
                <View style={styles.passwordHints}>
                  <Text
                    style={[styles.hint, passwordLongEnough && styles.hintOk]}
                  >
                    {passwordLongEnough ? "✅" : "○"} At least 8 characters
                  </Text>
                  <Text style={[styles.hint, hasLetter && styles.hintOk]}>
                    {hasLetter ? "✅" : "○"} Contains a letter
                  </Text>
                  <Text style={[styles.hint, hasDigit && styles.hintOk]}>
                    {hasDigit ? "✅" : "○"} Contains a number
                  </Text>
                </View>
              )}

              {/* Error / success message */}
              {errorMsg ? (
                <Text style={errorMsg.includes("Development OTP") || errorMsg.includes("OTP sent") ? styles.successText : styles.errorText}>{errorMsg}</Text>
              ) : null}

              {isOtpSent ? (
                <View style={styles.inputContainer}>
                  <MaterialIcons name="sms" size={20} color={brandColor} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter 4-digit OTP"
                    placeholderTextColor="#A0B3CC"
                    value={otpCode}
                    onChangeText={(text) => setOtpCode(text.replace(/[^0-9]/g, "").slice(0, 4))}
                    keyboardType="number-pad"
                    maxLength={4}
                    selectionColor={brandColor}
                  />
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.button, isLoading && styles.btnDisabled]}
                onPress={isOtpSent ? handleSignUp : handleSendOtp}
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
                    {isLoading ? (isOtpSent ? "Verifying…" : "Generating…") : isOtpSent ? "Verify & Sign Up" : "Review & Continue"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Biometric Integration Visual Divider Block */}
              <View style={styles.biometricDividerRow}>
                <View style={styles.hairline} />
                <Text style={styles.dividerText}>OR SIGNUP WITH</Text>
                <View style={styles.hairline} />
              </View>

              {/* Biometrics Action Registration Row */}
              <TouchableOpacity
                style={styles.biometricActionButton}
                onPress={handleBiometricSignUp}
                activeOpacity={0.7}
              >
                <MaterialIcons
                  name="fingerprint"
                  size={24}
                  color={brandColor}
                />
                <Text style={styles.biometricButtonText}>
                  Use Touch ID / Face ID
                </Text>
              </TouchableOpacity>

              {/* Navigation Back To Sign In Route */}
              <View style={styles.signupView}>
                <Text style={styles.signupTxt}>Already have an account? </Text>
                <Pressable onPress={() => router.back()}>
                  <Text style={styles.signupLink}>Sign In</Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0F4FF" },
  scrollContent: { flexGrow: 1, paddingBottom: 60 },
  headerGradient: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 10 : 30,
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
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.3)",
    overflow: "hidden",
  },
  img: { width: "70%", height: "70%" },
  titleTxt: {
    fontWeight: "800",
    fontSize: 26,
    color: "#FFFFFF",
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  descriptionTxt: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    textAlign: "center",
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
  button: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 6,
    shadowColor: brandColorDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  btnGradient: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: { opacity: 0.4 },
  btnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  biometricDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  hairline: {
    flex: 1,
    height: 1,
    backgroundColor: "#E2E8F0",
  },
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
    marginBottom: 4,
  },
  biometricButtonText: {
    color: brandColor,
    fontWeight: "700",
    fontSize: 15,
  },
  signupView: { flexDirection: "row", justifyContent: "center", marginTop: 20 },
  signupTxt: { color: "#627D98", fontSize: 15 },
  signupLink: { color: brandColor, fontSize: 15, fontWeight: "700" },
  errorText: {
    color: "#FF3B30",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
  successText: {
    color: "#16A34A",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
  passwordHints: {
    marginBottom: 12,
    paddingLeft: 8,
  },
  hint: {
    fontSize: 13,
    color: "#627D98",
    marginBottom: 4,
  },
  hintOk: {
    color: "#00C853",
  },
});
