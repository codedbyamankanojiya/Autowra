import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useBookingCart } from '../../lib/cart-store';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PriceBreakdown, formatMinorUnits, PaymentMethod } from '@autowra/shared-types';

export default function ReviewBookingScreen() {
  const router = useRouter();
  const {
    service,
    vehicle,
    addons,
    address,
    slot,
    bookingDate,
    couponCode,
    setCouponCode,
    reset,
  } = useBookingCart();

  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [inputCoupon, setInputCoupon] = useState(couponCode || '');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchQuote() {
      if (!service || !vehicle || !address || !slot) {
        return;
      }
      setLoadingQuote(true);
      try {
        const res = await api.quotePrice({
          serviceId: service.id,
          vehicleId: vehicle.id,
          addonIds: addons.map((a) => a.id),
          couponCode: couponCode || undefined,
        });
        setBreakdown(res.breakdown);
      } catch (err: any) {
        console.warn('Failed calculating price quote', err);
        // Fallback breakdown
        const base = service.basePriceMinor || 49900;
        const addTotal = addons.reduce((sum, a) => sum + a.priceMinor, 0);
        const subtotal = base + addTotal;
        const tax = Math.round(subtotal * 0.18);
        setBreakdown({
          currency: 'INR',
          baseAmountMinor: base,
          sizeAdjustmentMinor: 0,
          addonsAmountMinor: addTotal,
          subtotalMinor: subtotal,
          discountMinor: 0,
          couponCode: null,
          taxableAmountMinor: subtotal,
          taxPercent: 18,
          taxAmountMinor: tax,
          platformFeeMinor: 4900,
          visitFeeMinor: 2900,
          totalMinor: subtotal + tax + 4900 + 2900,
          lines: [],
        });
      } finally {
        setLoadingQuote(false);
      }
    }

    fetchQuote();
  }, [service, vehicle, addons, couponCode]);

  const handleApplyCoupon = async () => {
    if (!inputCoupon.trim() || !service || !vehicle) return;
    setValidatingCoupon(true);
    setCouponError(null);
    setCouponSuccess(null);

    try {
      const res = await api.validateCoupon({
        code: inputCoupon.trim().toUpperCase(),
        serviceId: service.id,
        vehicleId: vehicle.id,
        addonIds: addons.map((a) => a.id),
      });

      if (res.valid) {
        setCouponCode(inputCoupon.trim().toUpperCase());
        setCouponSuccess(`Coupon applied! ${formatMinorUnits(res.discountMinor)} discount.`);
      } else {
        setCouponError(res.message || 'Invalid or expired coupon code.');
      }
    } catch (e: any) {
      setCouponError(e?.message || 'Failed validating coupon.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleConfirmAndPay = async () => {
    if (!service || !vehicle || !address || !slot) {
      Alert.alert('Incomplete Details', 'Please complete all steps before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `booking-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const res = await api.createBooking({
        serviceId: service.id,
        vehicleId: vehicle.id,
        addressId: address.id,
        scheduledStart: slot.startTime,
        addonIds: addons.map((a) => a.id),
        couponCode: couponCode || undefined,
        paymentMethod: PaymentMethod.UPI,
        idempotencyKey,
      });

      if (res.booking) {
        router.push({
          pathname: '/booking/payment',
          params: {
            bookingId: res.booking.id,
            paymentId: res.payment?.paymentId || '',
            amountMinor: String(res.booking.totalMinor),
            reference: res.booking.reference,
          },
        });
      }
    } catch (err: any) {
      Alert.alert('Booking Error', err?.message || 'Failed to initialize booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!service || !vehicle || !address || !slot) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorText}>Booking details incomplete.</Text>
        <Button
          title="Start Over"
          onPress={() => router.replace('/booking/service-select')}
          style={{ marginTop: 16 }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Service & Vehicle Card */}
        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Service Details</Text>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.boldText}>{service.name}</Text>
              <Text style={styles.subText}>
                {vehicle.make} {vehicle.model} • {vehicle.registrationNumber || 'Reg pending'}
              </Text>
            </View>
            <Text style={styles.primaryPriceText}>
              {formatMinorUnits(service.basePriceMinor)}
            </Text>
          </View>

          {addons.length > 0 && (
            <View style={styles.addonsBox}>
              <Text style={styles.addonsHeader}>Selected Add-ons:</Text>
              {addons.map((a) => (
                <View key={a.id} style={styles.addonLine}>
                  <Text style={styles.addonName}>+ {a.name}</Text>
                  <Text style={styles.addonPrice}>{formatMinorUnits(a.priceMinor)}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Schedule & Address Card */}
        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Doorstep Appointment</Text>
          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              {new Date(slot.startTime).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="time" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              {new Date(slot.startTime).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })} - {new Date(slot.endTime).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              {address.line1}, {address.city} - {address.postalCode} ({address.label})
            </Text>
          </View>
        </Card>

        {/* Promo Coupon Card */}
        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Promotions & Coupons</Text>
          <View style={styles.couponRow}>
            <TextInput
              value={inputCoupon}
              onChangeText={setInputCoupon}
              placeholder="ENTER PROMO CODE"
              autoCapitalize="characters"
              style={styles.couponInput}
            />
            <Button
              title="Apply"
              size="sm"
              loading={validatingCoupon}
              onPress={handleApplyCoupon}
            />
          </View>
          {couponSuccess && <Text style={styles.couponSuccessText}>{couponSuccess}</Text>}
          {couponError && <Text style={styles.couponErrorText}>{couponError}</Text>}
        </Card>

        {/* Official Price Breakdown Card */}
        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Bill Breakdown</Text>
          {loadingQuote ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 12 }} />
          ) : breakdown ? (
            <View style={styles.billLines}>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Base Package</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.baseAmountMinor)}</Text>
              </View>
              {breakdown.addonsAmountMinor > 0 && (
                <View style={styles.billLine}>
                  <Text style={styles.billLineLabel}>Add-ons Subtotal</Text>
                  <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.addonsAmountMinor)}</Text>
                </View>
              )}
              {breakdown.discountMinor > 0 && (
                <View style={styles.billLine}>
                  <Text style={[styles.billLineLabel, { color: Colors.success }]}>Coupon Discount</Text>
                  <Text style={[styles.billLineValue, { color: Colors.success }]}>
                    -{formatMinorUnits(breakdown.discountMinor)}
                  </Text>
                </View>
              )}
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Doorstep Visit Logistics Fee</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.visitFeeMinor)}</Text>
              </View>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Platform Convenience Fee</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.platformFeeMinor)}</Text>
              </View>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>GST (18% Goods & Service Tax)</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.taxAmountMinor)}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.billTotalRow}>
                <Text style={styles.billTotalLabel}>Grand Total (Incl. Taxes)</Text>
                <Text style={styles.billTotalAmount}>{formatMinorUnits(breakdown.totalMinor)}</Text>
              </View>
            </View>
          ) : null}
        </Card>
      </ScrollView>

      {/* Footer Confirm CTA */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.footerTotalLabel}>Total Payable</Text>
          <Text style={styles.footerTotalAmount}>
            {breakdown ? formatMinorUnits(breakdown.totalMinor) : '---'}
          </Text>
        </View>
        <Button
          title="Proceed to Payment"
          size="lg"
          loading={submitting}
          onPress={handleConfirmAndPay}
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 24, gap: 14 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { fontSize: 16, color: Colors.textSecondary, fontWeight: '600' },
  card: { padding: 16 },
  cardHeaderTitle: { fontSize: 14, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  boldText: { fontSize: 16, fontWeight: '800', color: Colors.text },
  subText: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  primaryPriceText: { fontSize: 17, fontWeight: '800', color: Colors.primary },
  addonsBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 4 },
  addonsHeader: { fontSize: 11, fontWeight: '700', color: Colors.textMuted },
  addonLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addonName: { fontSize: 12, color: Colors.text },
  addonPrice: { fontSize: 12, fontWeight: '700', color: Colors.text },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  infoText: { fontSize: 13, color: Colors.text, fontWeight: '500', flex: 1 },
  couponRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  couponInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: 'monospace',
    fontWeight: '700',
    backgroundColor: '#FFFFFF',
  },
  couponSuccessText: { color: Colors.success, fontSize: 12, fontWeight: '700', marginTop: 6 },
  couponErrorText: { color: Colors.danger, fontSize: 12, fontWeight: '600', marginTop: 6 },
  billLines: { gap: 8 },
  billLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  billLineLabel: { fontSize: 13, color: Colors.textSecondary },
  billLineValue: { fontSize: 13, fontWeight: '600', color: Colors.text },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 6 },
  billTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 },
  billTotalLabel: { fontSize: 15, fontWeight: '800', color: Colors.text },
  billTotalAmount: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 16,
  },
  footerTotalLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
  footerTotalAmount: { fontSize: 18, fontWeight: '800', color: Colors.primary },
});
