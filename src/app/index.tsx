
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import * as Device from "expo-device";
import * as Location from "expo-location";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import type {
  ExchangeRateResponse,
  Transaction,
  TransactionType,
} from "../types/finance";

import { fetchExchangeRate } from "../services/currencyService";
import { styles } from "../styles/HomeStyle";

export default function HomeScreen() {
  const [showBalance, setShowBalance] = useState(true);
  const { user } = useAuth();

  // DEVICE ACCESS: state lokasi perangkat.
  const [location, setLocation] =
    useState<Location.LocationObject | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);

  // Mengambil lokasi: browser memakai Geolocation API,
  // aplikasi native memakai expo-location.
  const handleGetLocation = async (): Promise<void> => {
    setLoadingLocation(true);

    // KHUSUS WEB / BROWSER
    if (Platform.OS === "web") {
      if (
        typeof navigator === "undefined" ||
        !navigator.geolocation
      ) {
        setLoadingLocation(false);
        Alert.alert(
          "Lokasi Tidak Didukung",
          "Browser ini tidak mendukung fitur lokasi."
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              altitude: position.coords.altitude,
              accuracy: position.coords.accuracy,
              altitudeAccuracy: position.coords.altitudeAccuracy,
              heading: position.coords.heading,
              speed: position.coords.speed,
            },
            timestamp: position.timestamp,
          });

          setLoadingLocation(false);
        },
        (error) => {
          setLoadingLocation(false);

          const message =
            error.code === error.PERMISSION_DENIED
              ? "Izin lokasi ditolak. Izinkan Location untuk localhost melalui pengaturan situs browser."
              : error.code === error.POSITION_UNAVAILABLE
                ? "Lokasi tidak tersedia. Periksa koneksi dan pengaturan lokasi perangkat."
                : "Permintaan lokasi terlalu lama. Coba lagi.";

          Alert.alert("Gagal Mengambil Lokasi", message);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }
      );

      return;
    }

    // KHUSUS ANDROID / IOS
    try {
      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert(
          "Izin Lokasi Ditolak",
          "Izinkan akses lokasi agar Budgetin dapat mengambil koordinat perangkat."
        );
        return;
      }

      const currentLocation =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      setLocation(currentLocation);
    } catch (error) {
      Alert.alert(
        "Gagal Mengambil Lokasi",
        "Pastikan GPS perangkat aktif, lalu coba lagi."
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  // DATA TRANSAKSI DARI SUPABASE
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [transactionError, setTransactionError] =
    useState<string | null>(null);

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
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formatted: Transaction[] = (data ?? []).map(
        (row: any) => ({
          id: String(row.id),
          title: row.title,
          amount: Number(row.amount),
          type: row.type as TransactionType,
          category: row.category || "Umum",
          date: row.created_at,
        })
      );

      setTransactions(formatted);
    } catch (error: any) {
      setTransactionError(
        error?.message ||
          "Gagal memuat transaksi dari Supabase."
      );
    } finally {
      setLoadingTransactions(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTransactions();
  };

  const income = transactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + item.amount, 0);

  const expense = transactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + item.amount, 0);

  const balance = income - expense;
  const recentTransactions = transactions.slice(0, 4);

  // DATA KURS MATA UANG
  const [exchangeRate, setExchangeRate] =
    useState<ExchangeRateResponse | null>(null);

  const [loadingRate, setLoadingRate] = useState<boolean>(true);
  const [rateError, setRateError] = useState<string | null>(null);

  const loadExchangeRate = useCallback(async (): Promise<void> => {
    try {
      setLoadingRate(true);
      setRateError(null);

      const data = await fetchExchangeRate("USD");
      setExchangeRate(data);
    } catch (error) {
      setRateError(
        typeof error === "string"
          ? error
          : "Gagal memuat informasi kurs."
      );
    } finally {
      setLoadingRate(false);
    }
  }, []);

  useEffect(() => {
    loadExchangeRate();
  }, [loadExchangeRate]);

  // FORMAT RUPIAH
  const formatRupiah = (number: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.abs(number));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#F8FAFC"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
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
            style={styles.profileButton}
            onPress={() =>
              Alert.alert(
                "Profil Budgetin",
                `${user?.user_metadata?.callsign || "Pengguna"}\n${user?.email || "-"}`
              )
            }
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
            Selamat datang 👋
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

          <Text style={styles.balanceAmount}>
            {showBalance
              ? formatRupiah(balance)
              : "Rp •••••••"}
          </Text>

          <Text style={styles.balanceDescription}>
            {loadingTransactions
              ? "Memuat saldo..."
              : "Saldo saat ini"}
          </Text>
        </View>

        {/* PEMASUKAN DAN PENGELUARAN */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIconIncome}>
              <Ionicons
                name="arrow-up-outline"
                size={20}
                color="#15803D"
              />
            </View>

            <Text style={styles.summaryLabel}>
              Pemasukan
            </Text>

            <Text style={styles.incomeAmount}>
              {formatRupiah(income)}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryIconExpense}>
              <Ionicons
                name="arrow-down-outline"
                size={20}
                color="#DC2626"
              />
            </View>

            <Text style={styles.summaryLabel}>
              Pengeluaran
            </Text>

            <Text style={styles.expenseAmount}>
              {formatRupiah(expense)}
            </Text>
          </View>
        </View>

        {/* INFORMASI KURS */}
        <View
          style={{
            backgroundColor: "#EFF6FF",
            borderRadius: 16,
            padding: 16,
            marginBottom: 28,
            borderWidth: 1,
            borderColor: "#BFDBFE",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <Text
              style={{
                color: "#1D4ED8",
                fontSize: 14,
                fontWeight: "700",
              }}
            >
              Informasi Kurs Mata Uang
            </Text>

            <Pressable
              onPress={loadExchangeRate}
              disabled={loadingRate}
              accessibilityRole="button"
              accessibilityLabel="Muat ulang kurs mata uang"
            >
              <Ionicons
                name="refresh-outline"
                size={20}
                color="#1D4ED8"
              />
            </Pressable>
          </View>

          <Text
            style={{
              color: "#475569",
              fontSize: 12,
              marginBottom: 8,
            }}
          >
            Data langsung dari External API (USD ke IDR)
          </Text>

          {loadingRate ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <ActivityIndicator
                size="small"
                color="#2563EB"
              />
              <Text style={{ color: "#475569", fontSize: 13 }}>
                Mengambil data kurs...
              </Text>
            </View>
          ) : rateError ? (
            <View>
              <Text
                style={{
                  color: "#B91C1C",
                  fontSize: 13,
                  marginBottom: 8,
                }}
              >
                {rateError}
              </Text>

              <Pressable onPress={loadExchangeRate}>
                <Text
                  style={{
                    color: "#1D4ED8",
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  Coba lagi
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text
              style={{
                color: "#1E40AF",
                fontSize: 20,
                fontWeight: "800",
              }}
            >
              1 USD ={" "}
              {exchangeRate?.rates?.IDR
                ? formatRupiah(exchangeRate.rates.IDR)
                : "-"}
            </Text>
          )}

          {exchangeRate?.time_last_update_utc ? (
            <Text
              style={{
                color: "#64748B",
                fontSize: 10,
                marginTop: 6,
              }}
            >
              Pembaruan: {exchangeRate.time_last_update_utc}
            </Text>
          ) : null}
        </View>

        {/* DEVICE ACCESS */}
        <View
          style={{
            backgroundColor: "#F0FDF4",
            borderRadius: 16,
            padding: 16,
            marginBottom: 28,
            borderWidth: 1,
            borderColor: "#BBF7D0",
          }}
        >
          <Text
            style={{
              color: "#166534",
              fontSize: 15,
              fontWeight: "700",
              marginBottom: 12,
            }}
          >
            Device Access
          </Text>

          {/* INFORMASI PERANGKAT */}
          <View style={{ marginBottom: 14 }}>
            <Text
              style={{
                color: "#475569",
                fontSize: 12,
                marginBottom: 4,
              }}
            >
              Informasi Perangkat
            </Text>

            <Text
              style={{
                color: "#166534",
                fontSize: 13,
                marginBottom: 3,
              }}
            >
              Merek:{" "}
              {Device.manufacturer ||
                Device.brand ||
                "Tidak diketahui"}
            </Text>

            <Text
              style={{
                color: "#166534",
                fontSize: 13,
                marginBottom: 3,
              }}
            >
              Model: {Device.modelName || "Tidak diketahui"}
            </Text>

            <Text style={{ color: "#166534", fontSize: 13 }}>
              Sistem Operasi: {Device.osName || "Tidak diketahui"}{" "}
              {Device.osVersion || ""}
            </Text>
          </View>

          {/* LOKASI PERANGKAT */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#BBF7D0",
              paddingTop: 12,
            }}
          >
            <Text
              style={{
                color: "#475569",
                fontSize: 12,
                marginBottom: 8,
              }}
            >
              Lokasi Perangkat (GPS)
            </Text>

            <Pressable
              onPress={handleGetLocation}
              disabled={loadingLocation}
              style={{
                backgroundColor: loadingLocation
                  ? "#86EFAC"
                  : "#15803D",
                paddingVertical: 11,
                paddingHorizontal: 14,
                borderRadius: 10,
                alignItems: "center",
                marginBottom: 10,
              }}
              accessibilityRole="button"
              accessibilityLabel="Ambil lokasi perangkat"
            >
              {loadingLocation ? (
                <ActivityIndicator
                  size="small"
                  color="#FFFFFF"
                />
              ) : (
                <Text
                  style={{
                    color: "#FFFFFF",
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  Ambil Lokasi Saya
                </Text>
              )}
            </Pressable>

            {location ? (
              <View>
                <Text
                  style={{
                    color: "#166534",
                    fontSize: 12,
                    marginBottom: 4,
                  }}
                >
                  Latitude: {location.coords.latitude.toFixed(6)}
                </Text>

                <Text
                  style={{
                    color: "#166534",
                    fontSize: 12,
                    marginBottom: 4,
                  }}
                >
                  Longitude: {location.coords.longitude.toFixed(6)}
                </Text>

                <Text style={{ color: "#166534", fontSize: 12 }}>
                  Akurasi:{" "}
                  {location.coords.accuracy != null
                    ? `${location.coords.accuracy.toFixed(1)} meter`
                    : "Tidak tersedia"}
                </Text>
              </View>
            ) : (
              <Text
                style={{ color: "#64748B", fontSize: 12 }}
              >
                Tekan tombol untuk mengambil koordinat lokasi perangkat.
              </Text>
            )}
          </View>
        </View>

        {/* TRANSAKSI TERBARU */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Transaksi Terbaru
          </Text>

          <Pressable
            onPress={() => router.push("/transactions")}
          >
            <Text style={styles.seeAll}>
              Lihat semua
            </Text>
          </Pressable>
        </View>

        <View style={styles.transactionContainer}>
          {loadingTransactions ? (
            <ActivityIndicator
              size="small"
              color="#15803D"
            />
          ) : transactionError ? (
            <View>
              <Text
                style={[
                  styles.transactionCategory,
                  { color: "#DC2626" },
                ]}
              >
                {transactionError}
              </Text>

              <Pressable
                onPress={loadTransactions}
                style={{ marginTop: 8 }}
              >
                <Text style={styles.seeAll}>
                  Coba muat ulang
                </Text>
              </Pressable>
            </View>
          ) : recentTransactions.length > 0 ? (
            recentTransactions.map((transaction, index) => {
              const isIncome = transaction.type === "income";

              return (
                <View
                  key={transaction.id}
                  style={[
                    styles.transactionItem,
                    index === recentTransactions.length - 1 &&
                      styles.lastTransaction,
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
                            ? "arrow-up-outline"
                            : "arrow-down-outline"
                        }
                        size={19}
                        color={
                          isIncome ? "#15803D" : "#DC2626"
                        }
                      />
                    </View>

                    <View>
                      <Text style={styles.transactionTitle}>
                        {transaction.title}
                      </Text>

                      <Text style={styles.transactionCategory}>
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
                </View>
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
            style={styles.quickAction}
            onPress={() => router.push("/transactions")}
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
            style={styles.quickAction}
            onPress={() => router.push("/reports")}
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
    </SafeAreaView>
  );
}
