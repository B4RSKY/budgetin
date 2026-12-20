import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import TransactionItem from "../components/TransactionItem";
import { useAuth } from "../context/AuthContext";
import {
  cancelSpecificNotification,
  registerForPushNotificationsAsync,
  scheduleDelayedReminder,
  sendInstantLocalNotification,
} from "../lib/notificationService";
import { supabase } from "../lib/supabase";
import { fetchExchangeRate } from "../services/currencyService";
import { transactionStyles as styles } from "../styles/transactionStyles";
import type {
  ExchangeRateResponse,
  Transaction,
  TransactionType,
} from "../types/finance";
import { formatRupiah } from "../utils/currency";

type Filter = "all" | TransactionType;
const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "income", label: "Pemasukan" },
  { value: "expense", label: "Pengeluaran" },
];

interface DeviceAttachmentMeta {
  receipt?: DocumentPicker.DocumentPickerAsset;
  coords?: {
    latitude: number;
    longitude: number;
    accuracy: number | null;
  };
}

export default function TransactionsScreen() {
  const { user, signOut } = useAuth();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loadingTx, setLoadingTx] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [txError, setTxError] = useState<string | null>(null);

  const [title, setTitle] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [receiptFile, setReceiptFile] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [txLocation, setTxLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [loadingLocation, setLoadingLocation] = useState<boolean>(false);
  const [deviceMetaMap, setDeviceMetaMap] = useState<
    Record<string, DeviceAttachmentMeta>
  >({});

  const [exchangeRate, setExchangeRate] = useState<ExchangeRateResponse | null>(
    null,
  );
  const [loadingRate, setLoadingRate] = useState<boolean>(true);
  const [rateError, setRateError] = useState<string | null>(null);

  // State Push & Local Notification (Modul 6)
  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [scheduledNotifId, setScheduledNotifId] = useState<string | null>(null);

  useEffect(() => {
    const loadExchangeRate = async () => {
      try {
        setLoadingRate(true);
        setRateError(null);
        const data = await fetchExchangeRate("USD");
        setExchangeRate(data);
      } catch (error) {
        setRateError(error as string);
      } finally {
        setLoadingRate(false);
      }
    };
    loadExchangeRate();
  }, []);

  const fetchTransactions = useCallback(async () => {
    if (!user) return;
    try {
      setTxError(null);
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Transaction[] = (data || []).map((row: any) => ({
        id: row.id,
        title: row.title,
        amount: Number(row.amount),
        type: row.type as TransactionType,
        category: row.category || "Lainnya",
        date: new Date(row.created_at).toLocaleDateString("id-ID"),
      }));

      setTransactions(formatted);
    } catch (err: any) {
      setTxError(err.message || "Gagal memuat transaksi dari cloud.");
    } finally {
      setLoadingTx(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTransactions();
  };

  const handlePickReceipt = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setReceiptFile(result.assets[0]);
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Gagal", "Tidak dapat membuka pemilih dokumen perangkat.");
    }
  };

  const handleGetLocation = async () => {
    try {
      setLoadingLocation(true);
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert(
          "Izin Ditolak",
          "Aktifkan izin lokasi di pengaturan perangkat untuk menyematkan lokasi transaksi.",
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      setTxLocation(currentLocation);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Gagal", "Gagal mendapatkan koordinat GPS saat ini.");
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleCopyTransaction = async (transaction: Transaction) => {
    const meta = deviceMetaMap[transaction.id];
    const lines = [
      `Transaksi: ${transaction.title}`,
      `Nominal: ${formatRupiah(transaction.amount)} (${transaction.type === "income" ? "Pemasukan" : "Pengeluaran"})`,
      `Tanggal: ${transaction.date}`,
    ];

    if (meta?.receipt) {
      lines.push(`Bukti Struk: ${meta.receipt.name}`);
    }
    if (meta?.coords) {
      lines.push(
        `Lokasi GPS: ${meta.coords.latitude.toFixed(5)}, ${meta.coords.longitude.toFixed(5)}`,
      );
    }

    await Clipboard.setStringAsync(lines.join("\n"));
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      "Tersalin",
      "Ringkasan transaksi berhasil disalin ke clipboard.",
    );
  };

  // 3D. MODUL 6: DAFTARKAN & AMBIL EXPONENT PUSH TOKEN
  const handleRegisterPushToken = async () => {
    try {
      setLoadingToken(true);
      const token = await registerForPushNotificationsAsync();
      if (token) {
        setExpoPushToken(token);
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
      }
    } finally {
      setLoadingToken(false);
    }
  };

  // 3E. MODUL 6: SALIN EXPONENT PUSH TOKEN KE CLIPBOARD
  const handleCopyPushToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert("Tersalin", "ExponentPushToken berhasil disalin ke clipboard.");
  };

  // 3F. MODUL 6: UJI NOTIFIKASI LOKAL INSTAN
  const handleInstantNotif = async () => {
    await sendInstantLocalNotification(
      "Budgetin — Pengingat Keuangan",
      "Jangan lupa catat pengeluaran hari ini ya!",
      { screen: "/transactions" },
    );
  };

  // 3G. MODUL 6: JADWALKAN PENGINGAT 5 DETIK & SIMPAN ID
  const handleScheduleReminder = async () => {
    const id = await scheduleDelayedReminder(
      "Budgetin — Pengingat Terjadwal",
      "Waktunya cek ringkasan transaksi & anggaran Anda!",
      5,
      { screen: "/reports" },
    );
    setScheduledNotifId(id);
    Alert.alert(
      "Pengingat Dijadwalkan",
      "Notifikasi akan muncul dalam 5 detik. Tekan Batalkan jika ingin menghentikan.",
    );
  };

  // 3H. MODUL 6: BATALKAN NOTIFIKASI TERJADWAL BERDASARKAN ID
  const handleCancelReminder = async () => {
    if (!scheduledNotifId) {
      Alert.alert("Info", "Tidak ada pengingat terjadwal yang aktif.");
      return;
    }
    await cancelSpecificNotification(scheduledNotifId);
    setScheduledNotifId(null);
    Alert.alert("Dibatalkan", "Pengingat terjadwal berhasil dibatalkan.");
  };

  const handleAddTransaction = async () => {
    if (!user) return;
    const cleanTitle = title.trim();
    const numericAmount = Number(amount);

    if (!cleanTitle || isNaN(numericAmount) || numericAmount <= 0) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Input Tidak Valid",
        "Masukkan judul dan nominal yang benar.",
      );
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const currentReceipt = receiptFile;
    const currentLocation = txLocation;

    const optimisticItem: Transaction = {
      id: tempId,
      title: cleanTitle,
      amount: numericAmount,
      type: txType,
      category: "Lainnya",
      date: new Date().toLocaleDateString("id-ID"),
    };

    if (currentReceipt || currentLocation) {
      setDeviceMetaMap((prev) => ({
        ...prev,
        [tempId]: {
          receipt: currentReceipt ?? undefined,
          coords: currentLocation
            ? {
                latitude: currentLocation.coords.latitude,
                longitude: currentLocation.coords.longitude,
                accuracy: currentLocation.coords.accuracy,
              }
            : undefined,
        },
      }));
    }

    const previousTransactions = [...transactions];
    setTransactions([optimisticItem, ...transactions]);
    setTitle("");
    setAmount("");
    setReceiptFile(null);
    setTxLocation(null);

    try {
      setSubmitting(true);
      const { data, error } = await supabase
        .from("transactions")
        .insert([
          {
            title: cleanTitle,
            amount: numericAmount,
            type: txType,
            user_id: user.id,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Kirim notifikasi lokal instan saat transaksi tersimpan ke cloud
      await sendInstantLocalNotification(
        "Transaksi Tersimpan",
        `${cleanTitle} (${formatRupiah(numericAmount)}) berhasil dicatat ke cloud.`,
        { screen: "/transactions" },
      );

      if (data) {
        if (currentReceipt || currentLocation) {
          setDeviceMetaMap((prev) => {
            const updated = { ...prev };
            updated[data.id] = updated[tempId];
            delete updated[tempId];
            return updated;
          });
        }

        setTransactions((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? {
                  id: data.id,
                  title: data.title,
                  amount: Number(data.amount),
                  type: data.type as TransactionType,
                  category: data.category || "Lainnya",
                  date: new Date(data.created_at).toLocaleDateString("id-ID"),
                }
              : item,
          ),
        );
      }
    } catch (err: any) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTransactions(previousTransactions);
      Alert.alert(
        "Gagal Menyimpan",
        err.message || "Terjadi kesalahan server.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTransactions =
    filter === "all"
      ? transactions
      : transactions.filter((item) => item.type === filter);

  const callsign = user?.user_metadata?.callsign || user?.email || "Pengguna";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.listContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* HEADER + TOMBOL LOGOUT */}
      <View
        style={[
          styles.header,
          {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          },
        ]}
      >
        <View>
          <Text style={styles.title}>Transaksi</Text>
          <Text style={styles.subtitle}>Akun: {callsign}</Text>
          <Text style={[styles.demoLabel, { color: "#15803D" }]}>
            Cloud Sync + Native Device Access
          </Text>
        </View>

        <Pressable
          onPress={signOut}
          style={{
            backgroundColor: "#FEE2E2",
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: "#FCA5A5",
          }}
        >
          <Text style={{ color: "#DC2626", fontWeight: "700", fontSize: 12 }}>
            Keluar
          </Text>
        </Pressable>
      </View>

      {/* --- KOTAK INFO API KURS (MODUL 3) --- */}
      <View
        style={{
          padding: 15,
          backgroundColor: "#e0f2fe",
          borderRadius: 8,
          marginBottom: 15,
          marginHorizontal: 20,
        }}
      >
        <Text
          style={{
            fontSize: 13,
            color: "#0284c7",
            marginBottom: 5,
            fontWeight: "bold",
          }}
        >
          Info Kurs Terkini (USD ke IDR)
        </Text>
        {loadingRate ? (
          <ActivityIndicator
            size="small"
            color="#0284c7"
            style={{ alignSelf: "flex-start" }}
          />
        ) : rateError ? (
          <Text style={{ color: "red", fontSize: 13 }}>{rateError}</Text>
        ) : (
          <Text style={{ fontSize: 16, fontWeight: "bold", color: "#0369a1" }}>
            1 USD ={" "}
            {exchangeRate?.rates.IDR
              ? formatRupiah(exchangeRate.rates.IDR)
              : "-"}
          </Text>
        )}
      </View>

      {/* --- KARTU NOTIFIKASI & PUSH TOKEN (MODUL 6) --- */}
      <View
        style={{
          backgroundColor: "#FFFFFF",
          marginHorizontal: 20,
          marginBottom: 16,
          padding: 14,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: "#E2E8F0",
        }}
      >
        <Text
          style={{
            fontSize: 14,
            fontWeight: "700",
            color: "#0F172A",
            marginBottom: 8,
          }}
        >
          Notifikasi & Push Token
        </Text>

        {/* Baris Pendaftaran & Salin Token */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
          <Pressable
            onPress={handleRegisterPushToken}
            disabled={loadingToken}
            style={{
              flex: 1,
              backgroundColor: "#0284C7",
              paddingVertical: 9,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>
              {loadingToken ? "Mengambil Token..." : "Ambil Push Token"}
            </Text>
          </Pressable>

          {expoPushToken ? (
            <Pressable
              onPress={handleCopyPushToken}
              style={{
                backgroundColor: "#E2E8F0",
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 8,
                justifyContent: "center",
              }}
            >
              <Text
                style={{ color: "#334155", fontWeight: "700", fontSize: 12 }}
              >
                Salin Token
              </Text>
            </Pressable>
          ) : null}
        </View>

        {expoPushToken ? (
          <Text
            selectable
            numberOfLines={2}
            style={{
              fontSize: 11,
              color: "#0369A1",
              backgroundColor: "#E0F2FE",
              padding: 8,
              borderRadius: 6,
              marginBottom: 10,
            }}
          >
            {expoPushToken}
          </Text>
        ) : (
          <Text style={{ fontSize: 11, color: "#64748B", marginBottom: 10 }}>
            Belum terdaftar. Tekan "Ambil Push Token" di perangkat fisik.
          </Text>
        )}

        {/* Baris Notifikasi Lokal & Terjadwal */}
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable
            onPress={handleInstantNotif}
            style={{
              flex: 1,
              backgroundColor: "#F0FDF4",
              borderWidth: 1,
              borderColor: "#BBF7D0",
              paddingVertical: 8,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#15803D", fontWeight: "700", fontSize: 11 }}>
              Notif Instan
            </Text>
          </Pressable>

          <Pressable
            onPress={handleScheduleReminder}
            style={{
              flex: 1,
              backgroundColor: "#EFF6FF",
              borderWidth: 1,
              borderColor: "#BFDBFE",
              paddingVertical: 8,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#1D4ED8", fontWeight: "700", fontSize: 11 }}>
              Pengingat 5 dtk
            </Text>
          </Pressable>

          <Pressable
            onPress={handleCancelReminder}
            style={{
              flex: 1,
              backgroundColor: "#FEF2F2",
              borderWidth: 1,
              borderColor: "#FECACA",
              paddingVertical: 8,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#DC2626", fontWeight: "700", fontSize: 11 }}>
              Batal Pengingat
            </Text>
          </Pressable>
        </View>

        {scheduledNotifId ? (
          <Text style={{ fontSize: 10, color: "#64748B", marginTop: 6 }}>
            ID Terjadwal Aktif: {scheduledNotifId}
          </Text>
        ) : null}
      </View>

      {/* --- FORM TAMBAH TRANSAKSI + FITUR DEVICE ACCESS (MODUL 5) --- */}
      <View
        style={{
          backgroundColor: "#FFFFFF",
          marginHorizontal: 20,
          marginBottom: 16,
          padding: 14,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: "#E2E8F0",
        }}
      >
        <Text
          style={{
            fontSize: 14,
            fontWeight: "700",
            color: "#0F172A",
            marginBottom: 10,
          }}
        >
          Catat Transaksi Baru
        </Text>

        <TextInput
          placeholder="Judul transaksi (mis. Makan Siang / Gaji)"
          value={title}
          onChangeText={setTitle}
          editable={!submitting}
          style={{
            backgroundColor: "#F8FAFC",
            borderWidth: 1,
            borderColor: "#CBD5E1",
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 8,
            fontSize: 14,
          }}
        />

        <TextInput
          placeholder="Nominal (Rp)"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          editable={!submitting}
          style={{
            backgroundColor: "#F8FAFC",
            borderWidth: 1,
            borderColor: "#CBD5E1",
            borderRadius: 8,
            paddingHorizontal: 12,
            paddingVertical: 10,
            marginBottom: 10,
            fontSize: 14,
          }}
        />

        {/* Pilihan Tipe Transaksi */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
          {(["expense", "income"] as TransactionType[]).map((typeOption) => (
            <Pressable
              key={typeOption}
              onPress={() => setTxType(typeOption)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 8,
                alignItems: "center",
                backgroundColor: txType === typeOption ? "#15803D" : "#F1F5F9",
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: txType === typeOption ? "#FFFFFF" : "#475569",
                }}
              >
                {typeOption === "expense" ? "Pengeluaran" : "Pemasukan"}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Tombol Native Device Access: Document Picker & Location GPS */}
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
          <Pressable
            onPress={handlePickReceipt}
            disabled={submitting}
            style={{
              flex: 1,
              backgroundColor: "#EFF6FF",
              borderWidth: 1,
              borderColor: "#BFDBFE",
              paddingVertical: 9,
              paddingHorizontal: 10,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#1D4ED8", fontWeight: "700", fontSize: 12 }}>
              {receiptFile ? "Ganti Bukti Struk" : "+ Lampirkan Struk"}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleGetLocation}
            disabled={submitting || loadingLocation}
            style={{
              flex: 1,
              backgroundColor: "#F0FDF4",
              borderWidth: 1,
              borderColor: "#BBF7D0",
              paddingVertical: 9,
              paddingHorizontal: 10,
              borderRadius: 8,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#15803D", fontWeight: "700", fontSize: 12 }}>
              {loadingLocation
                ? "Mencari GPS..."
                : txLocation
                  ? "Perbarui Lokasi"
                  : "+ Tag Lokasi GPS"}
            </Text>
          </Pressable>
        </View>

        {/* Conditional Rendering Hasil Document Picker */}
        {receiptFile && (
          <View
            style={{
              backgroundColor: "#F8FAFC",
              padding: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: "#CBD5E1",
              marginBottom: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#0F172A" }}
              >
                Bukti Terlampir: {receiptFile.name}
              </Text>
              <Pressable onPress={() => setReceiptFile(null)}>
                <Text
                  style={{ fontSize: 11, color: "#DC2626", fontWeight: "700" }}
                >
                  Hapus
                </Text>
              </Pressable>
            </View>
            <Text style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
              Ukuran:{" "}
              {receiptFile.size
                ? `${(receiptFile.size / 1024).toFixed(1)} KB`
                : "Tidak diketahui"}{" "}
              | Tipe: {receiptFile.mimeType ?? "Dokumen"}
            </Text>
          </View>
        )}

        {/* Conditional Rendering Hasil Location/GPS */}
        {txLocation && (
          <View
            style={{
              backgroundColor: "#F8FAFC",
              padding: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: "#CBD5E1",
              marginBottom: 10,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#0F172A" }}
              >
                Koordinat GPS Tersemat
              </Text>
              <Pressable onPress={() => setTxLocation(null)}>
                <Text
                  style={{ fontSize: 11, color: "#DC2626", fontWeight: "700" }}
                >
                  Hapus
                </Text>
              </Pressable>
            </View>
            <Text style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
              Lat: {txLocation.coords.latitude.toFixed(6)} | Lon:{" "}
              {txLocation.coords.longitude.toFixed(6)}
            </Text>
            <Text style={{ fontSize: 11, color: "#64748B" }}>
              Akurasi:{" "}
              {txLocation.coords.accuracy
                ? `${txLocation.coords.accuracy.toFixed(1)} meter`
                : "-"}
            </Text>
          </View>
        )}

        <Pressable
          onPress={handleAddTransaction}
          disabled={submitting}
          style={{
            backgroundColor: submitting ? "#86EFAC" : "#15803D",
            paddingVertical: 11,
            borderRadius: 8,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
            {submitting ? "Menyimpan..." : "+ Simpan ke Cloud"}
          </Text>
        </Pressable>
      </View>

      {/* FILTER KATEGORI */}
      <View style={styles.filterRow}>
        {filters.map((item) => (
          <Pressable
            key={item.value}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item.value }}
            style={[
              styles.filterButton,
              filter === item.value && styles.filterButtonActive,
            ]}
            onPress={() => setFilter(item.value)}
          >
            <Text
              style={[
                styles.filterText,
                filter === item.value && styles.filterTextActive,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>
        Daftar Transaksi ({visibleTransactions.length})
      </Text>

      {/* DAFTAR TRANSAKSI DARI SUPABASE + INFO LAMPIRAN DEVICE */}
      {loadingTx ? (
        <ActivityIndicator
          size="large"
          color="#15803D"
          style={{ marginTop: 20 }}
        />
      ) : txError ? (
        <View style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: "#DC2626" }]}>
            Gagal Memuat Data
          </Text>
          <Text style={styles.emptyDescription}>{txError}</Text>
        </View>
      ) : visibleTransactions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
          <Text style={styles.emptyDescription}>
            Tambahkan transaksi baru di atas atau tarik layar ke bawah untuk
            memuat ulang.
          </Text>
        </View>
      ) : (
        visibleTransactions.map((transaction) => {
          const meta = deviceMetaMap[transaction.id];
          return (
            <View key={transaction.id} style={{ marginBottom: 4 }}>
              <TransactionItem
                transaction={transaction}
                onPress={() =>
                  router.push({
                    pathname: "/transaction/[id]",
                    params: { id: transaction.id },
                  })
                }
              />

              {/* Baris Info Lampiran Device & Tombol Salin Clipboard */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginHorizontal: 20,
                  marginTop: -6,
                  marginBottom: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  backgroundColor: "#F1F5F9",
                  borderBottomLeftRadius: 10,
                  borderBottomRightRadius: 10,
                }}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  {meta?.receipt ? (
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 11, color: "#1D4ED8" }}
                    >
                      Struk: {meta.receipt.name}
                    </Text>
                  ) : null}
                  {meta?.coords ? (
                    <Text style={{ fontSize: 11, color: "#15803D" }}>
                      GPS: {meta.coords.latitude.toFixed(4)},{" "}
                      {meta.coords.longitude.toFixed(4)}
                    </Text>
                  ) : null}
                  {!meta?.receipt && !meta?.coords ? (
                    <Text style={{ fontSize: 11, color: "#64748B" }}>
                      Tanpa lampiran perangkat
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={() => handleCopyTransaction(transaction)}
                  style={{
                    backgroundColor: "#E2E8F0",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: "#334155",
                    }}
                  >
                    Salin
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
