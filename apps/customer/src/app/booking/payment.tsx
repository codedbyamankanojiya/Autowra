import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { formatMinorUnits } from '@autowra/shared-types';
import { api, getErrorMessage } from '../../lib/api';
import { useBookingCart } from '../../lib/cart-store';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    bookingId?: string;
    subscriptionId?: string;
    paymentId: string;
    amountMinor: string;
    reference: string;
  }>();

  const { reset } = useBookingCart();

  const [method, setMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [processing, setProcessing] = useState(false);

  const amountMinor = Number(params.amountMinor) || 0;
  const bookingId = params.bookingId || '';
  const subscriptionId = params.subscriptionId || '';
  const initialPaymentId = params.paymentId || '';
  const reference = params.reference || '';

  const [activePaymentId, setActivePaymentId] = useState(initialPaymentId);

  const handlePayNow = async (outcome: 'success' | 'failure' = 'success') => {
    setProcessing(true);
    try {
      let paymentId = activePaymentId;
      if (!paymentId && bookingId) {
        const order = await api.createPaymentOrder(bookingId);
        paymentId = order.paymentId;
        setActivePaymentId(paymentId);
      }

      if (!paymentId) {
        Alert.alert('Payment Session Unavailable', 'Please go back and re-open payment from Booking Details.');
        return;
      }

      const res = await api.simulatePayment({ paymentId, outcome });
      if (!res.verified) {
        Alert.alert('Payment Declined', res.message || 'The payment was declined. Please retry.');
        return;
      }

      if (subscriptionId) {
        Alert.alert('Subscription Activated', `${reference} is now active on your account.`, [
          { text: 'View My Pass', onPress: () => router.replace('/(tabs)/subscriptions') },
        ]);
        return;
      }

      reset();
      router.replace({
        pathname: '/booking/success',
        params: { bookingId, reference },
      });
    } catch (e) {
      Alert.alert('Payment Error', getErrorMessage(e, 'Transaction could not be completed.'));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.devNotice}>
          <Ionicons name="information-circle" size={18} color="#0369A1" />
          <Text style={styles.devNoticeText}>
            Development Sandbox • Simulated payment verification via backend webhook/adapter.
          </Text>
        </View>

        <Card style={styles.amountCard}>
          <Text style={styles.amountLabel}>Total Amount Due</Text>
          <Text style={styles.amountValue}>{formatMinorUnits(amountMinor)}</Text>
          <Text style={styles.referenceText}>
            {subscriptionId ? `Pass: ${reference}` : `Booking Reference: #${reference}`}
          </Text>
        </Card>

        <View style={styles.methodsSection}>
          <Text style={styles.methodsTitle}>Select Payment Method</Text>

          {[
            { id: 'UPI' as const, label: 'UPI (GPay, PhonePe, Paytm)', icon: 'qr-code-outline' as const },
            { id: 'CARD' as const, label: 'Credit / Debit Card', icon: 'card-outline' as const },
            { id: 'NETBANKING' as const, label: 'Net Banking', icon: 'business-outline' as const },
          ].map((item) => {
            const selected = method === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => setMethod(item.id)}
                style={[styles.methodRow, selected && styles.methodRowSelected]}
              >
                <View style={styles.methodLeft}>
                  <Ionicons name={item.icon} size={22} color={selected ? Colors.primary : Colors.textSecondary} />
                  <Text style={styles.methodText}>{item.label}</Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={selected ? Colors.primary : Colors.textMuted}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ marginTop: 'auto', gap: 10 }}>
          <Button
            title={`Pay ${formatMinorUnits(amountMinor)}`}
            size="lg"
            loading={processing}
            onPress={() => void handlePayNow('success')}
          />
          <Button
            title="Simulate Payment Failure (Test Retry)"
            variant="outline"
            size="sm"
            disabled={processing}
            onPress={() => void handlePayNow('failure')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { flex: 1, padding: 16, gap: 16 },
  devNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    padding: 12,
    borderRadius: 10,
  },
  devNoticeText: { fontSize: 12, color: '#0369A1', fontWeight: '600', flex: 1 },
  amountCard: { padding: 20, alignItems: 'center' },
  amountLabel: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  amountValue: { fontSize: 32, fontWeight: '800', color: Colors.text, marginVertical: 4 },
  referenceText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  methodsSection: { gap: 10 },
  methodsTitle: { fontSize: 14, fontWeight: '800', color: Colors.text },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    borderRadius: 12,
  },
  methodRowSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  methodLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  methodText: { fontSize: 14, fontWeight: '600', color: Colors.text },
});
