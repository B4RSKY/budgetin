import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import type { ExchangeRateResponse, Transaction } from "../types/finance";

import { fetchExchangeRate } from "../services/currencyService";
import { styles } from "../styles/HomeStyle";
import { calculateTransactionTotals, normalizeTransactionType } from "../utils/transactionTotals";

export default function HomeScreen() {
  const [showBalance, setShowBalance] = useState(true);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const { user, signOut } = useAuth();

  // Mengambil transaksi milik pengguna yang sedang login dari Supabase.
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [transactionError, setTransactionError] = useState<string | null>(null);

  const loadTransactions = useCallback(async (): Promise<void> => {
    if (!user) {
      setTransactions([]);
      setLoadingTransactions(false);
      setRefreshing(false);
      return;
    }

    try {
      setTransactionError(null);
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Transaction[] = (data ?? []).map((row: any) => {
        const type = normalizeTransactionType(row.type);
        if (!type) throw new Error(`Jenis transaksi tidak dikenali: ${row.type}`);
        return {
          id: String(row.id),
          title: row.title,
          amount: Math.abs(Number(row.amount)),
          type,
          category: row.category || "Umum",
          date: row.created_at,
        };
      });

      setTransactions(formatted);
    } catch (error: any) {
      setTransactionError(error?.message || "Gagal memuat transaksi dari Supabase.");
    } finally {
      setLoadingTransactions(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadTransactions();
    }, [loadTransactions]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadTransactions();
  };

  const { income, expense, balance } = calculateTransactionTotals(transactions);
  const recentTransactions = transactions.slice(0, 4);
  const displayName =
    user?.user_metadata?.callsign?.trim() ||
    user?.email?.split("@")[0] ||
    "Pengguna";
  const avatarInitial = displayName.charAt(0).toUpperCase();

  // State untuk menyimpan data API kurs pada Landing Page.
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateResponse | null>(null);
  const [loadingRate, setLoadingRate] = useState<boolean>(true);
  const [rateError, setRateError] = useState<string | null>(null);

  // Custom async function untuk mengambil kurs USD ke IDR.
  const loadExchangeRate = useCallback(async (): Promise<void> => {
    try {
      setLoadingRate(true);
      setRateError(null);
      const data = await fetchExchangeRate("USD");
      setExchangeRate(data);
    } catch (error) {
      setRateError(
        typeof error === "string" ? error : "Gagal memuat informasi kurs."
      );
    } finally {
      setLoadingRate(false);
    }
  }, []);

  useEffect(() => {
    loadExchangeRate();
  }, [loadExchangeRate]);


  const formatRupiah = (number: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(number);
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#F8FAFC"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/budgetin-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <Pressable
            style={({ pressed }) => [styles.profileButton, pressed && { opacity: 0.75 }]}
            accessibilityRole="button"
            accessibilityLabel="Buka profil dan pengaturan akun"
            onPress={() => setProfileModalVisible(true)}
          >
            <Ionicons
              name="person-outline"
              size={21}
              color="#15803D"
            />
          </Pressable>
        </View>

        {/* GREETING */}
        <View style={styles.greeting}>
          <Text style={styles.greetingSmall}>
            Selamat datang, {displayName} 👋
          </Text>

          <Text style={styles.greetingTitle}>
            Kelola keuanganmu dengan Budgetin
          </Text>
        </View>

        {/* TOTAL SALDO */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.balanceLabel}>
              Total Saldo
            </Text>

            <Pressable
              onPress={() =>
                setShowBalance((previous) => !previous)
              }
            >
              <Ionicons
                name={
                  showBalance
                    ? "eye-outline"
                    : "eye-off-outline"
                }
                size={24}
                color="#FFFFFF"
              />
            </Pressable>
          </View>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.balanceAmount}
          >
            {showBalance
              ? formatRupiah(balance)
              : "Rp •••••••"}
          </Text>

          <Text style={styles.balanceDescription}>
            {loadingTransactions ? "Memuat saldo..." : "Saldo saat ini"}
          </Text>
        </View>

        {/* PEMASUKAN DAN PENGELUARAN */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconIncome}>
              <Ionicons
                name="arrow-down-outline"
                size={20}
                color="#15803D"
              />
            </View>

            <Text style={styles.summaryLabel}>
              Pemasukan
            </Text>

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.incomeAmount}
            >
              {formatRupiah(income)}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryIconExpense}>
              <Ionicons
                name="arrow-up-outline"
                size={20}
                color="#DC2626"
              />
            </View>

            <Text style={styles.summaryLabel}>
              Pengeluaran
            </Text>

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.expenseAmount}
            >
              {formatRupiah(expense)}
            </Text>
          </View>
        </View>

        {/* INFORMASI KURS DARI EXTERNAL API */}
        <View style={styles.rateCard}>
          <View style={styles.rateLeft}>
            <View style={styles.rateIconBox}>
              <Ionicons name="swap-horizontal-outline" size={18} color="#15803D" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rateLabel}>Kurs USD → IDR</Text>
              {loadingRate ? (
                <View style={styles.rateLoadingRow}>
                  <ActivityIndicator size="small" color="#15803D" />
                  <Text style={styles.rateSubtext}>Memuat kurs...</Text>
                </View>
              ) : rateError ? (
                <Text style={styles.rateErrorText} numberOfLines={1}>
                  {rateError}
                </Text>
              ) : (
                <Text style={styles.rateValue}>
                  1 USD ={" "}
                  {exchangeRate?.rates?.IDR
                    ? formatRupiah(exchangeRate.rates.IDR)
                    : "-"}
                </Text>
              )}
            </View>
          </View>

          <Pressable
            onPress={loadExchangeRate}
            disabled={loadingRate}
            accessibilityRole="button"
            accessibilityLabel="Muat ulang kurs mata uang"
            style={({ pressed }) => [styles.rateRefreshButton, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="refresh-outline" size={18} color="#15803D" />
          </Pressable>
        </View>

        {/* TRANSAKSI TERBARU */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Transaksi Terbaru
          </Text>

          <Pressable
            onPress={() => router.replace("/transactions")}
            style={({ pressed }) => pressed && { opacity: 0.7 }}
          >
            <Text style={styles.seeAll}>
              Lihat semua
            </Text>
          </Pressable>
        </View>

        <View style={styles.transactionContainer}>
          {loadingTransactions ? (
            <ActivityIndicator size="small" color="#15803D" />
          ) : transactionError ? (
            <View>
              <Text style={[styles.transactionCategory, { color: "#DC2626" }]}>
                {transactionError}
              </Text>
              <Pressable onPress={loadTransactions} style={{ marginTop: 8 }}>
                <Text style={styles.seeAll}>Coba muat ulang</Text>
              </Pressable>
            </View>
          ) : recentTransactions.length > 0 ? (
            recentTransactions.map((transaction, index) => {
              const isIncome = transaction.type === "income";

              return (
                <Pressable
                  key={transaction.id}
                  onPress={() =>
                    router.push({
                      pathname: "/transaction/[id]",
                      params: { id: transaction.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.transactionItem,
                    index === recentTransactions.length - 1 &&
                      styles.lastTransaction,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <View style={styles.transactionLeft}>
                    <View
                      style={[
                        styles.transactionIcon,
                        isIncome
                          ? styles.incomeIcon
                          : styles.expenseIcon,
                      ]}
                    >
                      <Ionicons
                        name={
                          isIncome
                            ? "arrow-down-outline"
                            : "arrow-up-outline"
                        }
                        size={19}
                        color={
                          isIncome ? "#15803D" : "#DC2626"
                        }
                      />
                    </View>

                    <View style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
                      <Text numberOfLines={1} style={styles.transactionTitle}>
                        {transaction.title}
                      </Text>

                      <Text numberOfLines={1} style={styles.transactionCategory}>
                        {transaction.category}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.transactionAmount,
                      isIncome
                        ? styles.incomeText
                        : styles.expenseText,
                    ]}
                  >
                    {isIncome ? "+" : "-"}
                    {formatRupiah(transaction.amount)}
                  </Text>
                </Pressable>
              );
            })
          ) : (
            <Text style={styles.transactionCategory}>
              Belum ada transaksi.
            </Text>
          )}
        </View>

        {/* AKSES CEPAT */}
        <Text style={styles.sectionTitle}>
          Akses Cepat
        </Text>

        <View style={styles.quickActionRow}>
          <Pressable
            style={({ pressed }) => [styles.quickAction, pressed && { opacity: 0.75 }]}
            onPress={() =>
              router.replace({
                pathname: "/transactions",
                params: { openForm: "1" },
              })
            }
          >
            <View style={styles.quickIconContainer}>
              <Ionicons
                name="add-outline"
                size={25}
                color="#15803D"
              />
            </View>

            <Text style={styles.quickText}>
              Tambah Transaksi
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.quickAction, pressed && { opacity: 0.75 }]}
            onPress={() => router.replace("/reports")}
          >
            <View style={styles.quickIconContainer}>
              <Ionicons
                name="stats-chart-outline"
                size={22}
                color="#15803D"
              />
            </View>

            <Text style={styles.quickText}>
              Lihat Statistik
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* PROFILE MODAL */}
      <Modal
        visible={profileModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setProfileModalVisible(false)}
        >
          <Pressable
            style={styles.profileModalCard}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalHeaderTitle}>Profil Akun</Text>
              <Pressable
                style={styles.modalCloseButton}
                accessibilityRole="button"
                accessibilityLabel="Tutup dialog profil"
                onPress={() => setProfileModalVisible(false)}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </Pressable>
            </View>

            <View style={styles.profileIdentity}>
              <View style={styles.profileAvatarLarge}>
                <Text style={styles.profileAvatarInitial}>
                  {avatarInitial}
                </Text>
              </View>

              <Text style={styles.profileName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email || "-"}
              </Text>

              <View style={styles.profileStatusBadge}>
                <View style={styles.profileStatusDot} />
                <Text style={styles.profileStatusText}>Akun Terhubung</Text>
              </View>
            </View>

            <View style={styles.profileStatsBox}>
              <View style={styles.profileStatItem}>
                <Text style={styles.profileStatLabel}>Total Transaksi</Text>
                <Text style={styles.profileStatValue}>
                  {transactions.length} catatan
                </Text>
              </View>

              <View style={styles.profileStatDivider} />

              <View style={styles.profileStatItem}>
                <Text style={styles.profileStatLabel}>Total Saldo</Text>
                <Text style={styles.profileStatValue} numberOfLines={1}>
                  {showBalance ? formatRupiah(balance) : "••••••••"}
                </Text>
              </View>
            </View>

            <View style={styles.modalActionRow}>
              <Pressable
                style={styles.modalSecondaryButton}
                onPress={() => setProfileModalVisible(false)}
              >
                <Text style={styles.modalSecondaryText}>Tutup</Text>
              </Pressable>

              <Pressable
                style={styles.modalLogoutButton}
                onPress={() => {
                  setProfileModalVisible(false);
                  void signOut();
                }}
              >
                <Ionicons name="log-out-outline" size={18} color="#DC2626" />
                <Text style={styles.modalLogoutText}>Keluar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
