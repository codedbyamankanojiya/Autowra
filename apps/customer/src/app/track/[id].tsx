import React, { useState, useEffect } from 'react';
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
  TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { BookingStatusTimeline } from '../../components/ui/BookingStatusTimeline';
import {
  BookingDetail,
  BookingStatus,
  formatMinorUnits,
} from '@autowra/shared-types';

export default function TrackingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchDetail = async () => {
    if (!id) return;
    try {
      const res = await api.getBooking(id);
      setBooking(res);
    } catch (e) {
      console.warn('Failed fetching booking detail', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();

    // Poll status every 6 seconds while active
    const timer = setInterval(async () => {
      if (!id) return;
      try {
        const statusRes = await api.getBookingStatus(id);
        setBooking((prev) => (prev ? { ...prev, status: statusRes.status } : null));
      } catch {
        // ignore polling failures
      }
    }, 6000);

    return () => clearInterval(timer);
  }, [id]);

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
              fetchDetail();
            } catch (err: any) {
              Alert.alert('Cancellation Error', err?.message || 'Failed to cancel booking.');
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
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
      fetchDetail();
    } catch (e: any) {
      Alert.alert('Review Error', e?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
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
        <Button
          title="Back to Bookings"
          onPress={() => router.replace('/(tabs)/bookings')}
          style={{ marginTop: 16 }}
        />
      </SafeAreaView>
    );
  }

  const partner = booking.partner;
  const isFinished = booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CANCELLED;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header reference */}
        <View style={styles.headerRow}>
          <View>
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

        {/* Live Timeline */}
        <Card style={styles.timelineCard}>
          <Text style={styles.timelineHeader}>Service Progression</Text>
          <BookingStatusTimeline status={booking.status} />
        </Card>

        {/* Assigned Specialist Card */}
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
                  {partner.partnerVehicleLabel && (
                    <Text style={styles.specialistVehicle}>• {partner.partnerVehicleLabel}</Text>
                  )}
                </View>
              </View>
              {partner.partnerPhone && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${partner.partnerPhone}`)}
                  style={styles.callButton}
                >
                  <Ionicons name="call" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>
          </Card>
        ) : !isFinished ? (
          <Card style={styles.matchingCard}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.matchingText}>
              Matching you with the closest certified specialist...
            </Text>
          </Card>
        ) : null}

        {/* Completion Evidence Photos */}
        {booking.photos && booking.photos.length > 0 && (
          <Card style={styles.photosCard}>
            <Text style={styles.sectionTitle}>Service Evidence Photos</Text>
            <View style={styles.photosGrid}>
              {booking.photos.map((p, idx) => (
                <View key={idx} style={styles.photoItem}>
                  <Image source={{ uri: p.url }} style={styles.photoImage} resizeMode="cover" />
                  <View style={styles.photoKindBadge}>
                    <Text style={styles.photoKindText}>{p.kind}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>
        )}

        {/* Vehicle & Address Summary */}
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

          {booking.vehicle && (
            <View style={styles.infoItem}>
              <Ionicons name="car-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.infoText}>
                {booking.vehicle.make} {booking.vehicle.model} ({booking.vehicle.registrationNumber || 'No plate'})
              </Text>
            </View>
          )}

          {booking.address && (
            <View style={styles.infoItem}>
              <Ionicons name="location-outline" size={16} color={Colors.textSecondary} />
              <Text style={styles.infoText}>
                {booking.address.line1}, {booking.address.city} - {booking.address.postalCode}
              </Text>
            </View>
          )}
        </Card>

        {/* Price Breakdown */}
        <Card style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Payment Details</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Total Charged</Text>
            <Text style={styles.priceValue}>{formatMinorUnits(booking.totalMinor)}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Payment Status</Text>
            <Text style={[styles.priceValue, { color: Colors.success }]}>
              {booking.paymentStatus || 'PAID'}
            </Text>
          </View>
        </Card>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {booking.canReview && (
            <Button
              title="Rate Wash Specialist"
              size="md"
              onPress={() => setReviewModalOpen(true)}
            />
          )}

          {booking.canCancel && (
            <Button
              title="Cancel Appointment"
              variant="danger"
              size="md"
              loading={cancelling}
              onPress={handleCancelBooking}
            />
          )}

          <Button
            title="Return to Bookings"
            variant="outline"
            size="md"
            onPress={() => router.replace('/(tabs)/bookings')}
          />
        </View>
      </ScrollView>

      {/* Rating & Review Modal */}
      <Modal visible={reviewModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Rate Your Experience</Text>
            <Text style={styles.modalSubtitle}>
              How did our specialist perform with your {booking.serviceNames[0]}?
            </Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setRating(star)}>
                  <Ionicons
                    name={star <= rating ? 'star' : 'star-outline'}
                    size={36}
                    color="#F59E0B"
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Leave feedback on cleanliness, punctuality..."
              multiline
              numberOfLines={3}
              style={styles.reviewInput}
            />

            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                size="md"
                onPress={() => setReviewModalOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Submit Review"
                size="md"
                loading={submittingReview}
                onPress={handleSubmitReview}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 14 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 12, fontSize: 14, color: Colors.textSecondary },
  errorTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginTop: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  refCode: { fontSize: 12, fontWeight: '700', color: Colors.primary, fontFamily: 'monospace' },
  serviceTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginTop: 2 },
  timelineCard: { padding: 16 },
  timelineHeader: { fontSize: 13, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', marginBottom: 6 },
  specialistCard: { padding: 16, backgroundColor: '#FFFFFF' },
  specialistRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialistLabel: { fontSize: 10, color: Colors.textMuted, textTransform: 'uppercase', fontWeight: '700' },
  specialistName: { fontSize: 15, fontWeight: '800', color: Colors.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ratingText: { fontSize: 12, fontWeight: '700', color: '#B45309' },
  specialistVehicle: { fontSize: 12, color: Colors.textSecondary },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: '#F8FAFF',
    borderColor: '#BFDBFE',
  },
  matchingText: { fontSize: 13, color: Colors.primary, fontWeight: '600' },
  photosCard: { padding: 16 },
  photosGrid: { flexDirection: 'row', gap: 10, marginTop: 8 },
  photoItem: { width: 100, height: 100, borderRadius: 8, overflow: 'hidden', position: 'relative' },
  photoImage: { width: '100%', height: '100%' },
  photoKindBadge: { position: 'absolute', bottom: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 4, borderRadius: 4 },
  photoKindText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  infoCard: { padding: 16, gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 13, color: Colors.text, flex: 1 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { fontSize: 13, color: Colors.textSecondary },
  priceValue: { fontSize: 14, fontWeight: '800', color: Colors.text },
  actionButtons: { gap: 10, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  modalSubtitle: { fontSize: 13, color: Colors.textSecondary },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 8 },
  reviewInput: { borderWidth: 1, borderColor: Colors.border, borderRadius: 10, padding: 12, minHeight: 80, fontSize: 14 },
  modalButtons: { flexDirection: 'row', gap: 12 },
});

