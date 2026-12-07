import { useState, useEffect, useCallback } from "react";
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  TextInput,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { demoTransactions } from "../data/demoData";
import { formatRupiah } from "../utils/currency";
import { styles } from "../styles/reportsStyles";
import { fetchExchangeRate } from "../services/currencyService";
import { supabase } from "../lib/supabase";
import {
  fetchUserStatTargets,
  createUserStatTarget,
  toggleStatTargetStatus,
  deleteStatTargetById,
} from "../services/statTargetService";
import { StatTarget } from "../types/statTarget";

export default function ReportsScreen() {
  const router = useRouter();

  const [selectedPeriod, setSelectedPeriod] = useState<"all" | "month" | "week">("all");
  const [incomeTotal, setIncomeTotal] = useState<number>(0);
  const [expenseTotal, setExpenseTotal] = useState<number>(0);
  const [filteredList, setFilteredList] = useState(demoTransactions);
  const [usdRate, setUsdRate] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // State CRUD Supabase (Demo Modul 4 - Tabel missions)
  const [userId, setUserId] = useState<string | null>(null);
  const [missions, setMissions] = useState<StatTarget[]>([]);
  const [isMissionLoading, setIsMissionLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [missionTitle, setMissionTitle] = useState<string>("");
  const [rewardPoints, setRewardPoints] = useState<string>("50");

  useEffect(() => {
    setIsLoading(true);
    fetchExchangeRate("IDR")
      .then((data) => {
        setTimeout(() => {
          setUsdRate(data.rates.USD ?? null);
          setIsLoading(false);
        }, 2000);
      })
      .catch((error) => {
        console.log(error);
        setTimeout(() => {
          setIsLoading(false);
        }, 2000);
      });
  }, []);

  const loadMissions = useCallback(async () => {
    setIsMissionLoading(true);
    try {
      const { data } = await supabase.auth.getUser();
      const uid = data?.user?.id ?? null;
      setUserId(uid);

      const result = await fetchUserStatTargets(uid);
      setMissions(result);
    } catch (error) {
      console.log("Error loading missions:", error);
    } finally {
      setIsMissionLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMissions();
  }, [loadMissions]);

  useEffect(() => {
    const filtered = demoTransactions.filter((item) => {
      if (selectedPeriod === "week") return item.date >= "2026-10-03";
      if (selectedPeriod === "month") return item.date >= "2026-10-01";
      return true;
    });

    let income = 0;
    let expense = 0;

    filtered.forEach((item) => {
      if (item.type === "income") income += item.amount;
      if (item.type === "expense") expense += item.amount;
    });

    setIncomeTotal(income);
    setExpenseTotal(expense);
    setFilteredList(filtered);
  }, [selectedPeriod]);

  const netBalance = incomeTotal - expenseTotal;
  const netBalanceUSD = usdRate ? (netBalance * usdRate).toFixed(2) : null;

  const expenseCategories: Record<string, number> = {};
  for (let i = 0; i < filteredList.length; i++) {
    const item = filteredList[i];
    if (item.type === "expense") {
      expenseCategories[item.category] =
        (expenseCategories[item.category] || 0) + item.amount;
    }
  }

  const categoryEntries = Object.entries(expenseCategories).sort(
    ([, a], [, b]) => b - a
  );

  const earnedPoints = missions
    .filter((m) => m.status === "completed")
    .reduce((sum, m) => sum + Number(m.reward_points || 0), 0);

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
        userId
      );
      setMissions((prev) => [created, ...prev]);
      setMissionTitle("");
      setRewardPoints("50");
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
        userId
      );
      setMissions((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: nextStatus } : m))
      );
    } catch (error: any) {
      Alert.alert("Gagal Update Status", error?.message ?? "Terjadi kesalahan.");
    }
  };

  const handleDeleteMission = async (id: string) => {
    try {
      await deleteStatTargetById(id, userId);
      setMissions((prev) => prev.filter((m) => m.id !== id));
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

  const handleOpenTransactions = () => {
    router.push("/transactions");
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
    >
      <View style={styles.headerArea}>
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerTitleGroup}>
          <Ionicons name="stats-chart" size={22} color="#15803D" />
          <Text style={styles.headerTitle}>Statistik Keuangan</Text>
        </View>

        <View style={{ width: 32 }} />
      </View>

      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, selectedPeriod === "all" && styles.activeFilterTab]}
          onPress={() => setSelectedPeriod("all")}
        >
          <Text style={[styles.filterText, selectedPeriod === "all" && styles.activeFilterText]}>
            Semua
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedPeriod === "month" && styles.activeFilterTab]}
          onPress={() => setSelectedPeriod("month")}
        >
          <Text style={[styles.filterText, selectedPeriod === "month" && styles.activeFilterText]}>
            Bulan Ini
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedPeriod === "week" && styles.activeFilterTab]}
          onPress={() => setSelectedPeriod("week")}
        >
          <Text style={[styles.filterText, selectedPeriod === "week" && styles.activeFilterText]}>
            Minggu Ini
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bannerCard}>
        <Text style={styles.bannerLabel}>Total Saldo Saat Ini</Text>
        <Text style={styles.bannerAmount}>{formatRupiah(netBalance)}</Text>

        {isLoading ? (
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
            <ActivityIndicator size="small" color="#DCFCE7" />
            <Text style={[styles.bannerConvertedAmount, { marginBottom: 0, marginLeft: 8 }]}>
              Loading kurs USD...
            </Text>
          </View>
        ) : (
          usdRate && (
            <Text style={styles.bannerConvertedAmount}>≈ $ {netBalanceUSD} USD</Text>
          )
        )}

        <Text style={styles.bannerDescription}>
          {netBalance >= 0 ? "Kondisi Keuangan Stabil" : "Pengeluaran Melebihi Pemasukan"}
        </Text>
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

      <Text style={styles.sectionTitle}>Pengeluaran per Kategori</Text>
      <View style={styles.categoryList}>
        {categoryEntries.map(([category, amount], index) =>
          renderCategoryCard(category, amount, index)
        )}
      </View>

      {/* Bagian CRUD Target & Misi Keuangan (Supabase Modul 4) */}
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

      <Pressable style={styles.actionButton} onPress={handleOpenTransactions}>
        <Text style={styles.actionButtonText}>Lihat Detail Transaksi ➔</Text>
      </Pressable>
    </ScrollView>
  );
}