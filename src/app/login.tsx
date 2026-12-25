import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../lib/supabase";

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const isCompact = width < 360;

  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [callsign, setCallsign] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (registerMode: boolean) => {
    if (loading || isRegistering === registerMode) return;
    setIsRegistering(registerMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const getAuthErrorMessage = (err: any): string => {
    const rawMessage = String(err?.message ?? "").toLowerCase();

    if (rawMessage.includes("invalid login credentials")) {
      return "Email atau kata sandi salah. Periksa kembali data Anda.";
    }
    if (rawMessage.includes("email not confirmed")) {
      return "Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.";
    }
    if (rawMessage.includes("user already registered")) {
      return "Email sudah terdaftar. Silakan masuk dengan akun tersebut.";
    }
    if (rawMessage.includes("invalid format") || rawMessage.includes("invalid email")) {
      return "Format email tidak valid.";
    }
    if (rawMessage.includes("password")) {
      return "Kata sandi tidak memenuhi syarat atau salah.";
    }

    return err?.message || "Terjadi kesalahan autentikasi.";
  };

  const handleAuth = async () => {
    const cleanEmail = email.trim();
    const cleanCallsign = callsign.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail || !password) {
      setErrorMsg("Email dan kata sandi wajib diisi.");
      return;
    }

    if (!emailRegex.test(cleanEmail)) {
      setErrorMsg("Format email tidak valid.");
      return;
    }

    if (isRegistering && !cleanCallsign) {
      setErrorMsg("Nama panggilan wajib diisi saat mendaftar.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Kata sandi minimal 6 karakter.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      if (isRegistering) {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: password,
          options: {
            data: {
              callsign: cleanCallsign,
              role: "user",
            },
          },
        });

        if (error) throw error;

        setSuccessMsg("Pendaftaran berhasil! Mengalihkan ke Beranda...");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password,
        });

        if (error) throw error;
      }
    } catch (err: any) {
      setErrorMsg(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 16}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isCompact && styles.scrollContentCompact,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.innerWrapper}>
            {/* BRAND HEADER */}
            <View style={styles.brandSection}>
              <View
                style={[
                  styles.logoBox,
                  isCompact && styles.logoBoxCompact,
                ]}
              >
                <Image
                  source={require("../../assets/images/budgetin-logo.png")}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>

              <Text style={[styles.title, isCompact && styles.titleCompact]}>
                {isRegistering ? "Buat Akun Baru" : "Selamat Datang"}
              </Text>
              <Text style={styles.subtitle}>
                {isRegistering
                  ? "Simpan dan sinkronkan catatan keuanganmu dengan aman di cloud."
                  : "Masuk untuk mengelola pemasukan, pengeluaran, dan target hematmu."}
              </Text>
            </View>

            {/* AUTH CARD */}
            <View style={[styles.card, isCompact && styles.cardCompact]}>
              {isRegistering && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>NAMA PANGGILAN</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons
                      name="person-outline"
                      size={18}
                      color="#64748B"
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Contoh: Budi Santoso"
                      placeholderTextColor="#94A3B8"
                      value={callsign}
                      onChangeText={setCallsign}
                      editable={!loading}
                    />
                  </View>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>ALAMAT EMAIL</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="mail-outline" size={18} color="#64748B" />
                  <TextInput
                    style={styles.input}
                    placeholder="nama@email.com"
                    placeholderTextColor="#94A3B8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    editable={!loading}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>KATA SANDI</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color="#64748B"
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    value={password}
                    onChangeText={setPassword}
                    editable={!loading}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Tampilkan atau sembunyikan kata sandi"
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={19}
                      color="#64748B"
                    />
                  </Pressable>
                </View>
              </View>

              {errorMsg && (
                <View style={styles.errorBox}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={17}
                    color="#DC2626"
                  />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              {successMsg && (
                <View style={styles.successBox}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={17}
                    color="#15803D"
                  />
                  <Text style={styles.successText}>{successMsg}</Text>
                </View>
              )}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryButton,
                  loading && styles.buttonDisabled,
                  pressed && !loading && { opacity: 0.85 },
                ]}
                onPress={handleAuth}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.primaryButtonContent}>
                    <Text style={styles.primaryButtonText}>
                      {isRegistering ? "Daftar Sekarang" : "Masuk ke Aplikasi"}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color="#FFFFFF"
                    />
                  </View>
                )}
              </Pressable>
            </View>

            <Pressable
              style={styles.switchButton}
              disabled={loading}
              onPress={() => switchMode(!isRegistering)}
            >
              <Text style={styles.switchText}>
                {isRegistering
                  ? "Sudah punya akun? "
                  : "Belum punya akun? "}
                <Text style={styles.switchTextAccent}>
                  {isRegistering ? "Masuk di sini" : "Daftar di sini"}
                </Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  scrollContentCompact: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  innerWrapper: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  brandSection: {
    alignItems: "center",
    marginBottom: 22,
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 8,
    marginBottom: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  logoBoxCompact: {
    width: 68,
    height: 68,
    borderRadius: 18,
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 6,
  },
  titleCompact: {
    fontSize: 22,
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 19,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },
  cardCompact: {
    padding: 16,
    borderRadius: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
    paddingVertical: 10,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "500",
  },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  successText: {
    flex: 1,
    color: "#15803D",
    fontSize: 13,
    fontWeight: "600",
  },
  primaryButton: {
    backgroundColor: "#15803D",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonDisabled: {
    backgroundColor: "#86EFAC",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  switchButton: {
    marginTop: 18,
    alignItems: "center",
  },
  switchText: {
    color: "#64748B",
    fontSize: 13,
  },
  switchTextAccent: {
    color: "#15803D",
    fontWeight: "700",
  },
});
