import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Konfigurasi agar notifikasi tetap tampil sebagai banner saat aplikasi terbuka (foreground)
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    console.log(
      "FOREGROUND NOTIFICATION:",
      notification.request.content
    );

    return {
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});
/**
 * 1. Validasi perangkat fisik & konfigurasi Android Notification Channel (Android 8.0+)
 * 2. Meminta izin notifikasi dari pengguna
 * 3. Mengambil ExponentPushToken unik perangkat
 */
export async function registerForPushNotificationsAsync(): Promise<
  string | null
> {
  if (!Device.isDevice) {
    alert(
      "Gunakan perangkat fisik (HP) untuk mendapatkan Token Push. Emulator tidak mendukung remote push notification.",
    );
    return null;
  }

  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (Platform.OS === "android" && isExpoGo) {
    console.warn(
      "Expo Go Android (SDK 53+) tidak mendukung remote push notification. Gunakan Development Build untuk mengambil FCM/ExpoPushToken asli.",
    );
  }

  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Notifikasi Transaksi Budgetin",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#15803D",
      });
    } catch (channelError) {
      console.warn(
        "Channel notifikasi Android gagal dibuat di environment ini:",
        channelError,
      );
    }
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    alert("Izin ditolak: Anda tidak akan menerima notifikasi dari Budgetin.");
    return null;
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    return pushTokenData.data;
  } catch (error) {
    console.error("Gagal mendapatkan ExponentPushToken:", error);
    alert(
      "Token push tidak bisa diambil di Expo Go Android. Gunakan Development Build (EAS) + konfigurasi Firebase (FCM).",
    );
    return null;
  }
}

/**
 * Notifikasi Lokal Instan (trigger: null)
 */
export async function sendInstantLocalNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/transactions" },
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: null,
  });
}

/**
 * Notifikasi Lokal Terjadwal (tertunda beberapa detik)
 * Mengembalikan notificationId agar bisa dibatalkan sebelum berbunyi
 */
export async function scheduleDelayedReminder(
  title: string,
  body: string,
  seconds: number = 5,
  data: Record<string, unknown> = { screen: "/transactions" },
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
    },
  });
}

/**
 * Membatalkan satu notifikasi terjadwal berdasarkan notificationId
 */
export async function cancelSpecificNotification(
  notificationId: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * Notifikasi lokal berulang setiap hari pada jam tertentu.
 * hour menggunakan format 0-23, minute menggunakan format 0-59.
 */
export async function scheduleDailyReminder(
  hour: number,
  minute: number,
  title: string = "Pengingat Budgetin",
  body: string = "Jangan lupa catat keuanganmu hari ini!",
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: { screen: "/" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}
