import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { transactionStyles as styles } from '../styles/transactionStyles';
import type { Transaction } from '../types/finance';

export function formatTanggal(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount)}`;
}

interface Props { transaction: Transaction; onPress?: () => void }

export default function TransactionItem({ transaction, onPress }: Props) {
  const income = transaction.type === 'income';
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`Detail transaksi ${transaction.title}`}
      style={({ pressed }) => [styles.transactionCard, pressed && { opacity: 0.75 }]}>
      <View style={styles.transactionTop}>
        <View style={income ? styles.incomeTransactionIcon : styles.expenseTransactionIcon}>
          <Ionicons
            name={income ? 'arrow-down' : 'arrow-up'}
            size={18}
            color={income ? '#15803D' : '#DC2626'}
          />
        </View>
        <View style={styles.transactionInfo}>
          <Text numberOfLines={1} style={styles.transactionTitle}>{transaction.title}</Text>
          <Text numberOfLines={1} style={styles.transactionCategory}>{transaction.category}</Text>
          <Text style={styles.transactionDate}>{formatTanggal(transaction.date)}</Text>
        </View>
        <View style={styles.amountBox}>
          <Text style={income ? styles.incomeAmount : styles.expenseAmount}>
            {income ? '+' : '−'}{formatRupiah(transaction.amount)}
          </Text>
          <Text style={[styles.typeLabel, income ? styles.incomeLabel : styles.expenseLabel]}>
            {income ? 'Pemasukan' : 'Pengeluaran'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
