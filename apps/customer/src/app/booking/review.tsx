import React, { useEffect, useState } from 'react';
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
import {
  CustomerSubscription,
  PaymentMethod,
  PriceBreakdown,
  SubscriptionStatus,
  formatMinorUnits,
} from '@autowra/shared-types';
import { useBookingCart } from '../../lib/cart-store';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export default function ReviewBookingScreen() {
  const router = useRouter();
  const {
    service,
    vehicle,
    addons,
    address,
    slot,
    couponCode,
    setCouponCode,
    subscriptionId,
    setSubscriptionId,
    notes,
    setNotes,
    reset,
  } = useBookingCart();

  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [eligibleSubs, setEligibleSubs] = useState<CustomerSubscription[]>([]);

  const [inputCoupon, setInputCoupon] = useState(couponCode || '');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.UPI);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadSubscriptions() {
      if (!service || !vehicle) return;
      try {
        const res = await api.listMySubscriptions();
        if (!active) return;
        const activeList = (res.items || []).filter(
          (sub) => sub.status === SubscriptionStatus.ACTIVE && sub.visitsRemaining > 0,
        );
        setEligibleSubs(activeList);
      } catch {
        // non-blocking
      }
    }
    void loadSubscriptions();
    return () => {
      active = false;
    };
  }, [service, vehicle]);

  useEffect(() => {
    let active = true;
    async function fetchQuote() {
      if (!service || !vehicle || !address || !slot) return;
      setLoadingQuote(true);
      setQuoteError(null);
      try {
        const res = await api.quotePrice({
          serviceId: service.id,
          vehicleId: vehicle.id,
          addressId: address.id,
          addonIds: addons.map((a) => a.id),
          couponCode: couponCode || undefined,
          subscriptionId: subscriptionId || undefined,
        });
        if (active) setBreakdown(res.breakdown);
      } catch (err) {
        if (active) {
          setBreakdown(null);
          setQuoteError(getErrorMessage(err, 'Unable to compute server price quote.'));
        }
      } finally {
        if (active) setLoadingQuote(false);
      }
    }
    void fetchQuote();
    return () => {
      active = false;
    };
  }, [service, vehicle, address, slot, addons, couponCode, subscriptionId]);

  const handleApplyCoupon = async () => {
    if (!inputCoupon.trim() || !service || !vehicle) return;
    setValidatingCoupon(true);
    setCouponError(null);
    setCouponSuccess(null);
    try {
      const code = inputCoupon.trim().toUpperCase();
      const res = await api.validateCoupon({
        code,
        serviceId: service.id,
        vehicleId: vehicle.id,
        addonIds: addons.map((a) => a.id),
      });
      if (res.valid) {
        setCouponCode(code);
        setCouponSuccess(`Coupon applied! ${formatMinorUnits(res.discountMinor)} saved.`);
      } else {
        setCouponError(res.message || 'Invalid or ineligible coupon.');
      }
    } catch (e) {
      setCouponError(getErrorMessage(e, 'Failed validating coupon.'));
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleConfirmAndPay = async () => {
    if (!service || !vehicle || !address || !slot) {
      Alert.alert('Incomplete Details', 'Please complete all booking steps before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `bkg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await api.createBooking({
        serviceId: service.id,
        vehicleId: vehicle.id,
        addressId: address.id,
        scheduledStart: slot.startTime,
        addonIds: addons.map((a) => a.id),
        couponCode: couponCode || undefined,
        subscriptionId: subscriptionId || undefined,
        notes: notes.trim() || undefined,
        paymentMethod,
        idempotencyKey,
      });

      if (res.booking) {
        if (res.booking.totalMinor === 0 || paymentMethod === PaymentMethod.CASH_AFTER_SERVICE || !res.payment) {
          const bookingId = res.booking.id;
          const reference = res.booking.reference;
          reset();
          router.replace({
            pathname: '/booking/success',
            params: { bookingId, reference },
          });
          return;
        }

        router.push({
          pathname: '/booking/payment',
          params: {
            bookingId: res.booking.id,
            paymentId: res.payment.paymentId,
            amountMinor: String(res.booking.totalMinor),
            reference: res.booking.reference,
          },
        });
      }
    } catch (err) {
      Alert.alert('Booking Error', getErrorMessage(err, 'Failed to confirm booking.'));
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
        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Service Details</Text>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.boldText}>{service.name}</Text>
              <Text style={styles.subText}>
                {vehicle.make} {vehicle.model} ({vehicle.size})
              </Text>
            </View>
            <Text style={styles.primaryPriceText}>{formatMinorUnits(service.basePriceMinor)}</Text>
          </View>
          {addons.length > 0 ? (
            <View style={styles.addonsBox}>
              <Text style={styles.addonsHeader}>Selected Add-ons:</Text>
              {addons.map((a) => (
                <View key={a.id} style={styles.addonLine}>
                  <Text style={styles.addonName}>+ {a.name}</Text>
                  <Text style={styles.addonPrice}>{formatMinorUnits(a.priceMinor)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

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
              {new Date(slot.startTime).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })}{' '}
              –{' '}
              {new Date(slot.endTime).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              {address.line1}, {address.city} - {address.postalCode} ({address.label})
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Instructions for Specialist (Optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Parked in Basement B2 slot 44, call upon gate arrival..."
            multiline
            numberOfLines={2}
            style={styles.notesInput}
          />
        </Card>

        {eligibleSubs.length > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.cardHeaderTitle}>Autowra Wash Pass Available</Text>
            {eligibleSubs.map((sub) => {
              const applied = subscriptionId === sub.id;
              return (
                <TouchableOpacity
                  key={sub.id}
                  onPress={() => setSubscriptionId(applied ? null : sub.id)}
                  style={[styles.payMethodRow, applied && styles.payMethodActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.boldText}>{sub.planName}</Text>
                    <Text style={styles.subText}>{sub.visitsRemaining} wash(es) remaining</Text>
                  </View>
                  <Text style={styles.applyText}>{applied ? 'Applied ✓' : 'Use 1 Visit'}</Text>
                </TouchableOpacity>
              );
            })}
          </Card>
        ) : null}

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
            <Button title="Apply" size="sm" loading={validatingCoupon} onPress={() => void handleApplyCoupon()} />
          </View>
          {couponSuccess ? <Text style={styles.couponSuccessText}>{couponSuccess}</Text> : null}
          {couponError ? <Text style={styles.couponErrorText}>{couponError}</Text> : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Payment Method</Text>
          <View style={{ gap: 8 }}>
            {[
              { value: PaymentMethod.UPI, label: 'UPI / GPay / PhonePe' },
              { value: PaymentMethod.CARD, label: 'Credit / Debit Card' },
              { value: PaymentMethod.CASH_AFTER_SERVICE, label: 'Pay After Wash (Cash / QR)' },
            ].map((pm) => {
              const selected = paymentMethod === pm.value;
              return (
                <TouchableOpacity
                  key={pm.value}
                  onPress={() => setPaymentMethod(pm.value)}
                  style={[styles.payMethodRow, selected && styles.payMethodActive]}
                >
                  <Text style={styles.payMethodLabel}>{pm.label}</Text>
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={selected ? Colors.primary : Colors.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Bill Breakdown</Text>
          {loadingQuote ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 12 }} />
          ) : quoteError ? (
            <Text style={styles.couponErrorText}>{quoteError}</Text>
          ) : breakdown ? (
            <View style={styles.billLines}>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Base Package</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.baseAmountMinor)}</Text>
              </View>
              {breakdown.sizeAdjustmentMinor !== 0 ? (
                <View style={styles.billLine}>
                  <Text style={styles.billLineLabel}>Vehicle Size Adjustment ({vehicle.size})</Text>
                  <Text style={styles.billLineValue}>
                    {breakdown.sizeAdjustmentMinor > 0 ? '+' : ''}
                    {formatMinorUnits(breakdown.sizeAdjustmentMinor)}
                  </Text>
                </View>
              ) : null}
              {breakdown.addonsAmountMinor > 0 ? (
                <View style={styles.billLine}>
                  <Text style={styles.billLineLabel}>Add-ons Subtotal</Text>
                  <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.addonsAmountMinor)}</Text>
                </View>
              ) : null}
              {breakdown.discountMinor > 0 ? (
                <View style={styles.billLine}>
                  <Text style={[styles.billLineLabel, { color: Colors.success }]}>
                    Discounts{breakdown.couponCode ? ` (${breakdown.couponCode})` : ''}
                  </Text>
                  <Text style={[styles.billLineValue, { color: Colors.success }]}>
                    -{formatMinorUnits(breakdown.discountMinor)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Doorstep Visit Fee</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.visitFeeMinor)}</Text>
              </View>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>Platform Fee</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.platformFeeMinor)}</Text>
              </View>
              <View style={styles.billLine}>
                <Text style={styles.billLineLabel}>GST ({breakdown.taxPercent}%)</Text>
                <Text style={styles.billLineValue}>{formatMinorUnits(breakdown.taxAmountMinor)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.billTotalRow}>
                <Text style={styles.billTotalLabel}>Grand Total</Text>
                <Text style={styles.billTotalAmount}>{formatMinorUnits(breakdown.totalMinor)}</Text>
              </View>
            </View>
          ) : null}
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerTotalLabel}>Total Payable</Text>
          <Text style={styles.footerTotalAmount}>
            {breakdown ? formatMinorUnits(breakdown.totalMinor) : '---'}
          </Text>
        </View>
        <Button
          title={
            breakdown && (breakdown.totalMinor === 0 || paymentMethod === PaymentMethod.CASH_AFTER_SERVICE)
              ? 'Confirm Booking'
              : 'Proceed to Payment'
          }
          size="lg"
          loading={submitting}
          disabled={loadingQuote || !breakdown}
          onPress={() => void handleConfirmAndPay()}
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: Colors.danger, fontSize: 15, fontWeight: '600' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { padding: 16 },
  cardHeaderTitle: { fontSize: 13, fontWeight: '800', color: Colors.textSecondary, textTransform: 'uppercase', marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  boldText: { fontSize: 15, fontWeight: '700', color: Colors.text },
  subText: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  primaryPriceText: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  addonsBox: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 4 },
  addonsHeader: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  addonLine: { flexDirection: 'row', justifyContent: 'space-between' },
  addonName: { fontSize: 13, color: Colors.text },
  addonPrice: { fontSize: 13, fontWeight: '600', color: Colors.text },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  infoText: { fontSize: 13, color: Colors.text, flex: 1 },
  notesInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    minHeight: 56,
    textAlignVertical: 'top',
    color: Colors.text,
  },
  couponRow: { flexDirection: 'row', gap: 8 },
  couponInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    fontSize: 13,
    fontWeight: '700',
  },
  couponSuccessText: { fontSize: 12, color: Colors.success, fontWeight: '600', marginTop: 6 },
  couponErrorText: { fontSize: 12, color: Colors.danger, fontWeight: '600', marginTop: 6 },
  payMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  payMethodActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  payMethodLabel: { fontSize: 13, fontWeight: '700', color: Colors.text },
  applyText: { fontSize: 12, fontWeight: '800', color: Colors.primary },
  billLines: { gap: 8 },
  billLine: { flexDirection: 'row', justifyContent: 'space-between' },
  billLineLabel: { fontSize: 13, color: Colors.textSecondary },
  billLineValue: { fontSize: 13, fontWeight: '600', color: Colors.text },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 4 },
  billTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  billTotalLabel: { fontSize: 15, fontWeight: '800', color: Colors.text },
  billTotalAmount: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerTotalLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600' },
  footerTotalAmount: { fontSize: 18, fontWeight: '800', color: Colors.text },
});
