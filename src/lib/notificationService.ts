import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    console.log("FOREGROUND NOTIFICATION:", notification.request.content);

    return {
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    };
  },
});

async function ensureLocalNotificationPermission(): Promise<void> {
  const { status: currentStatus } = await Notifications.getPermissionsAsync();
  const status = currentStatus === "granted"
    ? currentStatus
    : (await Notifications.requestPermissionsAsync()).status;

  if (status !== "granted") {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notifikasi Budgetin",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#15803D",
    });
  }
}

export async function registerForPushNotificationsAsync(): Promise<
  string | null
> {
  if (!Device.isDevice) {
    alert(
      "Gunakan perangkat fisik (HP) untuk mendapatkan Token Push. Emulator tidak mendukung remote push notification."
    );
    return null;
  }

  const isExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (Platform.OS === "android" && isExpoGo) {
    console.warn(
      "Expo Go Android (SDK 53+) tidak mendukung remote push notification. Gunakan Development Build untuk mengambil FCM/ExpoPushToken asli."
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
        channelError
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
      projectId ? { projectId } : undefined
    );

    return pushTokenData.data;
  } catch (error) {
    console.error("Gagal mendapatkan ExponentPushToken:", error);
    alert(
      "Token push tidak bisa diambil di Expo Go Android. Gunakan Development Build (EAS) + konfigurasi Firebase (FCM)."
    );
    return null;
  }
}

export async function sendInstantLocalNotification(
  title: string,
  body: string,
  data: Record<string, unknown> = { screen: "/reports" }
): Promise<string> {
  await ensureLocalNotificationPermission();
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

export async function scheduleDelayedReminder(
  title: string,
  body: string,
  seconds: number = 5,
  data: Record<string, unknown> = { screen: "/reports" }
): Promise<string> {
  await ensureLocalNotificationPermission();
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

export async function cancelSpecificNotification(
  notificationId: string
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function scheduleDailyReminder(
  hour: number,
  minute: number,
  title: string = "Pengingat Budgetin",
  body: string = "Jangan lupa catat keuanganmu hari ini!"
): Promise<string> {
  await ensureLocalNotificationPermission();
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: { screen: "/reports" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}
