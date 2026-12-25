import { Ionicons } from "@expo/vector-icons";
import { getContentUriAsync } from "expo-file-system/legacy";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { transactionStyles as styles } from "../../styles/transactionStyles";
import type { Transaction } from "../../types/finance";
import { formatRupiah } from "../../utils/currency";
import { normalizeTransactionType } from "../../utils/transactionTotals";
import { formatTanggal } from "../../components/TransactionItem";
import { loadTransactionAttachment, type TransactionAttachmentMeta } from "../../services/transactionAttachmentService";

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [attachment, setAttachment] = useState<TransactionAttachmentMeta | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isImageReceipt = (receipt: NonNullable<TransactionAttachmentMeta["receipt"]>) =>
    Boolean(receipt.mimeType?.startsWith("image/")) ||
    /\.(png|jpe?g|webp|gif|heic)$/i.test(receipt.name);

  const openReceiptExternally = async (uri: string) => {
    try {
      const targetUri =
        Platform.OS === "android" && uri.startsWith("file://")
          ? await getContentUriAsync(uri)
          : uri;
      await Linking.openURL(targetUri);
    } catch {
      Alert.alert(
        "Berkas tidak dapat dibuka",
        "Aplikasi pembuka berkas tidak tersedia di perangkat ini.",
      );
    }
  };

  const handleOpenReceipt = () => {
    if (!attachment?.receipt) return;
    if (isImageReceipt(attachment.receipt)) {
      setPreviewVisible(true);
      return;
    }
    void openReceiptExternally(attachment.receipt.uri);
  };

  useEffect(() => {
    let isActive = true;

    async function loadTransaction() {
      if (!id || !user) {
        setLoading(false);
        return;
      }

      try {
        const { data, error: queryError } = await supabase
          .from("transactions")
          .select("*")
          .eq("id", id)
          .eq("user_id", user.id)
          .single();

        if (queryError) throw queryError;
        if (!isActive) return;

        const type = normalizeTransactionType(data.type);
        if (!type) throw new Error(`Jenis transaksi tidak dikenali: ${data.type}`);

        setTransaction({
          id: String(data.id),
          title: data.title,
          amount: Math.abs(Number(data.amount)),
          type,
          category: data.category || "Lainnya",
          date: data.created_at,
        });
        setAttachment(await loadTransactionAttachment(user.id, String(data.id)));
      } catch (loadError) {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : "Transaksi tidak dapat dimuat.");
        }
      } finally {
        if (isActive) setLoading(false);
      }
    }

    loadTransaction();
    return () => {
      isActive = false;
    };
  }, [id, user]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.listContainer}>
      <Stack.Screen options={{ title: "Detail Transaksi", headerShown: false }} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali ke daftar transaksi"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/transactions"))}
        style={styles.detailBackButton}
      >
        <Ionicons name="arrow-back" size={20} color="#0F172A" />
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.eyebrow}>RIWAYAT KEUANGAN</Text>
        <Text style={styles.title}>Detail transaksi</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#15803D" style={{ marginTop: 32 }} />
      ) : transaction ? (
        <View style={styles.detailCard}>
          <View style={styles.detailIconWrap}>
            <Ionicons
              name={transaction.type === "income" ? "arrow-down" : "arrow-up"}
              size={24}
              color={transaction.type === "income" ? "#15803D" : "#DC2626"}
            />
          </View>
          <Text style={styles.detailTransactionTitle}>{transaction.title}</Text>
          <Text style={transaction.type === "income" ? styles.detailIncomeAmount : styles.detailExpenseAmount}>
            {transaction.type === "income" ? "+" : "−"}{formatRupiah(transaction.amount)}
          </Text>

          <View style={styles.detailDivider} />
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Jenis transaksi</Text>
            <Text style={styles.detailValue}>{transaction.type === "income" ? "Pemasukan" : "Pengeluaran"}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Kategori</Text>
            <Text style={styles.detailValue}>{transaction.category}</Text>
          </View>
          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.detailLabel}>Tanggal</Text>
            <Text style={styles.detailValue}>{formatTanggal(transaction.date)}</Text>
          </View>
          {attachment?.receipt && (
            <Pressable
              accessibilityRole="button"
              onPress={handleOpenReceipt}
              style={({ pressed }) => [
                styles.detailAttachmentRow,
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.detailLabel}>Bukti struk</Text>
                <Text numberOfLines={1} style={styles.detailAttachmentName}>{attachment.receipt.name}</Text>
              </View>
              <Ionicons
                name={isImageReceipt(attachment.receipt) ? "eye-outline" : "open-outline"}
                size={18}
                color="#15803D"
              />
            </Pressable>
          )}
          {attachment?.coords && (
            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.detailLabel}>Lokasi dicatat</Text>
              <Text style={styles.detailValue}>
                {attachment.coords.latitude.toFixed(5)}, {attachment.coords.longitude.toFixed(5)}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Transaksi tidak ditemukan</Text>
          <Text style={styles.emptyDescription}>{error ?? "Periksa kembali transaksi yang dipilih."}</Text>
        </View>
      )}

      {attachment?.receipt && (
        <Modal
          visible={previewVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewVisible(false)}
        >
          <Pressable
            style={styles.previewBackdrop}
            onPress={() => setPreviewVisible(false)}
          >
            <Pressable
              style={styles.previewCard}
              onPress={(event) => event.stopPropagation()}
            >
              <View style={styles.formModalHeader}>
                <Text numberOfLines={1} style={styles.previewTitle}>
                  {attachment.receipt.name}
                </Text>
                <Pressable
                  style={styles.formModalClose}
                  onPress={() => setPreviewVisible(false)}
                >
                  <Ionicons name="close" size={18} color="#475569" />
                </Pressable>
              </View>

              <Image
                source={{ uri: attachment.receipt.uri }}
                style={styles.previewImage}
                resizeMode="contain"
              />

              <Pressable
                style={({ pressed }) => [
                  styles.previewExternalButton,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={() => void openReceiptExternally(attachment.receipt!.uri)}
              >
                <Ionicons name="open-outline" size={16} color="#15803D" />
                <Text style={styles.previewExternalText}>Buka di Aplikasi Lain</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </ScrollView>
  );
}
