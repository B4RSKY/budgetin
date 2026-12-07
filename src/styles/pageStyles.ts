import { StyleSheet } from "react-native";
import { colors, radius, spacing } from "../constants/theme";

export const transactionStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },

  primaryButtonText: { color: colors.surface, fontWeight: "700", fontSize: 14 },
});
