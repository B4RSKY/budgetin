
import * as Notifications from "expo-notifications";
import {
  router,
  Stack,
  usePathname,
  useSegments,
  useRootNavigationState,
} from "expo-router";
import { useEffect, useRef, useState } from "react";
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
      <View style={styles.screenContainer}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="login" />
          <Stack.Screen name="index" />
          <Stack.Screen name="transactions" />
          <Stack.Screen name="reports" />
        </Stack>
      </View>

      {!isLoginPage && (
        <View style={styles.bottomNavigation}>
          <Pressable
            style={styles.navItem}
            onPress={() => router.push("/")}
          >
            <Text style={[styles.navIcon, isHome && styles.navIconActive]}>
              ⌂
            </Text>
            <Text style={[styles.navText, isHome && styles.navTextActive]}>
              Beranda
            </Text>
          </Pressable>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push("/transactions")}
          >
            <Text
              style={[
                styles.navIcon,
                isTransactions && styles.navIconActive,
              ]}
            >
              ▣
            </Text>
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
            style={styles.navItem}
            onPress={() => router.push("/reports")}
          >
            <Text
              style={[styles.navIcon, isReports && styles.navIconActive]}
            >
              ▥
            </Text>
            <Text
              style={[styles.navText, isReports && styles.navTextActive]}
            >
              Statistik
            </Text>
          </Pressable>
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
  bottomNavigation: {
    height: 75,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 80,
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
