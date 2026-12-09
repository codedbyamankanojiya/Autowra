import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  Image,
  Modal,
  Platform,
  TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  BookingDetail,
  BookingStatus,
  SupportTicketCategory,
  type AvailabilitySlot,
  formatMinorUnits,
} from '@autowra/shared-types';
import { api, getErrorMessage, resolveMediaUrl } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { BookingStatusTimeline } from '../../components/ui/BookingStatusTimeline';

export default function TrackingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueSubject, setIssueSubject] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.getBooking(id);
      setBooking(res);
    } catch (e) {
      console.warn('Failed fetching booking detail', e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchDetail();
    const timer = setInterval(() => {
      void fetchDetail();
    }, 6000);
    return () => clearInterval(timer);
  }, [fetchDetail]);

  const handleCompletePayment = async () => {
    if (!booking) return;
    setPaying(true);
    try {
      const order = await api.createPaymentOrder(booking.id);
      router.push({
        pathname: '/booking/payment',
        params: {
          bookingId: booking.id,
          paymentId: order.paymentId,
          amountMinor: String(order.amountMinor),
          reference: booking.reference,
        },
      });
    } catch (err) {
      Alert.alert('Payment Error', getErrorMessage(err, 'Unable to resume payment.'));
    } finally {
      setPaying(false);
    }
  };

  const handleOpenReschedule = async () => {
    if (!booking) return;
    setRescheduleOpen(true);
    setLoadingSlots(true);
    try {
      const tomorrow = new Date(Date.now() + 86_400_000);
      const ymd = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
      const res = await api.getAvailability({
        serviceId: booking.items[0]?.serviceId || '',
        date: ymd,
        addressId: booking.address.id,
      });
      const flat = (res.days || []).flatMap((d) => d.slots).filter((s) => s.available && s.capacity > s.booked);
      setRescheduleSlots(flat.slice(0, 12));
    } catch (err) {
      Alert.alert('Reschedule Error', getErrorMessage(err, 'Unable to load available slots.'));
      setRescheduleOpen(false);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleSelectRescheduleSlot = async (slot: AvailabilitySlot) => {
    if (!booking) return;
    setRescheduling(true);
    try {
      const updated = await api.rescheduleBooking(booking.id, {
        scheduledStart: slot.startTime,
        reason: 'Rescheduled by customer from app',
      });
      setBooking(updated);
      setRescheduleOpen(false);
      Alert.alert('Booking Rescheduled', 'Your wash slot has been updated.');
    } catch (err) {
      Alert.alert('Reschedule Failed', getErrorMessage(err, 'Could not move booking to that slot.'));
    } finally {
      setRescheduling(false);
    }
  };

  const handleOpenInvoice = async () => {
    if (!booking) return;
    try {
      const html = await api.getBookingInvoice(booking.id);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        Alert.alert(
          `Invoice ${booking.invoice?.number ?? booking.reference}`,
          `Total Paid: ${formatMinorUnits(booking.totalMinor)}\nStatus: ${booking.paymentStatus}`,
        );
      }
    } catch (err) {
      Alert.alert('Invoice Unavailable', getErrorMessage(err, 'Invoice is generated once payment succeeds.'));
    }
  };

  const handleCancelBooking = () => {
    Alert.alert(
      'Cancel Booking',
      'Are you sure you want to cancel this booking? Cancellation charges may apply depending on timing.',
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Cancel Wash',
          style: 'destructive',
          onPress: async () => {
            if (!id) return;
            setCancelling(true);
            try {
              await api.cancelBooking(id, { reason: 'Cancelled by customer' });
              Alert.alert('Booking Cancelled', 'Your wash appointment has been cancelled.');
              void fetchDetail();
            } catch (err) {
              Alert.alert('Cancellation Error', getErrorMessage(err, 'Failed to cancel booking.'));
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    );
  };

  const handleSubmitReview = async () => {
    if (!id || !booking) return;
    setSubmittingReview(true);
    try {
      await api.createReview({
        bookingId: id,
        rating,
        comment: reviewComment.trim() || undefined,
      });
      Alert.alert('Thank you!', 'Your rating has been recorded.');
      setReviewModalOpen(false);
      void fetchDetail();
    } catch (e) {
      Alert.alert('Review Error', getErrorMessage(e, 'Could not submit review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitIssue = async () => {
    if (!booking || !issueSubject.trim() || !issueDesc.trim()) {
      Alert.alert('Missing Details', 'Enter a short subject and description.');
      return;
    }
    setSubmittingIssue(true);
    try {
      const ticket = await api.createTicket({
        bookingId: booking.id,
        category: SupportTicketCategory.BOOKING,
        subject: issueSubject.trim(),
        description: issueDesc.trim(),
      });
      setIssueOpen(false);
      setIssueSubject('');
      setIssueDesc('');
      Alert.alert('Support Ticket Created', `Ticket #${ticket.reference} raised. Our team will respond shortly.`);
    } catch (err) {
      Alert.alert('Ticket Error', getErrorMessage(err, 'Unable to raise support ticket.'));
    } finally {
      setSubmittingIssue(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading booking tracking...</Text>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.danger} />
        <Text style={styles.errorTitle}>Booking Not Found</Text>
        <Button title="Back to Bookings" onPress={() => router.replace('/(tabs)/bookings')} style={{ marginTop: 16 }} />
      </SafeAreaView>
    );
  }

  const partner = booking.partner;
  const isFinished = booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CANCELLED;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.refCode}>#{booking.reference}</Text>
            <Text style={styles.serviceTitle}>{booking.serviceNames.join(', ')}</Text>
          </View>
          <Badge
            label={booking.status.replace(/_/g, ' ')}
            variant={
              booking.status === BookingStatus.COMPLETED
                ? 'success'
                : booking.status === BookingStatus.CANCELLED
                  ? 'danger'
                  : 'primary'
            }
          />
        </View>

        <Card style={styles.timelineCard}>
          <Text style={styles.timelineHeader}>Service Progression</Text>
          <BookingStatusTimeline status={booking.status} />
        </Card>

        {booking.status === BookingStatus.PENDING_PAYMENT ? (
          <Card style={styles.payPromptCard}>
            <Text style={styles.payPromptTitle}>Payment Pending ({formatMinorUnits(booking.totalMinor)})</Text>
            <Text style={styles.payPromptSub}>
              Complete payment to lock your arrival window and dispatch a specialist.
            </Text>
            <Button
              title="Complete Payment Now"
              loading={paying}
              onPress={() => void handleCompletePayment()}
              style={{ marginTop: 10 }}
            />
          </Card>
        ) : null}

        {partner ? (
          <Card style={styles.specialistCard}>
            <View style={styles.specialistRow}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={24} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.specialistLabel}>Assigned Wash Specialist</Text>
                <Text style={styles.specialistName}>{partner.partnerName || 'Certified Specialist'}</Text>
                <View style={styles.ratingRow}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {partner.partnerRating ? partner.partnerRating.toFixed(1) : '4.9'}
                  </Text>
                  {partner.partnerVehicleLabel ? (
                    <Text style={styles.specialistVehicle}>• {partner.partnerVehicleLabel}</Text>
                  ) : null}
                </View>
              </View>
              {partner.partnerPhone ? (
                <TouchableOpacity onPress={() => void Linking.openURL(`tel:${partner.partnerPhone}`)} style={styles.callButton}>
                  <Ionicons name="call" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              ) : null}
            </View>
          </Card>
        ) : !isFinished && booking.status !== BookingStatus.PENDING_PAYMENT ? (
          <Card style={styles.matchingCard}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.matchingText}>Matching you with the closest certified specialist...</Text>
          </Card>
        ) : null}

        {booking.photos && booking.photos.length > 0 ? (
          <Card style={styles.photosCard}>
            <Text style={styles.sectionTitle}>Before & After Verification Photos</Text>
            <View style={styles.photosGrid}>
              {booking.photos.map((p) => {
                const uri = resolveMediaUrl(p.url);
                if (!uri) return null;
                return (
                  <View key={p.id} style={styles.photoItem}>
                    <Image source={{ uri }} style={styles.photoImage} resizeMode="cover" />
                    <View style={styles.photoKindBadge}>
                      <Text style={styles.photoKindText}>{p.kind}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        ) : null}

        <Card style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Appointment Summary</Text>
          <View style={styles.infoItem}>
            <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoText}>
              {new Date(booking.scheduledStart).toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Text>
          </View>
          {booking.vehicle ? (
            <View style={styles.infoItem}>
              <Ionicons name="car-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.infoText}>
                {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.registrationNumber || 'No plate'})
              </Text>
            </View>
          ) : null}
          <View style={styles.infoItem}>
            <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoText}>
              {booking.address.line1}, {booking.address.city} - {booking.address.postalCode}
            </Text>
          </View>
        </Card>

        <Card style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Payment Details</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Total</Text>
            <Text style={styles.priceValue}>{formatMinorUnits(booking.totalMinor)}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Payment Status</Text>
            <Text style={[styles.priceValue, { color: Colors.primary }]}>{booking.paymentStatus}</Text>
          </View>
        </Card>

        <View style={styles.actionButtons}>
          {booking.canReview ? (
            <Button title="Rate Wash Specialist" size="md" onPress={() => setReviewModalOpen(true)} />
          ) : null}
          {booking.canReschedule ? (
            <Button title="Reschedule Slot" variant="outline" size="md" onPress={() => void handleOpenReschedule()} />
          ) : null}
          {booking.invoice ? (
            <Button title="View Tax Invoice" variant="outline" size="md" onPress={() => void handleOpenInvoice()} />
          ) : null}
          <Button
            title="Report Issue / Help"
            variant="outline"
            size="md"
            onPress={() => {
              setIssueSubject(`Help with #${booking.reference}`);
              setIssueOpen(true);
            }}
          />
          {booking.canCancel ? (
            <Button title="Cancel Appointment" variant="danger" size="md" loading={cancelling} onPress={handleCancelBooking} />
          ) : null}
          <Button title="Back to Bookings" variant="secondary" size="md" onPress={() => router.replace('/(tabs)/bookings')} />
        </View>
      </ScrollView>

      <Modal visible={reviewModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Rate Your Experience</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Ionicons name={star <= rating ? 'star' : 'star-outline'} size={36} color="#F59E0B" />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share feedback on cleanliness and punctuality..."
              multiline
              numberOfLines={3}
              style={styles.reviewInput}
            />
            <View style={styles.modalButtons}>
              <Button title="Cancel" variant="outline" onPress={() => setReviewModalOpen(false)} style={{ flex: 1 }} />
              <Button title="Submit Review" loading={submittingReview} onPress={() => void handleSubmitReview()} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={rescheduleOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Choose New Slot</Text>
            {loadingSlots ? (
              <ActivityIndicator size="large" color={Colors.primary} style={{ marginVertical: 24 }} />
            ) : rescheduleSlots.length === 0 ? (
              <Text style={styles.loadingText}>No open upcoming slots found for rescheduling.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 280 }}>
                <View style={{ gap: 8 }}>
                  {rescheduleSlots.map((s) => (
                    <TouchableOpacity
                      key={s.startTime}
                      disabled={rescheduling}
                      onPress={() => void handleSelectRescheduleSlot(s)}
                      style={styles.slotOption}
                    >
                      <Text style={styles.slotOptionText}>
                        {new Date(s.startTime).toLocaleString('en-IN', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            )}
            <Button title="Close" variant="outline" onPress={() => setRescheduleOpen(false)} style={{ marginTop: 12 }} />
          </View>
        </View>
      </Modal>

      <Modal visible={issueOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Report Booking Issue</Text>
            <TextInput
              value={issueSubject}
              onChangeText={setIssueSubject}
              placeholder="Subject"
              style={styles.singleInput}
            />
            <TextInput
              value={issueDesc}
              onChangeText={setIssueDesc}
              placeholder="Describe the issue..."
              multiline
              numberOfLines={3}
              style={styles.reviewInput}
            />
            <View style={styles.modalButtons}>
              <Button title="Cancel" variant="outline" onPress={() => setIssueOpen(false)} style={{ flex: 1 }} />
              <Button title="Submit Ticket" loading={submittingIssue} onPress={() => void handleSubmitIssue()} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { fontSize: 13, color: Colors.textSecondary, marginTop: 8 },
  errorTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, marginTop: 10 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  refCode: { fontSize: 12, fontWeight: '800', color: Colors.primary },
  serviceTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginTop: 2 },
  timelineCard: { padding: 14 },
  timelineHeader: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary, marginBottom: 6 },
  payPromptCard: { padding: 16, backgroundColor: Colors.warningLight, borderColor: '#FCD34D' },
  payPromptTitle: { fontSize: 15, fontWeight: '800', color: '#92400E' },
  payPromptSub: { fontSize: 12, color: '#78350F', marginTop: 4 },
  specialistCard: { padding: 14 },
  specialistRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialistLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600' },
  specialistName: { fontSize: 15, fontWeight: '800', color: Colors.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ratingText: { fontSize: 12, fontWeight: '700', color: Colors.text },
  specialistVehicle: { fontSize: 12, color: Colors.textSecondary },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  matchingText: { fontSize: 13, color: Colors.textSecondary, flex: 1 },
  photosCard: { padding: 14 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: Colors.text, marginBottom: 10 },
  photosGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoItem: { width: '48%', height: 130, borderRadius: 10, overflow: 'hidden', position: 'relative' },
  photoImage: { width: '100%', height: '100%' },
  photoKindBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  photoKindText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  infoCard: { padding: 14, gap: 8 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 13, color: Colors.text, flex: 1 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  priceLabel: { fontSize: 13, color: Colors.textSecondary },
  priceValue: { fontSize: 14, fontWeight: '800', color: Colors.text },
  actionButtons: { gap: 10, marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 10 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 14 },
  singleInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  modalButtons: { flexDirection: 'row', gap: 10 },
  slotOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  slotOptionText: { fontSize: 14, fontWeight: '600', color: Colors.text },
});
