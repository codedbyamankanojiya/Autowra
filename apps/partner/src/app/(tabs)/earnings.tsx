import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatMinorUnits, LedgerEntry, PartnerPayout, PayoutStatus } from '@autowra/shared-types';

export default function PartnerEarningsScreen() {
  const [tab, setTab] = useState<'LEDGER' | 'PAYOUTS'>('LEDGER');
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [payouts, setPayouts] = useState<PartnerPayout[]>([]);
  const [summary, setSummary] = useState<{
    grossEarnedMinor: number;
    commissionDeductedMinor: number;
    netBalanceMinor: number;
  }>({
    grossEarnedMinor: 0,
    commissionDeductedMinor: 0,
    netBalanceMinor: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadEarnings = async () => {
    try {
      const [earningsRes, payoutsRes] = await Promise.allSettled([
        api.getPartnerEarnings(),
        api.getPartnerPayouts(),
      ]);

      if (earningsRes.status === 'fulfilled') {
        const data = earningsRes.value;
        setEntries(data.entries || []);
        if (data.summary) {
          setSummary({
            grossEarnedMinor: data.summary.lifetimeMinor || 0,
            commissionDeductedMinor: Math.round(((data.summary.lifetimeMinor || 0) * (data.summary.commissionPercent || 20)) / 100),
            netBalanceMinor: data.summary.pendingSettlementMinor || 0,
          });
        }
      }

      if (payoutsRes.status === 'fulfilled') {
        setPayouts(payoutsRes.value.payouts || []);
      }
    } catch (e) {
      console.warn('Failed loading earnings', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadEarnings();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadEarnings();
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* KPI Balance Hero Card */}
        <Card style={styles.heroCard}>
          <Text style={styles.heroLabel}>Available Settlement Balance</Text>
          <Text style={styles.heroAmount}>{formatMinorUnits(summary.netBalanceMinor)}</Text>
          <Text style={styles.heroNote}>Transferred automatically every Tuesday via bank UPI</Text>

          <View style={styles.heroStatsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Lifetime Gross</Text>
              <Text style={styles.statValue}>{formatMinorUnits(summary.grossEarnedMinor)}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Platform Cut (20%)</Text>
              <Text style={styles.statValue}>{formatMinorUnits(summary.commissionDeductedMinor)}</Text>
            </View>
          </View>
        </Card>

        {/* Tab Switcher */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            onPress={() => setTab('LEDGER')}
            style={[styles.tabButton, tab === 'LEDGER' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, tab === 'LEDGER' && styles.tabTextActive]}>
              Audit Ledger ({entries.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('PAYOUTS')}
            style={[styles.tabButton, tab === 'PAYOUTS' && styles.tabButtonActive]}
          >
            <Text style={[styles.tabText, tab === 'PAYOUTS' && styles.tabTextActive]}>
              Bank Payouts ({payouts.length})
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Colors.accent} style={{ marginTop: 32 }} />
        ) : tab === 'LEDGER' ? (
          entries.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="receipt-outline" size={36} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No earnings entries recorded yet.</Text>
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {entries.map((entry) => (
                <Card key={entry.id} style={styles.entryCard}>
                  <View style={styles.entryRow}>
                    <View style={styles.entryIconBox}>
                      <Ionicons
                        name={entry.amountMinor >= 0 ? 'arrow-down' : 'arrow-up'}
                        size={18}
                        color={entry.amountMinor >= 0 ? Colors.onlineGreen : Colors.danger}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.entryTitle}>{entry.description || entry.type}</Text>
                      <Text style={styles.entryDate}>
                        {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.entryAmount,
                        {
                          color:
                            entry.amountMinor >= 0 ? Colors.onlineGreen : Colors.danger,
                        },
                      ]}
                    >
                      {entry.amountMinor >= 0 ? '+' : ''}
                      {formatMinorUnits(entry.amountMinor)}
                    </Text>
                  </View>
                </Card>
              ))}
            </View>
          )
        ) : payouts.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="wallet-outline" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No bank settlements processed yet.</Text>
          </Card>
        ) : (
          <View style={{ gap: 10 }}>
            {payouts.map((p) => (
              <Card key={p.id} style={styles.payoutCard}>
                <View style={styles.payoutTop}>
                  <View>
                    <Text style={styles.payoutRef}>Ref: {p.reference || 'Pending Bank Batch'}</Text>
                    <Text style={styles.payoutDate}>
                      {new Date(p.periodStart).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                  <Badge
                    label={p.status}
                    variant={p.status === PayoutStatus.PAID ? 'success' : 'warning'}
                  />
                </View>
                <View style={styles.payoutBottom}>
                  <Text style={styles.payoutBank}>Direct Bank UPI Transfer</Text>
                  <Text style={styles.payoutTotal}>{formatMinorUnits(p.amountMinor)}</Text>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 16 },
  heroCard: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    padding: 20,
    alignItems: 'center',
  },
  heroLabel: { fontSize: 11, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase' },
  heroAmount: { fontSize: 32, fontWeight: '800', color: Colors.onlineGreen, marginVertical: 6 },
  heroNote: { fontSize: 11, color: Colors.textSecondary },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 32, backgroundColor: '#334155' },
  statLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: '600' },
  statValue: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#1E293B',
  },
  tabText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.accent, fontWeight: '700' },
  emptyCard: { alignItems: 'center', padding: 32, gap: 8 },
  emptyText: { fontSize: 13, color: Colors.textSecondary },
  entryCard: { padding: 14 },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  entryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0B1220',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  entryDate: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  entryAmount: { fontSize: 15, fontWeight: '800' },
  payoutCard: { padding: 14, gap: 10 },
  payoutTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  payoutRef: { fontSize: 13, fontWeight: '700', color: Colors.text, fontFamily: 'monospace' },
  payoutDate: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  payoutBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTopWidth: 1, borderTopColor: '#23324D' },
  payoutBank: { fontSize: 12, color: Colors.textSecondary },
  payoutTotal: { fontSize: 16, fontWeight: '800', color: Colors.onlineGreen },
});
