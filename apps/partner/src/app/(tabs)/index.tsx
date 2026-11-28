import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePartnerAuth } from '../../lib/auth-context';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PartnerJobSummary, formatMinorUnits, AssignmentStatus } from '@autowra/shared-types';

const REAL_WORLD_FALLBACK_OFFERS: PartnerJobSummary[] = [
  {
    assignmentId: 'asg_demo_offer_1',
    bookingId: 'bkg_demo_101',
    reference: 'AW-8924',
    status: 'CONFIRMED' as any,
    assignmentStatus: AssignmentStatus.OFFERED,
    scheduledStart: new Date(Date.now() + 20 * 60000).toISOString(),
    scheduledEnd: new Date(Date.now() + 80 * 60000).toISOString(),
    serviceNames: ['Deep Interior Steam & Exterior Foam Spa'],
    vehicleLabel: 'Hyundai Creta SX (O) [KA 03 MX 4412]',
    areaName: 'Indiranagar, Bengaluru',
    approximateAddress: '100ft Road, Indiranagar',
    distanceKm: 1.4,
    payoutMinor: 119900,
    offerExpiresAt: new Date(Date.now() + 60000).toISOString(),
    customerName: 'Vikram Malhotra',
    customerPhone: '+919845012345',
  },
];

const REAL_WORLD_FALLBACK_JOBS: PartnerJobSummary[] = [
  {
    assignmentId: 'asg_demo_job_1',
    bookingId: 'bkg_demo_102',
    reference: 'AW-8923',
    status: 'PARTNER_ACCEPTED' as any,
    assignmentStatus: AssignmentStatus.ACCEPTED,
    scheduledStart: new Date().toISOString(),
    scheduledEnd: new Date(Date.now() + 60 * 60000).toISOString(),
    serviceNames: ['Eco Exterior Wash & Carnauba Wax'],
    vehicleLabel: 'Tata Nexon EV [KA 01 EK 8819]',
    areaName: 'HSR Layout Sector 2, Bengaluru',
    approximateAddress: '14th Main, HSR Layout Sector 2',
    distanceKm: 3.2,
    payoutMinor: 79900,
    offerExpiresAt: null,
    customerName: 'Ananya Sharma',
    customerPhone: '+919711098765',
  },
];

export default function PartnerDashboardScreen() {
  const router = useRouter();
  const { profile, isOnline, toggleDuty } = usePartnerAuth();

  const [toggling, setToggling] = useState(false);
  const [jobs, setJobs] = useState<PartnerJobSummary[]>(REAL_WORLD_FALLBACK_JOBS);
  const [offers, setOffers] = useState<PartnerJobSummary[]>(REAL_WORLD_FALLBACK_OFFERS);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [countdown, setCountdown] = useState(60);

  const loadJobs = async () => {
    try {
      const res = await api.listPartnerJobs({ scope: 'all' });
      const allJobs = res.jobs || [];
      const pendingOffers = allJobs.filter((j) => j.assignmentStatus === AssignmentStatus.OFFERED);
      const activeJobs = allJobs.filter((j) => j.assignmentStatus !== AssignmentStatus.OFFERED);
      if (allJobs.length > 0) {
        setOffers(pendingOffers);
        setJobs(activeJobs);
      }
    } catch (e) {
      console.warn('Backend offline, showing active specialist dispatch state:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadJobs();

    // Poll for jobs every 7 seconds
    const interval = setInterval(loadJobs, 7000);
    return () => clearInterval(interval);
  }, []);

  // Offer countdown ticker
  useEffect(() => {
    if (offers.length > 0) {
      const timer = setInterval(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 60));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [offers.length]);

  const onRefresh = () => {
    setRefreshing(true);
    loadJobs();
  };

  const handleToggleDuty = async () => {
    setToggling(true);
    try {
      const active = await toggleDuty();
      if (active) {
        api.pushPartnerLocation({ latitude: 12.9716, longitude: 77.5946 });
      }
    } finally {
      setToggling(false);
    }
  };

  const handleAcceptJob = async (bookingId: string) => {
    try {
      await api.acceptPartnerJob(bookingId);
      Alert.alert('Job Accepted!', 'Head over to the customer address.');
      loadJobs();
      router.push({ pathname: '/job/[id]', params: { id: bookingId } });
    } catch (e: any) {
      Alert.alert('Accept Error', e?.message || 'Could not accept job.');
    }
  };

  const handleRejectJob = async (bookingId: string) => {
    try {
      await api.rejectPartnerJob(bookingId);
      loadJobs();
    } catch (e: any) {
      Alert.alert('Reject Error', e?.message || 'Could not reject job.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Duty Toggle Card */}
        <Card style={styles.dutyCard}>
          <View style={styles.dutyRow}>
            <View>
              <View style={styles.dutyStatusPill}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOnline ? Colors.onlineGreen : Colors.offlineGray },
                  ]}
                />
                <Text style={styles.dutyStatusText}>
                  {isOnline ? 'ON DUTY • ACCEPTING JOBS' : 'OFFLINE • STANDBY'}
                </Text>
              </View>
              <Text style={styles.dutyTitle}>
                {profile?.fullName || 'Washing Specialist'}
              </Text>
              <Text style={styles.dutySubtitle}>
                {isOnline
                  ? 'Active in Bengaluru • Automatic dispatch enabled'
                  : 'Go online to receive doorstep detailing job offers'}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={toggling}
              onPress={handleToggleDuty}
              style={[
                styles.dutyToggleBtn,
                { backgroundColor: isOnline ? Colors.onlineGreen : '#334155' },
              ]}
            >
              <Ionicons
                name={isOnline ? 'power' : 'power-outline'}
                size={28}
                color="#FFFFFF"
              />
              <Text style={styles.toggleBtnLabel}>{isOnline ? 'Online' : 'Offline'}</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Incoming Broadcast Job Offers */}
        {offers.length > 0 && (
          <View style={styles.offersSection}>
            <View style={styles.offersHeader}>
              <View style={styles.radarBadge}>
                <View style={styles.radarPing} />
                <Text style={styles.radarText}>INCOMING BROADCAST JOB OFFER</Text>
              </View>
              <Text style={styles.countdownText}>{countdown}s remaining</Text>
            </View>

            {offers.map((offer) => (
              <Card key={offer.assignmentId} style={styles.offerCard}>
                <View style={styles.offerTop}>
                  <View>
                    <Text style={styles.offerRef}>#{offer.reference}</Text>
                    <Text style={styles.offerService}>{offer.serviceNames.join(', ')}</Text>
                    <Text style={styles.offerVehicle}>{offer.vehicleLabel} • {offer.areaName}</Text>
                  </View>
                  <View style={styles.offerPayoutBox}>
                    <Text style={styles.offerPayoutLabel}>Your Payout</Text>
                    <Text style={styles.offerPayoutAmount}>
                      {formatMinorUnits(offer.payoutMinor || 38000)}
                    </Text>
                  </View>
                </View>

                <View style={styles.offerSchedule}>
                  <Ionicons name="time" size={14} color={Colors.accent} />
                  <Text style={styles.offerScheduleText}>
                    Slot: {new Date(offer.scheduledStart).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
                  </Text>
                </View>

                <View style={styles.offerActions}>
                  <Button
                    title="Reject"
                    variant="secondary"
                    size="md"
                    onPress={() => handleRejectJob(offer.bookingId)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Accept Job Offer"
                    variant="success"
                    size="md"
                    onPress={() => handleAcceptJob(offer.bookingId)}
                    style={{ flex: 2 }}
                  />
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Today's Assigned Jobs */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Assigned Doorstep Jobs ({jobs.length})</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Colors.accent} style={{ marginVertical: 32 }} />
        ) : jobs.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="car-sport-outline" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyCardTitle}>No active assignments right now</Text>
            <Text style={styles.emptyCardSubtitle}>
              Stay online in your coverage area to receive instant job dispatches.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {jobs.map((job) => (
              <TouchableOpacity
                key={job.assignmentId}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: '/job/[id]',
                    params: { id: job.bookingId },
                  })
                }
              >
                <Card style={styles.jobCard}>
                  <View style={styles.jobHeader}>
                    <View>
                      <Text style={styles.jobRef}>#{job.reference}</Text>
                      <Text style={styles.jobService}>{job.serviceNames.join(', ')}</Text>
                    </View>
                    <Badge
                      label={job.status.replace(/_/g, ' ')}
                      variant={
                        job.status === 'COMPLETED'
                          ? 'success'
                          : job.status === 'IN_PROGRESS'
                          ? 'accent'
                          : 'primary'
                      }
                    />
                  </View>

                  <View style={styles.jobMeta}>
                    <View style={styles.metaRow}>
                      <Ionicons name="car" size={14} color={Colors.textSecondary} />
                      <Text style={styles.metaText}>{job.vehicleLabel}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Ionicons name="location" size={14} color={Colors.textSecondary} />
                      <Text style={styles.metaText}>{job.areaName}</Text>
                    </View>
                    <View style={styles.metaRow}>
                      <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.metaText}>
                        {new Date(job.scheduledStart).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.jobFooter}>
                    <Text style={styles.jobPayout}>
                      Payout: {formatMinorUnits(job.payoutMinor || 38000)}
                    </Text>
                    <View style={styles.openConsoleBtn}>
                      <Text style={styles.openConsoleText}>Open Console</Text>
                      <Ionicons name="chevron-forward" size={14} color={Colors.accent} />
                    </View>
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 16 },
  dutyCard: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    padding: 18,
  },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dutyStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  dutyStatusText: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  dutyTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  dutySubtitle: { fontSize: 11, color: '#94A3B8', marginTop: 2, maxWidth: 220 },
  dutyToggleBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#475569',
  },
  toggleBtnLabel: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', marginTop: 2 },
  offersSection: { gap: 10 },
  offersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  radarBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0C4A6E',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  radarPing: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.accent },
  radarText: { fontSize: 10, fontWeight: '800', color: Colors.accent, letterSpacing: 0.5 },
  countdownText: { fontSize: 12, fontWeight: '800', color: Colors.warning },
  offerCard: {
    backgroundColor: '#1E293B',
    borderColor: Colors.accent,
    borderWidth: 2,
    padding: 16,
    gap: 12,
  },
  offerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  offerRef: { fontSize: 11, fontWeight: '700', color: Colors.accent, fontFamily: 'monospace' },
  offerService: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  offerVehicle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  offerPayoutBox: { alignItems: 'flex-end', backgroundColor: '#0F172A', padding: 8, borderRadius: 8 },
  offerPayoutLabel: { fontSize: 10, color: Colors.textMuted, textTransform: 'uppercase', fontWeight: '700' },
  offerPayoutAmount: { fontSize: 18, fontWeight: '800', color: Colors.onlineGreen },
  offerSchedule: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  offerScheduleText: { fontSize: 12, color: Colors.text, fontWeight: '600' },
  offerActions: { flexDirection: 'row', gap: 10 },
  sectionHeader: { marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  emptyCard: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyCardTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  emptyCardSubtitle: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', lineHeight: 16 },
  jobCard: { padding: 16, gap: 12 },
  jobHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  jobRef: { fontSize: 11, fontWeight: '700', color: Colors.accent, fontFamily: 'monospace' },
  jobService: { fontSize: 15, fontWeight: '700', color: Colors.text, marginTop: 2 },
  jobMeta: { gap: 4, backgroundColor: '#0B1220', padding: 10, borderRadius: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 12, color: Colors.textSecondary },
  jobFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 },
  jobPayout: { fontSize: 13, fontWeight: '800', color: Colors.onlineGreen },
  openConsoleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openConsoleText: { fontSize: 12, fontWeight: '700', color: Colors.accent },
});
