
import * as Notifications from "expo-notifications";
import { Ionicons } from "@expo/vector-icons";
import {
  router,
  Stack,
  usePathname,
  useSegments,
  useRootNavigationState,
} from "expo-router";
import { useEffect, useRef, useState } from "react";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AuthProvider, useAuth } from "../context/AuthContext";
import "../lib/notificationService";

function RootLayoutNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();
  const { user, isLoading } = useAuth();

  const notificationListener =
    useRef<Notifications.EventSubscription | null>(null);
  const responseListener =
    useRef<Notifications.EventSubscription | null>(null);

  const [pendingNotificationRoute, setPendingNotificationRoute] =
    useState<string | null>(null);

  const isHome = pathname === "/";
  const isTransactions = pathname === "/transactions";
  const isReports = pathname === "/reports";
  const isDetailPage = pathname.startsWith("/transaction/");
  const isLoginPage =
    pathname === "/login" || segments[0] === "login";

  // Validasi halaman tujuan dari payload notifikasi
 const getNotificationRoute = (
  data?: Record<string, unknown>
) => {
  const screen = data?.screen;
    if (
      screen === "/" ||
      screen === "/transactions" ||
      screen === "/reports"
    ) {
      return screen;
    }

    return "/";
  };

  // Proteksi halaman berdasarkan status login
  useEffect(() => {
    if (isLoading) return;

    if (!user && !isLoginPage) {
      router.replace("/login");
    } else if (user && isLoginPage) {
      router.replace("/");
    }
  }, [user, isLoading, isLoginPage]);

  // Memasang listener notifikasi
  useEffect(() => {
    notificationListener.current =
      Notifications.addNotificationReceivedListener(
        (notification) => {
          console.log(
            "Notifikasi diterima:",
            notification.request.content
          );
        }
      );

responseListener.current =
  Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data;

      console.log("Notifikasi diketuk:", data);

      const target = getNotificationRoute(data);

      router.replace(target as any);
    }
  );

    // Memeriksa notifikasi yang membuka aplikasi dari kondisi tertutup
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;

        const data =
          response.notification.request.content.data;

        console.log("Notifikasi saat aplikasi dibuka:", data);

        setPendingNotificationRoute(getNotificationRoute(data));
      })
      .catch((error) => {
        console.log("Gagal membaca notifikasi:", error);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  // Menjalankan navigasi setelah aplikasi dan sesi siap
  useEffect(() => {
    if (
      !pendingNotificationRoute ||
      isLoading ||
      !user ||
      !rootNavigationState?.key ||
      isLoginPage
    ) {
      return;
    }

    console.log(
      "Navigasi notifikasi menuju:",
      pendingNotificationRoute
    );

    router.replace(pendingNotificationRoute as any);

    setPendingNotificationRoute(null);

    Notifications.clearLastNotificationResponseAsync().catch(
      (error) => {
        console.log("Gagal membersihkan respons:", error);
      }
    );
  }, [
    pendingNotificationRoute,
    isLoading,
    user,
    isLoginPage,
    rootNavigationState?.key,
  ]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#15803D" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.screenContainer}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="index" />
          <Stack.Screen name="transactions" />
          <Stack.Screen name="reports" />
          <Stack.Screen name="transaction/[id]" />
        </Stack>
      </SafeAreaView>

      {!isLoginPage && !isDetailPage && (
        <View
          pointerEvents="box-none"
          style={[
            styles.navWrapper,
            { bottom: Math.max(insets.bottom, 12) + 8 },
          ]}
        >
          <View style={styles.bottomNavigation}>
          <Pressable
            style={({ pressed }) => [
              styles.navItem,
              isHome && styles.navItemActive,
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => {
              if (!isHome) router.replace("/");
            }}
          >
            <Ionicons
              name={isHome ? "home" : "home-outline"}
              size={20}
              color={isHome ? "#15803D" : "#64748B"}
            />
            <Text style={[styles.navText, isHome && styles.navTextActive]}>
              Beranda
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.navItem,
              isTransactions && styles.navItemActive,
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => {
              if (!isTransactions) router.replace("/transactions");
            }}
          >
            <Ionicons
              name={isTransactions ? "receipt" : "receipt-outline"}
              size={20}
              color={isTransactions ? "#15803D" : "#64748B"}
            />
            <Text
              style={[
                styles.navText,
                isTransactions && styles.navTextActive,
              ]}
            >
              Transaksi
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.navItem,
              isReports && styles.navItemActive,
              pressed && { opacity: 0.7 },
            ]}
            onPress={() => {
              if (!isReports) router.replace("/reports");
            }}
          >
            <Ionicons
              name={isReports ? "bar-chart" : "bar-chart-outline"}
              size={20}
              color={isReports ? "#15803D" : "#64748B"}
            />
            <Text
              style={[styles.navText, isReports && styles.navTextActive]}
            >
              Statistik
            </Text>
          </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  screenContainer: {
    flex: 1,
  },
  navWrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },
  bottomNavigation: {
    width: "100%",
    maxWidth: 520,
    height: 64,
    paddingHorizontal: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  navItem: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  navItemActive: {
    backgroundColor: "#DCFCE7",
  },
  navIcon: {
    fontSize: 23,
    color: "#64748B",
  },
  navIconActive: {
    color: "#15803D",
  },
  navText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 3,
  },
  navTextActive: {
    color: "#15803D",
    fontWeight: "700",
  },
});
