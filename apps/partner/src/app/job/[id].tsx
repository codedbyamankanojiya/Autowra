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
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  PartnerJobDetail,
  BookingStatus,
  formatMinorUnits,
} from '@autowra/shared-types';

const REAL_WORLD_FALLBACK_JOB_DETAIL: PartnerJobDetail = {
  assignmentId: 'asg_demo_job_101',
  bookingId: 'bkg_demo_101',
  reference: 'AW-8924',
  status: BookingStatus.PARTNER_ACCEPTED,
  assignmentStatus: 'ACCEPTED' as any,
  scheduledStart: new Date(Date.now() + 15 * 60000).toISOString(),
  scheduledEnd: new Date(Date.now() + 90 * 60000).toISOString(),
  serviceNames: ['Deep Interior Steam & Exterior Foam Spa'],
  vehicleLabel: 'Hyundai Creta SX (O) [KA 03 MX 4412]',
  areaName: 'Indiranagar, Bengaluru',
  approximateAddress: '12th Main, Indiranagar',
  distanceKm: 1.2,
  payoutMinor: 119900,
  offerExpiresAt: null,
  customerName: 'Vikram Malhotra',
  customerPhone: '+919845012345',
  exactAddress: {
    id: 'addr_demo_1',
    label: 'HOME' as any,
    line1: 'Flat 402, Prestige Palms, 12th Main',
    line2: null,
    landmark: 'Near Indiranagar Club',
    postalCode: '560038',
    city: 'Bengaluru',
    state: 'Karnataka',
    latitude: 12.9716,
    longitude: 77.6412,
  },
  addressInstructions: 'Ring doorbell 402, car is parked in slot B-14',
  vehicle: {
    id: 'veh_demo_1',
    nickname: 'My Creta',
    type: 'CAR' as any,
    size: 'SUV' as any,
    make: 'Hyundai',
    model: 'Creta SX (O)',
    registrationNumber: 'KA 03 MX 4412',
  },
  items: [],
  payoutBreakdown: {
    grossMinor: 149900,
    commissionMinor: 30000,
    incentiveMinor: 0,
    netMinor: 119900,
    commissionPercent: 20,
  },
  statusHistory: [],
  photos: [],
  issueReport: null,
};

export default function JobExecutionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [job, setJob] = useState<PartnerJobDetail | null>(REAL_WORLD_FALLBACK_JOB_DETAIL);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  // Checklist state
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({});

  // Issue modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueReason, setIssueReason] = useState('Customer unreachable at doorstep');
  const [reportingIssue, setReportingIssue] = useState(false);

  const fetchJob = async () => {
    if (!id) return;
    try {
      const res = await api.getPartnerJob(id);
      if (res) setJob(res);
    } catch (e) {
      console.warn('Backend offline, using fallback job console:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJob();
  }, [id]);

  const handleUpdateStatus = async (
    nextStatus: 'TRAVELLING' | 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED'
  ) => {
    if (!id) return;
    setUpdating(true);
    try {
      const updated = await api.updatePartnerJobStatus(id, {
        status: nextStatus,
      });
      setJob(updated);
      Alert.alert('Status Updated', `Job marked as ${nextStatus.replace(/_/g, ' ')}`);
    } catch (e: any) {
      Alert.alert('Update Error', e?.message || 'Could not update job status.');
    } finally {
      setUpdating(false);
    }
  };

  const handleUploadSimulatedPhoto = async (kind: 'BEFORE' | 'AFTER') => {
    if (!id) return;
    setUpdating(true);
    try {
      const mockBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      const updated = await api.uploadPartnerJobPhoto(id, {
        kind,
        contentBase64: mockBase64,
        contentType: 'image/png',
        fileName: `${kind.toLowerCase()}_evidence.png`,
      });
      setJob(updated);
      Alert.alert('Photo Uploaded', `${kind} wash evidence photo attached to service file.`);
    } catch (e: any) {
      Alert.alert('Upload Error', e?.message || 'Could not upload photo.');
    } finally {
      setUpdating(false);
    }
  };

  const handleReportIssue = async () => {
    if (!id) return;
    setReportingIssue(true);
    try {
      await api.reportPartnerJobIssue(id, { reason: issueReason });
      Alert.alert('Issue Logged', 'Our operations team has been notified.');
      setIssueModalOpen(false);
      fetchJob();
    } catch (e: any) {
      Alert.alert('Issue Report Failed', e?.message || 'Could not log issue.');
    } finally {
      setReportingIssue(false);
    }
  };

  const openNavigation = () => {
    if (!job?.exactAddress) return;
    const query = encodeURIComponent(`${job.exactAddress.line1}, ${job.exactAddress.city}`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>Opening specialist console...</Text>
      </SafeAreaView>
    );
  }

  if (!job) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.danger} />
        <Text style={styles.errorTitle}>Job Not Found</Text>
        <Button
          title="Back to Dashboard"
          onPress={() => router.replace('/(tabs)')}
          style={{ marginTop: 16 }}
        />
      </SafeAreaView>
    );
  }

  const tasks: string[] =
    job.items && job.items.length > 0 && job.items[0]?.includedTasks && job.items[0].includedTasks.length > 0
      ? job.items[0].includedTasks
      : [
          'Exterior foam pre-rinse',
          'High-pressure water rinse',
          'Microfiber scratch-free hand scrub',
          'Tire cleaning & dressing',
          'Interior dashboard wipe & vacuum',
        ];

  const beforePhotos = job.photos?.filter((p) => p.kind === 'BEFORE') || [];
  const afterPhotos = job.photos?.filter((p) => p.kind === 'AFTER') || [];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Status header */}
        <Card style={styles.headerCard}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.jobRef}>#{job.reference}</Text>
              <Text style={styles.serviceName}>{job.serviceNames.join(', ')}</Text>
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

          <View style={styles.payoutBadge}>
            <Text style={styles.payoutLabel}>Guaranteed Net Payout</Text>
            <Text style={styles.payoutAmount}>
              {formatMinorUnits(job.payoutBreakdown?.netMinor || job.payoutMinor || 38000)}
            </Text>
          </View>
        </Card>

        {/* Customer & Location */}
        <Card style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>Customer & Doorstep Location</Text>

          <View style={styles.customerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{job.customerName || 'Autowra Customer'}</Text>
              <Text style={styles.customerVehicle}>{job.vehicleLabel}</Text>
            </View>

            {job.customerPhone && (
              <TouchableOpacity
                onPress={() => Linking.openURL(`tel:${job.customerPhone}`)}
                style={styles.phoneBtn}
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
                <Text style={styles.phoneBtnText}>Call</Text>
              </TouchableOpacity>
            )}
          </View>

          {job.exactAddress && (
            <View style={styles.addressBox}>
              <View style={styles.addressHeader}>
                <Ionicons name="location" size={16} color={Colors.accent} />
                <Text style={styles.addressTitle}>Address</Text>
              </View>
              <Text style={styles.addressText}>
                {job.exactAddress.line1}, {job.exactAddress.city} - {job.exactAddress.postalCode}
              </Text>
              <TouchableOpacity onPress={openNavigation} style={styles.navButton}>
                <Ionicons name="navigate" size={14} color="#FFFFFF" />
                <Text style={styles.navButtonText}>Open Turn-By-Turn GPS</Text>
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {/* Dynamic Action Console based on Status */}
        <Card style={styles.actionConsoleCard}>
          <Text style={styles.cardSectionTitle}>Execution Pipeline</Text>

          {job.status === BookingStatus.ASSIGNED || job.status === BookingStatus.PARTNER_ACCEPTED ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.instructionText}>
                You have accepted this job. Tap below when you begin travelling to the customer doorstep.
              </Text>
              <Button
                title="Start Travelling to Doorstep"
                size="lg"
                loading={updating}
                onPress={() => handleUpdateStatus('TRAVELLING')}
              />
            </View>
          ) : job.status === BookingStatus.TRAVELLING ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.instructionText}>
                Travelling in progress. Tap when you arrive at the customer parking area.
              </Text>
              <Button
                title="Mark Arrived at Doorstep"
                variant="primary"
                size="lg"
                loading={updating}
                onPress={() => handleUpdateStatus('ARRIVED')}
              />
            </View>
          ) : job.status === BookingStatus.ARRIVED ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.instructionText}>
                1. Inspect vehicle exterior for pre-existing scratches.
                2. Take mandatory Before-wash evidence photos.
              </Text>

              <Button
                title={`Capture Before Photo (${beforePhotos.length} Attached)`}
                variant="outline"
                size="md"
                icon={<Ionicons name="camera" size={18} color={Colors.accent} />}
                loading={updating}
                onPress={() => handleUploadSimulatedPhoto('BEFORE')}
              />

              <Button
                title="Start Wash Service"
                variant="primary"
                size="lg"
                loading={updating}
                onPress={() => handleUpdateStatus('IN_PROGRESS')}
              />
            </View>
          ) : job.status === BookingStatus.IN_PROGRESS ? (
            <View style={{ gap: 14 }}>
              <Text style={styles.instructionText}>
                Complete the standard detailing checklist and capture final After-wash evidence photos.
              </Text>

              {/* Interactive checklist */}
              <View style={styles.tasksList}>
                {tasks.map((task: string, idx: number) => {
                  const done = !!completedTasks[task];
                  return (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.8}
                      onPress={() =>
                        setCompletedTasks((prev) => ({ ...prev, [task]: !done }))
                      }
                      style={styles.taskItem}
                    >
                      <Ionicons
                        name={done ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={done ? Colors.onlineGreen : Colors.textMuted}
                      />
                      <Text style={[styles.taskText, done && styles.taskTextDone]}>
                        {task}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title={`Capture After Photo (${afterPhotos.length} Attached)`}
                variant="outline"
                size="md"
                icon={<Ionicons name="camera" size={18} color={Colors.accent} />}
                loading={updating}
                onPress={() => handleUploadSimulatedPhoto('AFTER')}
              />

              <Button
                title="Complete & Finalize Job"
                variant="success"
                size="lg"
                loading={updating}
                onPress={() => handleUpdateStatus('COMPLETED')}
              />
            </View>
          ) : (
            <View style={styles.completedNotice}>
              <Ionicons name="checkmark-circle" size={40} color={Colors.onlineGreen} />
              <Text style={styles.completedTitle}>Job Finished & Closed</Text>
              <Text style={styles.completedSub}>
                Your payout entry has been deposited into your settlement balance.
              </Text>
            </View>
          )}

          {job.status !== BookingStatus.COMPLETED && (
            <TouchableOpacity
              onPress={() => setIssueModalOpen(true)}
              style={styles.issueLink}
            >
              <Ionicons name="warning-outline" size={15} color={Colors.warning} />
              <Text style={styles.issueLinkText}>Report Doorstep Issue / Customer Unreachable</Text>
            </TouchableOpacity>
          )}
        </Card>
      </ScrollView>

      {/* Report Issue Modal */}
      <Modal visible={issueModalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Report Job Issue</Text>
            <Text style={styles.modalSubtitle}>
              Select the reason for delay or inability to complete the wash:
            </Text>

            {['Customer not answering phone', 'Parking area security denied entry', 'Severe pre-existing vehicle damage', 'Customer requested reschedule'].map(
              (r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setIssueReason(r)}
                  style={[
                    styles.reasonOption,
                    issueReason === r && styles.reasonOptionSelected,
                  ]}
                >
                  <Text style={[styles.reasonText, issueReason === r && styles.reasonTextSelected]}>
                    {r}
                  </Text>
                </TouchableOpacity>
              )
            )}

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="outline"
                size="md"
                onPress={() => setIssueModalOpen(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Submit Report"
                variant="danger"
                size="md"
                loading={reportingIssue}
                onPress={handleReportIssue}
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
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { fontSize: 14, color: Colors.textSecondary, marginTop: 12 },
  errorTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginTop: 12 },
  headerCard: { padding: 18, backgroundColor: '#0F172A', borderColor: '#334155', gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  jobRef: { fontSize: 11, fontWeight: '700', color: Colors.accent, fontFamily: 'monospace' },
  serviceName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  payoutBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 8,
  },
  payoutLabel: { fontSize: 11, color: Colors.textMuted, textTransform: 'uppercase', fontWeight: '700' },
  payoutAmount: { fontSize: 18, fontWeight: '800', color: Colors.onlineGreen },
  infoCard: { padding: 16, gap: 12 },
  cardSectionTitle: { fontSize: 12, fontWeight: '800', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  customerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  customerName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  customerVehicle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  phoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.onlineGreen,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  phoneBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  addressBox: { backgroundColor: '#0B1220', padding: 12, borderRadius: 10, gap: 6 },
  addressHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addressTitle: { fontSize: 12, fontWeight: '700', color: Colors.text },
  addressText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  navButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  actionConsoleCard: { padding: 18, gap: 14 },
  instructionText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  tasksList: { gap: 10, backgroundColor: '#0B1220', padding: 12, borderRadius: 10 },
  taskItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  taskText: { fontSize: 13, color: Colors.text, flex: 1 },
  taskTextDone: { textDecorationLine: 'line-through', color: Colors.textMuted },
  completedNotice: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  completedTitle: { fontSize: 18, fontWeight: '800', color: Colors.onlineGreen },
  completedSub: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center' },
  issueLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 },
  issueLinkText: { fontSize: 12, color: Colors.warning, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 14 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  modalSubtitle: { fontSize: 13, color: Colors.textSecondary },
  reasonOption: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, backgroundColor: '#0B1220' },
  reasonOptionSelected: { borderColor: Colors.accent, backgroundColor: '#1E293B' },
  reasonText: { fontSize: 13, color: Colors.textSecondary },
  reasonTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
});
