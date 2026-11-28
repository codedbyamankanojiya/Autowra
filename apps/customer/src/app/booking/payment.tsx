import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useBookingCart } from '../../lib/cart-store';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { formatMinorUnits } from '@autowra/shared-types';

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    bookingId: string;
    paymentId: string;
    amountMinor: string;
    reference: string;
  }>();

  const { reset } = useBookingCart();

  const [method, setMethod] = useState<'UPI' | 'CARD' | 'CASH'>('UPI');
  const [processing, setProcessing] = useState(false);

  const amountMinor = Number(params.amountMinor) || 0;
  const bookingId = params.bookingId || '';
  const paymentId = params.paymentId || '';
  const reference = params.reference || '';

  const handlePayNow = async () => {
    setProcessing(true);
    try {
      if (paymentId) {
        // Dev simulated payment adapter
        const res = await api.simulatePayment({
          paymentId,
          outcome: 'success',
        });
        if (res.verified) {
          reset();
          router.replace({
            pathname: '/booking/success',
            params: {
              bookingId,
              reference,
            },
          });
          return;
        }
      }

      // If mock payment not ready or direct completion
      reset();
      router.replace({
        pathname: '/booking/success',
        params: {
          bookingId,
          reference,
        },
      });
    } catch (e: any) {
      Alert.alert('Payment Error', e?.message || 'Transaction could not be completed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Development notice */}
        <View style={styles.devNotice}>
          <Ionicons name="information-circle" size={18} color="#0369A1" />
          <Text style={styles.devNoticeText}>
            Development Sandbox • Payments are safely simulated with mock gateway.
          </Text>
        </View>

        {/* Amount Card */}
        <Card style={styles.amountCard}>
          <Text style={styles.amountLabel}>Total Amount Due</Text>
          <Text style={styles.amountValue}>{formatMinorUnits(amountMinor)}</Text>
          <Text style={styles.referenceText}>Booking Reference: #{reference}</Text>
        </Card>

        {/* Payment Methods */}
        <View style={styles.methodsSection}>
          <Text style={styles.methodsTitle}>Select Payment Method</Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setMethod('UPI')}
            style={[styles.methodCard, method === 'UPI' && styles.methodCardActive]}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="flash" size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.methodName}>Instant UPI (GPay / PhonePe / Paytm)</Text>
              <Text style={styles.methodSubtitle}>Fast, secure doorstep payment confirmation</Text>
            </View>
            <Ionicons
              name={method === 'UPI' ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={method === 'UPI' ? Colors.primary : Colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setMethod('CARD')}
            style={[styles.methodCard, method === 'CARD' && styles.methodCardActive]}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="card" size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.methodName}>Credit / Debit Card</Text>
              <Text style={styles.methodSubtitle}>Visa, MasterCard, RuPay accepted</Text>
            </View>
            <Ionicons
              name={method === 'CARD' ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={method === 'CARD' ? Colors.primary : Colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setMethod('CASH')}
            style={[styles.methodCard, method === 'CASH' && styles.methodCardActive]}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="cash" size={20} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.methodName}>Cash / UPI After Service</Text>
              <Text style={styles.methodSubtitle}>Pay directly to specialist upon wash completion</Text>
            </View>
            <Ionicons
              name={method === 'CASH' ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={method === 'CASH' ? Colors.primary : Colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <Button
          title={`Pay ${formatMinorUnits(amountMinor)}`}
          size="lg"
          loading={processing}
          onPress={handlePayNow}
          style={{ marginTop: 'auto' }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { flex: 1, padding: 20 },
  devNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E0F2FE',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  devNoticeText: { fontSize: 12, color: '#0369A1', fontWeight: '500', flex: 1 },
  amountCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#0B1220',
    borderColor: '#1E293B',
    marginBottom: 24,
  },
  amountLabel: { fontSize: 12, color: '#94A3B8', textTransform: 'uppercase', fontWeight: '700' },
  amountValue: { fontSize: 32, fontWeight: '800', color: '#FFFFFF', marginVertical: 6 },
  referenceText: { fontSize: 13, color: '#38BDF8', fontFamily: 'monospace' },
  methodsSection: { gap: 12, marginBottom: 24 },
  methodsTitle: { fontSize: 15, fontWeight: '800', color: Colors.text, marginBottom: 4 },
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  methodCardActive: { borderColor: Colors.primary, backgroundColor: '#F8FAFF' },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodName: { fontSize: 14, fontWeight: '700', color: Colors.text },
  methodSubtitle: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
});
