import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CustomerSubscription,
  PaymentMethod,
  SubscriptionPlan,
  SubscriptionStatus,
  Vehicle,
  formatMinorUnits,
} from '@autowra/shared-types';
import { useAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export default function SubscriptionsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<CustomerSubscription[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [pickingPlan, setPickingPlan] = useState<SubscriptionPlan | null>(null);
  const [subscribing, setSubscribing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [plansRes, mySubsRes, vehiclesRes] = await Promise.allSettled([
        api.listPlans(),
        user ? api.listMySubscriptions() : Promise.resolve({ items: [] }),
        user ? api.listVehicles() : Promise.resolve({ items: [] }),
      ]);
      if (plansRes.status === 'fulfilled') {
        setPlans(plansRes.value.items || []);
      }
      if (mySubsRes.status === 'fulfilled') {
        setMySubscriptions(mySubsRes.value.items || []);
      }
      if (vehiclesRes.status === 'fulfilled') {
        setVehicles(vehiclesRes.value.items || []);
      }
    } catch (e) {
      console.warn('Error loading subscriptions', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadData();
  };

  const activeSub = mySubscriptions.find((sub) => sub.status === SubscriptionStatus.ACTIVE) ?? null;

  const handleOpenSubscribe = (plan: SubscriptionPlan) => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    const eligibleVehicles = vehicles.filter((v) => v.type === plan.vehicleType);
    if (eligibleVehicles.length === 0) {
      Alert.alert(
        `Add a ${plan.vehicleType.toLowerCase()}`,
        `Please add a ${plan.vehicleType.toLowerCase()} in Profile before purchasing ${plan.name}.`,
        [{ text: 'Go to Profile', onPress: () => router.push('/(tabs)/profile') }, { text: 'Cancel', style: 'cancel' }],
      );
      return;
    }
    setPickingPlan(plan);
  };

  const handleConfirmSubscribe = async (vehicle: Vehicle) => {
    if (!pickingPlan) return;
    setSubscribing(true);
    try {
      const idempotencyKey = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.subscribe({
        planId: pickingPlan.id,
        vehicleId: vehicle.id,
        paymentMethod: PaymentMethod.UPI,
        idempotencyKey,
      });
      const planName = pickingPlan.name;
      setPickingPlan(null);

      if (res.payment) {
        router.push({
          pathname: '/booking/payment',
          params: {
            subscriptionId: res.subscription.id,
            paymentId: res.payment.paymentId,
            amountMinor: String(res.payment.amountMinor),
            reference: planName,
          },
        });
      } else {
        Alert.alert('Subscription Active', `${planName} is now active on your garage!`);
        void loadData();
      }
    } catch (err) {
      Alert.alert('Subscription Failed', getErrorMessage(err, 'Could not initiate subscription purchase.'));
    } finally {
      setSubscribing(false);
    }
  };

  const matchingVehicles = pickingPlan ? vehicles.filter((v) => v.type === pickingPlan.vehicleType) : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {activeSub ? (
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
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, (activeSub.visitsUsed / Math.max(1, activeSub.visitsTotal)) * 100)}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {activeSub.visitsUsed} of {activeSub.visitsTotal} used
            </Text>
          </View>
          {activeSub.expiresAt ? (
            <Text style={styles.expiryText}>
              Valid until{' '}
              {new Date(activeSub.expiresAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <View style={styles.headerBox}>
        <Text style={styles.headerTitle}>Autowra Plus Passes</Text>
        <Text style={styles.headerSubtitle}>
          Scheduled wash plans for regular vehicle care. Save per wash and book in two taps.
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
                title={`Subscribe for ${formatMinorUnits(plan.priceMinor)}`}
                onPress={() => handleOpenSubscribe(plan)}
                style={{ marginTop: 12 }}
              />
            </Card>
          ))}
        </View>
      )}

      <Modal
        visible={Boolean(pickingPlan)}
        transparent
        animationType="slide"
        onRequestClose={() => setPickingPlan(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Vehicle for Pass</Text>
              <TouchableOpacity onPress={() => setPickingPlan(null)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.planDesc}>
              {pickingPlan?.name} covers scheduled washes for the chosen vehicle:
            </Text>
            <View style={{ gap: 10 }}>
              {matchingVehicles.map((v) => (
                <TouchableOpacity
                  key={v.id}
                  disabled={subscribing}
                  onPress={() => void handleConfirmSubscribe(v)}
                  style={styles.vehicleOption}
                >
                  <Ionicons name={v.type === 'BIKE' ? 'bicycle' : 'car'} size={22} color={Colors.primary} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.vehicleTitle}>
                      {v.make} {v.model}
                    </Text>
                    <Text style={styles.planValidity}>{v.registrationNumber || v.size}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={18} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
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
  expiryText: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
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
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  vehicleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#F8FAFC',
  },
  vehicleTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
});
