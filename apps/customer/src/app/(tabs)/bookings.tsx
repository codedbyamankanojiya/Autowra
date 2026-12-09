import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth-context';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Ionicons } from '@expo/vector-icons';
import { BookingSummary, BookingStatus, formatMinorUnits } from '@autowra/shared-types';

export default function BookingsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<'ACTIVE' | 'PAST'>('ACTIVE');
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchBookings = useCallback(async () => {
    if (!user) { setLoading(false); setRefreshing(false); return; }
    try {
      const res = await api.listBookings();
      setBookings(res.items);
    } catch (e) {
      console.warn('Failed fetching customer bookings', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void fetchBookings();
    }, [fetchBookings]),
  );

  const onRefresh = () => { setRefreshing(true); void fetchBookings(); };

  const activeBookings = bookings.filter(
    (b) =>
      b.status === BookingStatus.PENDING_PAYMENT ||
      b.status === BookingStatus.CONFIRMED ||
      b.status === BookingStatus.ASSIGNED ||
      b.status === BookingStatus.PARTNER_ACCEPTED ||
      b.status === BookingStatus.TRAVELLING ||
      b.status === BookingStatus.ARRIVED ||
      b.status === BookingStatus.IN_PROGRESS ||
      b.status === BookingStatus.NO_PARTNER_FOUND
  );

  const pastBookings = bookings.filter(
    (b) => b.status === BookingStatus.COMPLETED || b.status === BookingStatus.CANCELLED
  );

  const currentList = tab === 'ACTIVE' ? activeBookings : pastBookings;

  if (!user) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="calendar-outline" size={54} color={Colors.textMuted} />
        <Text style={styles.emptyTitle}>Sign in to view bookings</Text>
        <Text style={styles.emptySubtitle}>Track your doorstep car & bike wash appointments in real-time.</Text>
        <Button title="Sign In" onPress={() => router.push('/(auth)/login')} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.tabContainer}>
        <TouchableOpacity onPress={() => setTab('ACTIVE')} style={[styles.tabButton, tab === 'ACTIVE' && styles.tabButtonActive]}>
          <Text style={[styles.tabText, tab === 'ACTIVE' && styles.tabTextActive]}>Active ({activeBookings.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('PAST')} style={[styles.tabButton, tab === 'PAST' && styles.tabButtonActive]}>
          <Text style={[styles.tabText, tab === 'PAST' && styles.tabTextActive]}>Past Orders ({pastBookings.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : currentList.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="car-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>{tab === 'ACTIVE' ? 'No active bookings' : 'No past bookings yet'}</Text>
            <Text style={styles.emptySubtitle}>
              {tab === 'ACTIVE' ? 'Your scheduled doorstep vehicle washes will appear here.' : 'Completed and cancelled services will be logged here.'}
            </Text>
            {tab === 'ACTIVE' && <Button title="Book a Wash" onPress={() => router.push('/(tabs)')} style={{ marginTop: 16 }} />}
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {currentList.map((booking) => (
              <Card key={booking.id} style={styles.bookingCard}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.refCode}>#{booking.reference}</Text>
                    <Text style={styles.svcName}>{booking.serviceNames.join(', ')}</Text>
                  </View>
                  <Badge
                    label={booking.status.replace(/_/g, ' ')}
                    variant={booking.status === BookingStatus.COMPLETED ? 'success' : booking.status === BookingStatus.CANCELLED ? 'danger' : 'primary'}
                  />
                </View>
                <View style={styles.cardDetails}>
                  <View style={styles.detailRow}>
                    <Ionicons name="calendar-outline" size={15} color={Colors.textSecondary} />
                    <Text style={styles.detailText}>
                      {new Date(booking.scheduledStart).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </View>
                  {booking.vehicle && (
                    <View style={styles.detailRow}>
                      <Ionicons name="car-outline" size={15} color={Colors.textSecondary} />
                      <Text style={styles.detailText}>{booking.vehicle.make} {booking.vehicle.model}</Text>
                    </View>
                  )}
                  {booking.hasPartner && (
                    <View style={styles.detailRow}>
                      <Ionicons name="person-outline" size={15} color={Colors.textSecondary} />
                      <Text style={styles.detailText}>Partner assigned</Text>
                    </View>
                  )}
                </View>
                <View style={styles.cardFooter}>
                  <Text style={styles.priceText}>{formatMinorUnits(booking.totalMinor)}</Text>
                  <Button
                    title={tab === 'ACTIVE' ? 'Track Live' : 'View Details'}
                    size="sm"
                    variant={tab === 'ACTIVE' ? 'primary' : 'outline'}
                    onPress={() => router.push({ pathname: '/track/[id]', params: { id: booking.id } })}
                  />
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  tabContainer: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: Colors.border, paddingHorizontal: 16, paddingTop: 8 },
  tabButton: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabButtonActive: { borderBottomColor: Colors.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  tabTextActive: { color: Colors.primary, fontWeight: '700' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: Colors.background },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, marginTop: 12, marginBottom: 6 },
  emptySubtitle: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  bookingCard: { padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  refCode: { fontSize: 12, fontWeight: '700', color: Colors.primary, fontFamily: 'monospace', marginBottom: 2 },
  svcName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  cardDetails: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, gap: 6, marginBottom: 14 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 13, color: Colors.text },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceText: { fontSize: 17, fontWeight: '800', color: Colors.text },
});
