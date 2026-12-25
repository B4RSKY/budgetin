import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import {
  cancelSpecificNotification,
  registerForPushNotificationsAsync,
  scheduleDailyReminder,
  scheduleDelayedReminder,
  sendInstantLocalNotification,
} from "../lib/notificationService";
import { supabase } from "../lib/supabase";
import { fetchExchangeRate } from "../services/currencyService";
import {
  createUserStatTarget,
  deleteStatTargetById,
  fetchUserStatTargets,
  toggleStatTargetStatus,
} from "../services/statTargetService";
import { styles } from "../styles/reportsStyles";
import { Transaction, TransactionType } from "../types/finance";
import { StatTarget } from "../types/statTarget";
import { formatRupiah } from "../utils/currency";

interface CloudTransaction extends Transaction {
  createdAtRaw: string;
}

export default function ReportsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [selectedPeriod, setSelectedPeriod] = useState<"all" | "month" | "week">("all");
  const [transactions, setTransactions] = useState<CloudTransaction[]>([]);
  const [loadingTx, setLoadingTx] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [usdRate, setUsdRate] = useState<number | null>(null);
  const [isLoadingRate, setIsLoadingRate] = useState<boolean>(true);

  const [missions, setMissions] = useState<StatTarget[]>([]);
  const [isMissionLoading, setIsMissionLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [missionTitle, setMissionTitle] = useState<string>("");
  const [rewardPoints, setRewardPoints] = useState<string>("50");

  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [isRegisteringPush, setIsRegisteringPush] = useState<boolean>(false);
  const [scheduledNotifId, setScheduledNotifId] = useState<string | null>(null);
  const [lastNotificationTitle, setLastNotificationTitle] = useState<string | null>(null);

  const notificationListener = useRef<Notifications.EventSubscription | null>(null);

  const loadExchangeRate = useCallback(async () => {
    setIsLoadingRate(true);
    try {
      const data = await fetchExchangeRate("IDR");
      setUsdRate(data.rates.USD ?? null);
    } catch (error) {
      console.log("Gagal memuat kurs:", error);
    } finally {
      setIsLoadingRate(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    if (!user) {
      setLoadingTx(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: CloudTransaction[] = (data || []).map((row: any) => ({
        id: row.id,
        title: row.title,
        amount: Number(row.amount),
        type: row.type as TransactionType,
        category: row.category || "Lainnya",
        date: row.created_at,
        createdAtRaw: row.created_at,
      }));

      setTransactions(formatted);
    } catch (error) {
      console.log("Gagal memuat transaksi statistik:", error);
    } finally {
      setLoadingTx(false);
    }
  }, [user]);

  const loadMissions = useCallback(async () => {
    setIsMissionLoading(true);
    try {
      const uid = user?.id ?? null;
      const result = await fetchUserStatTargets(uid);
      setMissions(result);
    } catch (error) {
      console.log("Error loading missions:", error);
    } finally {
      setIsMissionLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadExchangeRate();
    loadTransactions();
    loadMissions();

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        const title = notification.request.content.title ?? "Notifikasi Masuk";
        setLastNotificationTitle(title);
        setScheduledNotifId((prev) =>
          prev === notification.request.identifier ? null : prev
        );
      }
    );

    return () => {
      notificationListener.current?.remove();
    };
  }, [loadExchangeRate, loadTransactions, loadMissions]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTransactions(), loadMissions(), loadExchangeRate()]);
    setRefreshing(false);
  };

  const handleRegisterPushToken = async () => {
    try {
      setIsRegisteringPush(true);
      const token = await registerForPushNotificationsAsync();
      if (token) {
        setExpoPushToken(token);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          "Token Berhasil Didapat",
          "ExponentPushToken siap digunakan untuk pengujian."
        );
      }
    } catch (error: any) {
      Alert.alert(
        "Gagal Mengambil Token",
        error?.message ?? "Pastikan perangkat fisik dan koneksi internet aktif."
      );
    } finally {
      setIsRegisteringPush(false);
    }
  };

  const handleCopyPushToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Tersalin", "ExponentPushToken disalin ke clipboard.");
  };

  const handleInstantLocalNotification = async () => {
    try {
      await sendInstantLocalNotification(
        "Ringkasan Budgetin",
        "Notifikasi lokal instan dari halaman Statistik berhasil dipicu!",
        { screen: "/reports" }
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: any) {
      Alert.alert(
        "Gagal Notifikasi",
        error?.message ?? "Tidak dapat menampilkan notifikasi lokal."
      );
    }
  };

  const handleScheduleReminder = async () => {
    try {
      const id = await scheduleDelayedReminder(
        "Evaluasi Statistik Budgetin",
        "Yuk cek rasio hemat dan target keuanganmu sekarang!",
        5,
        { screen: "/reports" }
      );
      setScheduledNotifId(id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Pengingat Dijadwalkan",
        "Notifikasi terjadwal akan muncul dalam 5 detik."
      );
    } catch (error: any) {
      Alert.alert(
        "Gagal Notifikasi",
        error?.message ?? "Tidak dapat menjadwalkan notifikasi."
      );
    }
  };

  const handleScheduleDailyReminder = async () => {
    try {
      const id = await scheduleDailyReminder(
        20,
        0,
        "Pengingat Harian Budgetin",
        "Jangan lupa evaluasi statistik & catat keuangan hari ini!"
      );
      setScheduledNotifId(id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Alarm Harian Aktif",
        "Notifikasi akan muncul setiap hari pukul 20:00."
      );
    } catch (error: any) {
      Alert.alert(
        "Gagal Alarm Harian",
        error?.message ?? "Tidak dapat menjadwalkan pengingat harian."
      );
    }
  };

  const handleCancelScheduledReminder = async () => {
    if (!scheduledNotifId) return;
    try {
      await cancelSpecificNotification(scheduledNotifId);
      setScheduledNotifId(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert("Dibatalkan", "Notifikasi terjadwal berhasil dibatalkan.");
    } catch {
      Alert.alert("Gagal", "Tidak dapat membatalkan notifikasi.");
    }
  };

  const handleDetectLocation = async () => {
    try {
      setIsLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Izin Ditolak",
          "Izin akses lokasi dibutuhkan untuk menandai laporan."
        );
        return;
      }

      const currentPos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const [place] = await Location.reverseGeocodeAsync({
        latitude: currentPos.coords.latitude,
        longitude: currentPos.coords.longitude,
      });

      const cityText = place
        ? `${place.district || place.subregion || place.city || "Lokasi Terdeteksi"}, ${place.region || ""}`
        : `${currentPos.coords.latitude.toFixed(4)}, ${currentPos.coords.longitude.toFixed(4)}`;

      setLocationLabel(cityText.replace(/,\s*$/, ""));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Gagal Lokasi", "Pastikan GPS perangkat aktif lalu coba lagi.");
    } finally {
      setIsLocating(false);
    }
  };

  const {
    incomeTotal,
    expenseTotal,
    netBalance,
    categoryEntries,
    transactionCount,
    savingsRate,
  } = useMemo(() => {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);

    const filtered = transactions.filter((item) => {
      const txDate = new Date(item.createdAtRaw);
      if (isNaN(txDate.getTime())) return true;

      if (selectedPeriod === "week") {
        return txDate >= startOfWeek;
      }
      if (selectedPeriod === "month") {
        return (
          txDate.getMonth() === now.getMonth() &&
          txDate.getFullYear() === now.getFullYear()
        );
      }
      return true;
    });

    let income = 0;
    let expense = 0;
    const categories: Record<string, number> = {};

    filtered.forEach((item) => {
      if (item.type === "income") {
        income += item.amount;
      } else if (item.type === "expense") {
        expense += item.amount;
        const catName = item.category || "Lainnya";
        categories[catName] = (categories[catName] || 0) + item.amount;
      }
    });

    const sortedCategories = Object.entries(categories).sort(
      ([, a], [, b]) => b - a
    );

    const balance = income - expense;
    const rate =
      income > 0 ? Math.max(0, Math.round(((income - expense) / income) * 100)) : 0;

    return {
      incomeTotal: income,
      expenseTotal: expense,
      netBalance: balance,
      categoryEntries: sortedCategories,
      transactionCount: filtered.length,
      savingsRate: rate,
    };
  }, [transactions, selectedPeriod]);

  const netBalanceUSD = usdRate ? (netBalance * usdRate).toFixed(2) : null;
  const totalCashflow = incomeTotal + expenseTotal;
  const incomeRatio =
    totalCashflow > 0 ? Math.round((incomeTotal / totalCashflow) * 100) : 50;
  const expenseRatio = totalCashflow > 0 ? 100 - incomeRatio : 50;

  const earnedPoints = missions
    .filter((m) => m.status === "completed")
    .reduce((sum, m) => sum + Number(m.reward_points || 0), 0);

  const handleSelectPeriod = async (period: "all" | "month" | "week") => {
    setSelectedPeriod(period);
    await Haptics.selectionAsync();
  };

  const handleCopyReport = async () => {
    try {
      const periodLabel =
        selectedPeriod === "all"
          ? "Semua Waktu"
          : selectedPeriod === "month"
          ? "Bulan Ini"
          : "7 Hari Terakhir";

      const categoryText =
        categoryEntries.length > 0
          ? categoryEntries
              .map(([cat, amt]) => `- ${cat}: ${formatRupiah(amt)}`)
              .join("\n")
          : "- Belum ada pengeluaran";

      const reportText = [
        `LAPORAN STATISTIK BUDGETIN`,
        `Periode: ${periodLabel}`,
        locationLabel ? `Lokasi: ${locationLabel}` : null,
        `Saldo Bersih: ${formatRupiah(netBalance)}`,
        `Pemasukan: ${formatRupiah(incomeTotal)}`,
        `Pengeluaran: ${formatRupiah(expenseTotal)}`,
        `Rasio Hemat: ${savingsRate}%`,
        `\nRincian Pengeluaran:\n${categoryText}`,
        `\nPerangkat: ${Device.brand ?? "Mobile"} ${Device.modelName ?? "Device"}`,
      ]
        .filter(Boolean)
        .join("\n");

      await Clipboard.setStringAsync(reportText);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Berhasil Disalin",
        "Ringkasan statistik telah disalin ke clipboard."
      );
    } catch {
      Alert.alert("Gagal", "Tidak dapat menyalin laporan ke clipboard.");
    }
  };

  const handleCreateMission = async () => {
    const cleanTitle = missionTitle.trim();
    const parsedPoints = parseInt(rewardPoints, 10);

    if (!cleanTitle) {
      Alert.alert("Validasi", "Judul target/misi wajib diisi.");
      return;
    }
    if (isNaN(parsedPoints) || parsedPoints <= 0) {
      Alert.alert("Validasi", "Poin reward harus angka lebih dari 0.");
      return;
    }

    try {
      setIsSubmitting(true);
      const created = await createUserStatTarget(
        { title: cleanTitle, reward_points: parsedPoints },
        user?.id ?? null
      );
      setMissions((prev) => [created, ...prev]);
      setMissionTitle("");
      setRewardPoints("50");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: any) {
      Alert.alert("Gagal Menambah Misi", error?.message ?? "Terjadi kesalahan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleMission = async (item: StatTarget) => {
    try {
      const nextStatus = await toggleStatTargetStatus(
        item.id,
        item.status,
        user?.id ?? null
      );
      setMissions((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: nextStatus } : m))
      );
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error: any) {
      Alert.alert("Gagal Update Status", error?.message ?? "Terjadi kesalahan.");
    }
  };

  const handleDeleteMission = async (id: string) => {
    try {
      await deleteStatTargetById(id, user?.id ?? null);
      setMissions((prev) => prev.filter((m) => m.id !== id));
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (error: any) {
      Alert.alert("Gagal Menghapus Misi", error?.message ?? "Terjadi kesalahan.");
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const renderCategoryCard = (category: string, amount: number, index: number) => {
    const percentage =
      expenseTotal > 0 ? Math.round((amount / expenseTotal) * 100) : 0;

    return (
      <View key={`${category}-${index}`} style={styles.categoryCard}>
        <View style={styles.categoryHeader}>
          <View style={styles.categoryTitleGroup}>
            <Ionicons name="pie-chart-outline" size={18} color="#15803D" />
            <Text style={styles.categoryName}>{category}</Text>
          </View>

          <Text style={styles.categoryAmount}>
            {formatRupiah(amount)}
            <Text style={styles.percentageText}> ({percentage}%)</Text>
          </Text>
        </View>

        <View style={styles.progressBackground}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(percentage, 100)}%` },
            ]}
          />
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.headerArea}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Ionicons name="stats-chart" size={22} color="#15803D" />
          <Text style={styles.headerTitle}>Statistik Keuangan</Text>
        </View>

        <TouchableOpacity
          onPress={handleCopyReport}
          style={{
            backgroundColor: "#DCFCE7",
            padding: 8,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: "#86EFAC",
          }}
        >
          <Ionicons name="copy-outline" size={18} color="#15803D" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[
            styles.filterTab,
            selectedPeriod === "all" && styles.activeFilterTab,
          ]}
          onPress={() => handleSelectPeriod("all")}
        >
          <Text
            style={[
              styles.filterText,
              selectedPeriod === "all" && styles.activeFilterText,
            ]}
          >
            Semua
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterTab,
            selectedPeriod === "month" && styles.activeFilterTab,
          ]}
          onPress={() => handleSelectPeriod("month")}
        >
          <Text
            style={[
              styles.filterText,
              selectedPeriod === "month" && styles.activeFilterText,
            ]}
          >
            Bulan Ini
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterTab,
            selectedPeriod === "week" && styles.activeFilterTab,
          ]}
          onPress={() => handleSelectPeriod("week")}
        >
          <Text
            style={[
              styles.filterText,
              selectedPeriod === "week" && styles.activeFilterText,
            ]}
          >
            7 Hari Terakhir
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bannerCard}>
        <View style={styles.bannerTopRow}>
          <Text style={styles.bannerLabel}>
            Selisih Bersih ({transactionCount} Transaksi)
          </Text>
          <View style={styles.savingsBadge}>
            <Text style={styles.savingsBadgeText}>
              Rasio Hemat {savingsRate}%
            </Text>
          </View>
        </View>

        <Text style={styles.bannerAmount}>{formatRupiah(netBalance)}</Text>

        {isLoadingRate ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <ActivityIndicator size="small" color="#DCFCE7" />
            <Text
              style={[
                styles.bannerConvertedAmount,
                { marginBottom: 0, marginLeft: 8 },
              ]}
            >
              Memuat kurs USD...
            </Text>
          </View>
        ) : (
          usdRate && (
            <Text style={styles.bannerConvertedAmount}>
              ≈ $ {netBalanceUSD} USD
            </Text>
          )
        )}

        <Text style={styles.bannerDescription}>
          {netBalance >= 0
            ? "Kondisi Keuangan Stabil • Pemasukan mencukupi"
            : "Perhatian • Pengeluaran melebihi pemasukan"}
        </Text>

        <TouchableOpacity
          onPress={handleDetectLocation}
          disabled={isLocating}
          style={{
            marginTop: 12,
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "flex-start",
            backgroundColor: "rgba(255, 255, 255, 0.18)",
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            gap: 6,
          }}
        >
          <Ionicons name="location-outline" size={14} color="#FFFFFF" />
          <Text style={{ fontSize: 12, color: "#FFFFFF", fontWeight: "600" }}>
            {isLocating
              ? "Mendeteksi lokasi GPS..."
              : locationLabel
              ? `Lokasi: ${locationLabel}`
              : "Tandai Lokasi Laporan (GPS)"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.missionFormCard}>
        <Text style={[styles.ratioTitle, { marginBottom: 8 }]}>
          Notifikasi & Pengingat (Modul 6)
        </Text>

        {lastNotificationTitle && (
          <Text style={{ fontSize: 12, color: "#15803D", marginBottom: 8 }}>
            Terakhir diterima: {lastNotificationTitle}
          </Text>
        )}

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
          <TouchableOpacity
            onPress={handleInstantLocalNotification}
            style={[
              styles.addMissionButton,
              { flex: 1, justifyContent: "center", backgroundColor: "#0284C7", paddingVertical: 10 },
            ]}
          >
            <Ionicons name="flash-outline" size={16} color="#FFFFFF" />
            <Text style={styles.addMissionButtonText}>Lokal Instan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleScheduleReminder}
            style={[
              styles.addMissionButton,
              { flex: 1, justifyContent: "center", paddingVertical: 10 },
            ]}
          >
            <Ionicons name="notifications-outline" size={16} color="#FFFFFF" />
            <Text style={styles.addMissionButtonText}>Pengingat 5s</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleScheduleDailyReminder}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#4F46E5",
            borderRadius: 10,
            paddingVertical: 10,
            gap: 6,
            marginBottom: 8,
          }}
        >
          <Ionicons name="alarm-outline" size={16} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "600" }}>
            Set Pengingat Harian (20:00)
          </Text>
        </TouchableOpacity>

        {scheduledNotifId && (
          <TouchableOpacity
            onPress={handleCancelScheduledReminder}
            style={{
              backgroundColor: "#FEE2E2",
              borderRadius: 10,
              paddingVertical: 8,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: "#FCA5A5",
              marginBottom: 8,
            }}
          >
            <Text style={{ fontSize: 12, color: "#DC2626", fontWeight: "600" }}>
              Batalkan Pengingat Terjadwal
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleRegisterPushToken}
          disabled={isRegisteringPush}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0F172A",
            borderRadius: 10,
            paddingVertical: 10,
            gap: 6,
          }}
        >
          <Ionicons name="key-outline" size={16} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "600" }}>
            {isRegisteringPush
              ? "Mengambil Token..."
              : "Daftar Push Token (Android)"}
          </Text>
        </TouchableOpacity>

        {expoPushToken && (
          <TouchableOpacity
            onPress={handleCopyPushToken}
            style={{
              marginTop: 8,
              backgroundColor: "#F1F5F9",
              borderRadius: 8,
              padding: 8,
              borderWidth: 1,
              borderColor: "#CBD5E1",
            }}
          >
            <Text style={{ fontSize: 11, color: "#0F172A" }} numberOfLines={2}>
              {expoPushToken}
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: "#15803D",
                fontWeight: "600",
                marginTop: 4,
              }}
            >
              Ketuk untuk menyalin token
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Ionicons name="arrow-up-circle" size={20} color="#15803D" />
            <Text style={styles.statLabel}>Pemasukan</Text>
          </View>
          <Text style={styles.incomeValue}>{formatRupiah(incomeTotal)}</Text>
        </View>

        <View style={styles.statCard}>
          <View style={styles.statHeader}>
            <Ionicons name="arrow-down-circle" size={20} color="#DC2626" />
            <Text style={styles.statLabel}>Pengeluaran</Text>
          </View>
          <Text style={styles.expenseValue}>{formatRupiah(expenseTotal)}</Text>
        </View>
      </View>

      <View style={styles.ratioCard}>
        <View style={styles.ratioHeader}>
          <Text style={styles.ratioTitle}>Perbandingan Arus Kas</Text>
          <Text style={styles.ratioSubtitle}>
            Masuk {incomeRatio}% • Keluar {expenseRatio}%
          </Text>
        </View>
        <View style={styles.ratioBarContainer}>
          <View
            style={[styles.ratioBarIncome, { flex: Math.max(incomeRatio, 5) }]}
          />
          <View
            style={[styles.ratioBarExpense, { flex: Math.max(expenseRatio, 5) }]}
          />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Pengeluaran per Kategori</Text>
      <View style={styles.categoryList}>
        {loadingTx ? (
          <ActivityIndicator size="small" color="#15803D" />
        ) : categoryEntries.length === 0 ? (
          <View style={styles.emptyCategoryCard}>
            <Text style={styles.emptyMissionText}>
              Belum ada data pengeluaran pada periode ini.
            </Text>
          </View>
        ) : (
          categoryEntries.map(([category, amount], index) =>
            renderCategoryCard(category, amount, index)
          )
        )}
      </View>

      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
          Target & Misi Keuangan
        </Text>
        <View style={styles.pointsBadge}>
          <Text style={styles.pointsBadgeText}>{earnedPoints} Poin</Text>
        </View>
      </View>

      <View style={styles.missionFormCard}>
        <TextInput
          style={styles.missionInput}
          placeholder="Tulis target hemat baru (misal: Tanpa jajan kopi)"
          placeholderTextColor="#94A3B8"
          value={missionTitle}
          onChangeText={setMissionTitle}
        />

        <View style={styles.missionFormRow}>
          <TextInput
            style={[styles.missionInput, { flex: 1 }]}
            placeholder="Poin (misal: 50)"
            placeholderTextColor="#94A3B8"
            keyboardType="numeric"
            value={rewardPoints}
            onChangeText={setRewardPoints}
          />
          <TouchableOpacity
            style={[styles.addMissionButton, isSubmitting && { opacity: 0.6 }]}
            onPress={handleCreateMission}
            disabled={isSubmitting}
          >
            <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.addMissionButtonText}>
              {isSubmitting ? "Menyimpan..." : "Tambah"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.categoryList}>
        {isMissionLoading ? (
          <ActivityIndicator size="small" color="#15803D" />
        ) : missions.length === 0 ? (
          <Text style={styles.emptyMissionText}>
            Belum ada target/misi. Tambahkan target pertamamu di atas.
          </Text>
        ) : (
          missions.map((item) => {
            const isCompleted = item.status === "completed";
            return (
              <View key={item.id} style={styles.missionCard}>
                <TouchableOpacity
                  style={styles.missionLeft}
                  onPress={() => handleToggleMission(item)}
                >
                  <Ionicons
                    name={isCompleted ? "checkbox" : "square-outline"}
                    size={22}
                    color={isCompleted ? "#15803D" : "#64748B"}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.missionTitle,
                        isCompleted && styles.missionTitleCompleted,
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={styles.missionMeta}>
                      +{item.reward_points} poin •{" "}
                      {isCompleted ? "Completed" : "Pending"}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteMissionButton}
                  onPress={() => handleDeleteMission(item.id)}
                >
                  <Ionicons name="trash-outline" size={18} color="#DC2626" />
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </View>

      <Text
        style={{
          fontSize: 11,
          color: "#94A3B8",
          textAlign: "center",
          marginBottom: 8,
        }}
      >
        Perangkat: {Device.brand ?? "Mobile"} {Device.modelName ?? "Device"} ({Device.osName ?? "OS"})
      </Text>

      <Pressable
        style={styles.actionButton}
        onPress={() => router.push("/transactions")}
      >
        <Text style={styles.actionButtonText}>Lihat Detail Transaksi ➔</Text>
      </Pressable>
    </ScrollView>
  );
}