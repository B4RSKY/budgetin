import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  //Container
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  scrollContent: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 110,
  },

  //Header
  header: {
    height: 56,
    marginTop: 8,
    marginBottom: 16,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },

  profileButton: {
    width: 42,
    height: 42,
    borderRadius: 21,

    backgroundColor: "#DCFCE7",
    borderWidth: 1,
    borderColor: "#BBF7D0",

    alignItems: "center",
    justifyContent: "center",
  },

  //Greateing
  greeting: {
    marginTop: 2,
    marginBottom: 20,
  },

  greetingSmall: {
    fontSize: 14,
    color: "#475569",
    marginBottom: 6,
  },

  greetingTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 30,
  },

  //Balance
  balanceCard: {
    backgroundColor: "#15803D",
    borderRadius: 20,
    padding: 22,
    marginBottom: 18,
  },

  balanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  balanceLabel: {
    color: "#DCFCE7",
    fontSize: 14,
  },

  balanceAmount: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 12,
  },

  balanceDescription: {
    color: "#DCFCE7",
    fontSize: 12,
    marginTop: 6,
  },

  //Summary
  summaryRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },

  rateCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  rateLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  rateIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },

  rateLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 2,
  },

  rateValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  rateLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  rateSubtext: {
    fontSize: 13,
    color: "#64748B",
  },

  rateErrorText: {
    fontSize: 12,
    color: "#DC2626",
  },

  rateRefreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,

    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  summaryIconIncome: {
    width: 38,
    height: 38,
    borderRadius: 19,

    backgroundColor: "#DCFCE7",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 10,
  },

  summaryIconExpense: {
    width: 38,
    height: 38,
    borderRadius: 19,

    backgroundColor: "#FEE2E2",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 10,
  },

  summaryLabel: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 5,
  },

  incomeAmount: {
    color: "#15803D",
    fontSize: 16,
    fontWeight: "700",
  },

  expenseAmount: {
    color: "#DC2626",
    fontSize: 16,
    fontWeight: "700",
  },

  //Section
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 12,
  },

  seeAll: {
    color: "#15803D",
    fontSize: 13,
    fontWeight: "600",
  },

  //Transaction
  transactionContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,

    paddingHorizontal: 16,
    marginBottom: 28,

    borderWidth: 1,
    borderColor: "#E2E8F0",

    overflow: "hidden",
  },

  transactionItem: {
    minHeight: 72,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },

  lastTransaction: {
    borderBottomWidth: 0,
  },

  transactionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,

    alignItems: "center",
    justifyContent: "center",

    marginRight: 12,
  },

  incomeIcon: {
    backgroundColor: "#DCFCE7",
  },

  expenseIcon: {
    backgroundColor: "#FEE2E2",
  },

  transactionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },

  transactionCategory: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 3,
  },

  transactionAmount: {
    fontSize: 13,
    fontWeight: "700",
  },

  incomeText: {
    color: "#15803D",
  },

  expenseText: {
    color: "#DC2626",
  },

  //Quick Action
  quickActionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },

  quickAction: {
    flex: 1,

    backgroundColor: "#FFFFFF",
    borderRadius: 16,

    padding: 18,

    alignItems: "center",

    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  quickIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,

    backgroundColor: "#DCFCE7",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 8,
  },

  quickText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0F172A",
    textAlign: "center",
  },

  //Profile Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  profileModalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
  },

  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },

  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },

  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  profileIdentity: {
    alignItems: "center",
    marginBottom: 18,
  },

  profileAvatarLarge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#DCFCE7",
    borderWidth: 2,
    borderColor: "#BBF7D0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  profileAvatarInitial: {
    fontSize: 26,
    fontWeight: "800",
    color: "#15803D",
  },

  profileName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },

  profileEmail: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 10,
  },

  profileStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },

  profileStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#15803D",
  },

  profileStatusText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#15803D",
  },

  profileStatsBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 18,
  },

  profileStatItem: {
    flex: 1,
    alignItems: "center",
  },

  profileStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#E2E8F0",
  },

  profileStatLabel: {
    fontSize: 11,
    color: "#64748B",
    marginBottom: 3,
  },

  profileStatValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },

  modalActionRow: {
    flexDirection: "row",
    gap: 10,
  },

  modalSecondaryButton: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalSecondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },

  modalLogoutButton: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  modalLogoutText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#DC2626",
  },
});
