import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  LedgerEntry,
  PartnerEarningsResponse,
  PartnerPayout,
  PayoutStatus,
} from '@autowra/shared-types';
import { ApiClientError } from '@autowra/api-client';
import { usePartnerAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

function formatINR(minor: number): string {
  const abs = Math.abs(minor);
  const formatted = (abs / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return minor < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

function payoutVariant(status: PayoutStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case PayoutStatus.PAID:
      return 'success';
    case PayoutStatus.PENDING:
    case PayoutStatus.PROCESSING:
      return 'warning';
    case PayoutStatus.FAILED:
      return 'danger';
    default:
      return 'neutral';
  }
}

export default function PartnerEarningsScreen() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = usePartnerAuth();

  const [tab, setTab] = useState<'ledger' | 'payouts'>('ledger');
  const [earnings, setEarnings] = useState<PartnerEarningsResponse | null>(null);
  const [payouts, setPayouts] = useState<PartnerPayout[]>([]);
  const [unregistered, setUnregistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFinance = useCallback(async () => {
    if (!user) return;
    setErrorMsg(null);
    setUnregistered(false);
    try {
      const [eRes, pRes] = await Promise.all([
        api.getPartnerEarnings({ page: 1, pageSize: 30 }),
        api.getPartnerPayouts({ page: 1, pageSize: 20 }),
      ]);
      setEarnings(eRes);
      setPayouts(pRes.payouts);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 404) {
        setUnregistered(true);
        setEarnings(null);
        setPayouts([]);
      } else {
        setErrorMsg(getErrorMessage(err, 'Unable to load earnings ledger.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadFinance();
    }, [loadFinance]),
  );

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (loading && !earnings && !unregistered) {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </SafeAreaView>
    );
  }

  if (unregistered || !profile) {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <Ionicons name="wallet-outline" size={40} color={Colors.textMuted} />
        <Text style={styles.emptyTitle}>Complete Partner Onboarding First</Text>
        <Text style={styles.emptySub}>
          Your job earnings ledger and payout settlement history will unlock once you register.
        </Text>
        <Button
          title="Open Onboarding & KYC"
          onPress={() => router.push('/onboarding/kyc')}
          style={{ marginTop: 14 }}
        />
      </SafeAreaView>
    );
  }

  const summary = earnings?.summary;
  const entries: LedgerEntry[] = earnings?.entries ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadFinance();
            }}
            tintColor={Colors.accent}
          />
        }
      >
        {errorMsg ? (
          <View style={styles.alertDanger}>
            <Ionicons name="alert-circle" size={18} color="#FCA5A5" />
            <Text style={styles.alertDangerText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Balance Overview Card */}
        <Card style={styles.heroCard}>
          <Text style={styles.heroLabel}>Pending Settlement</Text>
          <Text style={styles.heroAmount}>
            {formatINR(summary?.pendingSettlementMinor ?? 0)}
          </Text>
          <View style={styles.heroMetaRow}>
            <Text style={styles.heroMeta}>
              Paid to date: {formatINR(summary?.paidSettlementMinor ?? 0)}
            </Text>
            <Text style={styles.heroMeta}>
              Commission: {summary?.commissionPercent ?? 0}%
            </Text>
          </View>
          <Text style={styles.bankNote}>
            Settlement account:{' '}
            {profile.upiId || profile.maskedBankAccount || 'Add payout details in KYC'}
          </Text>
        </Card>

        {/* Period Breakdown */}
        <View style={styles.grid}>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statVal}>{formatINR(summary?.todayMinor ?? 0)}</Text>
            <Text style={styles.statSub}>{summary?.jobsCompletedToday ?? 0} completed</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>This Week</Text>
            <Text style={styles.statVal}>{formatINR(summary?.weekMinor ?? 0)}</Text>
            <Text style={styles.statSub}>{summary?.jobsCompletedWeek ?? 0} completed</Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>This Month</Text>
            <Text style={styles.statVal}>{formatINR(summary?.monthMinor ?? 0)}</Text>
            <Text style={styles.statSub}>
              Incentive: {formatINR(summary?.incentiveMinor ?? 0)}
            </Text>
          </Card>
          <Card style={styles.statCard}>
            <Text style={styles.statLabel}>Lifetime Net</Text>
            <Text style={styles.statVal}>{formatINR(summary?.lifetimeMinor ?? 0)}</Text>
            <Text style={styles.statSub}>{profile.completedJobs} total jobs</Text>
          </Card>
        </View>

        {/* Toggle Switch */}
        <View style={styles.segmentRow}>
          <TouchableOpacity
            onPress={() => setTab('ledger')}
            style={[styles.segmentBtn, tab === 'ledger' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'ledger' && styles.segmentTextActive]}>
              Ledger ({entries.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('payouts')}
            style={[styles.segmentBtn, tab === 'payouts' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'payouts' && styles.segmentTextActive]}>
              Payouts ({payouts.length})
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'ledger' ? (
          entries.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No ledger transactions yet</Text>
              <Text style={styles.emptySub}>
                Completed wash jobs automatically post net earnings here.
              </Text>
            </Card>
          ) : (
            entries.map((entry) => {
              const isCredit = entry.amountMinor >= 0;
              return (
                <Card key={entry.id} style={styles.rowCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.entryTitle}>{entry.description}</Text>
                      <Text style={styles.entryMeta}>
                        {entry.type.replace(/_/g, ' ')}
                        {entry.bookingReference ? ` · ${entry.bookingReference}` : ''} ·{' '}
                        {new Date(entry.createdAt).toLocaleString('en-IN')}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.entryAmt,
                          { color: isCredit ? Colors.success : Colors.danger },
                        ]}
                      >
                        {isCredit ? '+' : ''}
                        {formatINR(entry.amountMinor)}
                      </Text>
                      {entry.balanceAfterMinor != null ? (
                        <Text style={styles.entryMeta}>
                          Bal: {formatINR(entry.balanceAfterMinor)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Card>
              );
            })
          )
        ) : payouts.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No payouts settled yet</Text>
            <Text style={styles.emptySub}>
              Operations settles approved partner balances on scheduled payout cycles.
            </Text>
          </Card>
        ) : (
          payouts.map((p) => (
            <Card key={p.id} style={styles.rowCard}>
              <View style={styles.rowBetween}>
                <Badge label={p.status} variant={payoutVariant(p.status)} />
                <Text style={styles.entryAmt}>{formatINR(p.amountMinor)}</Text>
              </View>
              <Text style={styles.entryTitle}>
                Period: {new Date(p.periodStart).toLocaleDateString('en-IN')} –{' '}
                {new Date(p.periodEnd).toLocaleDateString('en-IN')}
              </Text>
              <Text style={styles.entryMeta}>
                {p.entryCount} jobs
                {p.reference ? ` · Ref: ${p.reference}` : ''}
                {p.paidAt ? ` · Paid ${new Date(p.paidAt).toLocaleDateString('en-IN')}` : ''}
              </Text>
              {p.note ? <Text style={styles.entryMeta}>{p.note}</Text> : null}
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 24,
  },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },
  alertDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 12,
    padding: 12,
  },
  alertDangerText: { flex: 1, color: '#FECACA', fontSize: 12, fontWeight: '600' },
  heroCard: { backgroundColor: '#102442', borderColor: Colors.primary, gap: 6 },
  heroLabel: { fontSize: 12, fontWeight: '700', color: Colors.accent, textTransform: 'uppercase' },
  heroAmount: { fontSize: 30, fontWeight: '800', color: '#FFFFFF' },
  heroMetaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  heroMeta: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  bankNote: { fontSize: 11, color: Colors.textMuted, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48.4%', padding: 14, gap: 2 },
  statLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '700', textTransform: 'uppercase' },
  statVal: { fontSize: 18, fontWeight: '800', color: Colors.text },
  statSub: { fontSize: 11, color: Colors.textMuted },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: Colors.primary },
  segmentText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  segmentTextActive: { color: '#FFFFFF' },
  rowCard: { gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryTitle: { fontSize: 13, fontWeight: '700', color: Colors.text },
  entryMeta: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  entryAmt: { fontSize: 15, fontWeight: '800', color: Colors.success },
  emptyCard: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  emptySub: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', lineHeight: 18 },
});
