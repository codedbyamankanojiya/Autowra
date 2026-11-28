import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { useAuth } from '../../lib/auth-context';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Ionicons } from '@expo/vector-icons';
import { SubscriptionPlan, CustomerSubscription, SubscriptionStatus, formatMinorUnits } from '@autowra/shared-types';

export default function SubscriptionsScreen() {
  const { user } = useAuth();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [activeSub, setActiveSub] = useState<CustomerSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [plansRes, mySubsRes] = await Promise.allSettled([
        api.listPlans(),
        user ? api.listMySubscriptions() : Promise.resolve({ items: [] }),
      ]);
      if (plansRes.status === 'fulfilled') {
        const p = plansRes.value;
        setPlans('items' in p ? p.items : []);
      }
      if (mySubsRes.status === 'fulfilled') {
        const s = mySubsRes.value;
        const items: CustomerSubscription[] = 'items' in s ? s.items : [];
        const active = items.find((sub) => sub.status === SubscriptionStatus.ACTIVE);
        setActiveSub(active || null);
      }
    } catch (e) {
      console.warn('Error loading subscriptions', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadData(); }, [user]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {activeSub && (
        <Card style={styles.activeCard}>
          <View style={styles.activeHeader}>
            <View>
              <Text style={styles.activeBadge}>ACTIVE MEMBERSHIP</Text>
              <Text style={styles.activePlanName}>{activeSub.planName}</Text>
            </View>
            <View style={styles.visitsBox}>
              <Text style={styles.visitsCount}>{activeSub.visitsRemaining}</Text>
              <Text style={styles.visitsLabel}>Washes Left</Text>
            </View>
          </View>
          <View style={styles.activeProgressRow}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${Math.min(100, (activeSub.visitsUsed / activeSub.visitsTotal) * 100)}%` }]} />
            </View>
            <Text style={styles.progressText}>{activeSub.visitsUsed} of {activeSub.visitsTotal} used</Text>
          </View>
          <Text style={styles.expiryText}>
            Valid until {new Date(activeSub.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
        </Card>
      )}

      <View style={styles.headerBox}>
        <Text style={styles.headerTitle}>Autowra Plus Passes</Text>
        <Text style={styles.headerSubtitle}>
          Regular doorstep washes keep your paint protected, glossy, and dust-free. Subscribe once, book seamlessly whenever your car needs a shine.
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 32 }} />
      ) : (
        <View style={{ gap: 16 }}>
          {plans.map((plan) => (
            <Card key={plan.id} style={styles.planCard}>
              <View style={styles.planHeader}>
                <View>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planVehicle}>{plan.vehicleType} Care</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.planPrice}>{formatMinorUnits(plan.priceMinor)}</Text>
                  <Text style={styles.planValidity}>per {plan.validityDays} days</Text>
                </View>
              </View>
              <Text style={styles.planDesc}>{plan.description}</Text>
              <View style={styles.benefitsList}>
                <View style={styles.benefitItem}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                  <Text style={styles.benefitText}>
                    <Text style={{ fontWeight: '700' }}>{plan.visitAllowance} Doorstep Washes</Text> included
                  </Text>
                </View>
                {plan.benefits.map((benefit, idx) => (
                  <View key={idx} style={styles.benefitItem}>
                    <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                    <Text style={styles.benefitText}>{benefit}</Text>
                  </View>
                ))}
              </View>
              <Button
                title={activeSub?.planId === plan.id ? 'Current Active Pass' : `Subscribe for ${formatMinorUnits(plan.priceMinor)}`}
                disabled={activeSub?.planId === plan.id}
                onPress={() => Alert.alert('Subscribe', `Purchase ${plan.name} pass for ${formatMinorUnits(plan.priceMinor)}? Payment flow will open.`)}
                style={{ marginTop: 12 }}
              />
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 40 },
  activeCard: { backgroundColor: '#0B1220', borderColor: '#1E293B', padding: 18, marginBottom: 20 },
  activeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  activeBadge: { fontSize: 10, fontWeight: '800', color: '#38BDF8', letterSpacing: 0.5, marginBottom: 4 },
  activePlanName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  visitsBox: { backgroundColor: '#1E293B', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, alignItems: 'center' },
  visitsCount: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  visitsLabel: { fontSize: 10, color: '#94A3B8', fontWeight: '600' },
  activeProgressRow: { marginBottom: 8 },
  progressBar: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', backgroundColor: Colors.primary },
  progressText: { fontSize: 12, color: '#94A3B8' },
  expiryText: { fontSize: 12, color: '#64748B', marginTop: 4 },
  headerBox: { marginBottom: 18 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 6 },
  headerSubtitle: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  planCard: { padding: 18 },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  planName: { fontSize: 17, fontWeight: '800', color: Colors.text },
  planVehicle: { fontSize: 12, fontWeight: '600', color: Colors.primary, marginTop: 2 },
  planPrice: { fontSize: 20, fontWeight: '800', color: Colors.text },
  planValidity: { fontSize: 11, color: Colors.textSecondary },
  planDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 14 },
  benefitsList: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#F1F5F9' },
  benefitItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  benefitText: { fontSize: 13, color: Colors.text },
});
