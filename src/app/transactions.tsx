import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import TransactionItem from "../components/TransactionItem";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
  loadTransactionAttachment,
  saveTransactionAttachment,
  type TransactionAttachmentMeta,
} from "../services/transactionAttachmentService";
import { transactionStyles as styles } from "../styles/transactionStyles";
import type { Transaction, TransactionCategory, TransactionType } from "../types/finance";
import { formatRupiah } from "../utils/currency";
import { calculateTransactionTotals, normalizeTransactionType } from "../utils/transactionTotals";

type Filter = "all" | TransactionType;
const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "income", label: "Pemasukan" },
  { value: "expense", label: "Pengeluaran" },
];
const categories: TransactionCategory[] = [
  "Makanan", "Transportasi", "Belanja", "Tagihan", "Hiburan",
  "Pendidikan", "Kesehatan", "Tabungan", "Gaji", "Lainnya",
];
const incomeCategories: TransactionCategory[] = ["Gaji", "Tabungan", "Lainnya"];

export default function TransactionsScreen() {
  const { user } = useAuth();
  const { openForm } = useLocalSearchParams<{ openForm?: string }>();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loadingTx, setLoadingTx] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [txError, setTxError] = useState<string | null>(null);

  const [title, setTitle] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState<TransactionCategory>("Makanan");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [isFormVisible, setIsFormVisible] = useState<boolean>(false);

  const [receiptFile, setReceiptFile] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [txLocation, setTxLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [loadingLocation, setLoadingLocation] = useState<boolean>(false);
  const [deviceMetaMap, setDeviceMetaMap] = useState<Record<string, TransactionAttachmentMeta>>({});

  const fetchTransactions = useCallback(async () => {
    if (!user) return;
    try {
      setTxError(null);
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Transaction[] = (data || []).map((row: any) => {
        const type = normalizeTransactionType(row.type);
        if (!type) throw new Error(`Jenis transaksi tidak dikenali: ${row.type}`);
        return {
          id: row.id,
          title: row.title,
          amount: Math.abs(Number(row.amount)),
          type,
          category: row.category || "Lainnya",
          date: row.created_at,
        };
      });

      const attachmentEntries = await Promise.all(
        formatted.map(async (transaction) => [
          transaction.id,
          await loadTransactionAttachment(user.id, transaction.id),
        ] as const),
      );
      setDeviceMetaMap(
        Object.fromEntries(
          attachmentEntries.filter((entry): entry is readonly [string, TransactionAttachmentMeta] => Boolean(entry[1])),
        ),
      );
      setTransactions(formatted);
    } catch (err: any) {
      setTxError(err.message || "Gagal memuat transaksi dari cloud.");
    } finally {
      setLoadingTx(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      fetchTransactions();
    }, [fetchTransactions]),
  );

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
      category,
      date: new Date().toLocaleDateString("id-ID"),
    };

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
            category,
            user_id: user.id,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (data) {
        if (currentReceipt || currentLocation) {
          const attachment: TransactionAttachmentMeta = {
            receipt: currentReceipt
              ? {
                  name: currentReceipt.name,
                  mimeType: currentReceipt.mimeType,
                  size: currentReceipt.size,
                  uri: currentReceipt.uri,
                }
              : undefined,
            coords: currentLocation
              ? {
                  latitude: currentLocation.coords.latitude,
                  longitude: currentLocation.coords.longitude,
                  accuracy: currentLocation.coords.accuracy,
                }
              : undefined,
          };

          try {
            const savedAttachment = await saveTransactionAttachment(user.id, data.id, attachment);
            setDeviceMetaMap((prev) => ({ ...prev, [data.id]: savedAttachment }));
          } catch (attachmentError) {
            setDeviceMetaMap((prev) => ({ ...prev, [data.id]: attachment }));
            Alert.alert(
              "Transaksi tersimpan",
              "Lampiran belum tersimpan permanen. Periksa ruang penyimpanan perangkat lalu coba lagi.",
            );
            console.warn("Lampiran transaksi gagal disimpan:", attachmentError);
          }
        }

        setTransactions((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? {
                  id: data.id,
                  title: data.title,
                  amount: Number(data.amount),
                  type: txType,
                  category: data.category || category,
                  date: data.created_at,
                }
              : item,
          ),
        );
      }
      setIsFormVisible(false);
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

  useEffect(() => {
    if (openForm === "1") {
      setIsFormVisible(true);
    }
  }, [openForm]);

  const visibleTransactions = transactions.filter((item) => {
    const matchesFilter = filter === "all" || item.type === filter;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return matchesFilter;
    return (
      matchesFilter &&
      (item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query))
    );
  });

  const { income: incomeTotal, expense: expenseTotal } = calculateTransactionTotals(transactions);

  const callsign = user?.user_metadata?.callsign || "kamu";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.listContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>KEUANGAN PRIBADI</Text>
        <Text style={styles.title}>Transaksi</Text>
        <Text style={styles.subtitle}>Hai, {callsign}. Catat dan pantau uangmu.</Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.incomeSummaryCard]}>
          <View style={styles.summaryLabelRow}>
            <Ionicons name="arrow-down-circle-outline" size={18} color="#15803D" />
            <Text style={styles.summaryLabel}>Pemasukan</Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.summaryIncome}>
            {formatRupiah(incomeTotal)}
          </Text>
        </View>
        <View style={[styles.summaryCard, styles.expenseSummaryCard]}>
          <View style={styles.summaryLabelRow}>
            <Ionicons name="arrow-up-circle-outline" size={18} color="#DC2626" />
            <Text style={styles.summaryLabel}>Pengeluaran</Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.summaryExpense}>
            {formatRupiah(expenseTotal)}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => setIsFormVisible(true)}
        style={({ pressed }) => [styles.addTransactionButton, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="add" size={20} color="#FFFFFF" />
        <Text style={styles.addTransactionButtonText}>
          Tambah transaksi
        </Text>
      </Pressable>

      <Modal
        visible={isFormVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsFormVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.formModalKeyboard}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={styles.formModalBackdrop}
            onPress={() => setIsFormVisible(false)}
          >
            <Pressable
              style={styles.formModalSheet}
              onPress={(event) => event.stopPropagation()}
            >
            <View style={styles.formModalHeader}>
              <Text style={styles.formTitle}>Catat Transaksi Baru</Text>
              <Pressable
                style={styles.formModalClose}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir transaksi"
                onPress={() => setIsFormVisible(false)}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >

        <TextInput
          placeholder="Judul transaksi (mis. Makan Siang / Gaji)"
          placeholderTextColor="#94A3B8"
          value={title}
          onChangeText={setTitle}
          editable={!submitting}
          style={styles.formInput}
        />

        <TextInput
          placeholder="Nominal (Rp)"
          placeholderTextColor="#94A3B8"
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          editable={!submitting}
          style={styles.formInput}
        />

        {/* Pilihan Tipe Transaksi */}
        <View style={styles.typePickerRow}>
          {(["expense", "income"] as TransactionType[]).map((typeOption) => (
            <Pressable
              key={typeOption}
              onPress={() => {
                setTxType(typeOption);
                setCategory(typeOption === "income" ? "Gaji" : "Makanan");
              }}
              style={[styles.typeOption, txType === typeOption && styles.typeOptionActive]}
            >
              <Text
                style={[styles.typeOptionText, txType === typeOption && styles.typeOptionTextActive]}
              >
                {typeOption === "expense" ? "Pengeluaran" : "Pemasukan"}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Kategori</Text>
        <View style={styles.categoryOptions}>
          {(txType === "income" ? incomeCategories : categories.filter((item) => item !== "Gaji")).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: category === item }}
              onPress={() => setCategory(item)}
              style={[styles.categoryOption, category === item && styles.categoryOptionActive]}
            >
              <Text style={[styles.categoryOptionText, category === item && styles.categoryOptionTextActive]}>
                {item}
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
          style={({ pressed }) => [
            styles.submitTransactionButton,
            submitting && { opacity: 0.65 },
            pressed && { opacity: 0.85 },
          ]}
        >
          {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />}
          <Text style={styles.submitTransactionButtonText}>
            {submitting ? "Menyimpan..." : "Simpan transaksi"}
          </Text>
        </Pressable>
            </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* PENCARIAN TRANSAKSI */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#64748B" />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Cari judul atau kategori..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            onPress={() => setSearchQuery("")}
          >
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </Pressable>
        )}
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

              {meta && (
                <View style={styles.attachmentSummary}>
                  {meta.receipt && (
                    <Text numberOfLines={1} style={styles.attachmentText}>
                      <Ionicons name="document-text-outline" size={14} color="#0369A1" /> {meta.receipt.name}
                    </Text>
                  )}
                  {meta.coords && (
                    <Text style={styles.attachmentText}>
                      <Ionicons name="location-outline" size={14} color="#15803D" /> {meta.coords.latitude.toFixed(4)}, {meta.coords.longitude.toFixed(4)}
                    </Text>
                  )}
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
