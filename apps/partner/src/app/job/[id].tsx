import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import {
  AssignmentStatus,
  BookingStatus,
  PartnerJobDetail,
} from '@autowra/shared-types';
import { usePartnerAuth } from '../../lib/auth-context';
import { api, getErrorMessage, resolveMediaUrl } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const SANDBOX_SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+8WcAAAAASUVORK5CYII=';

const ISSUE_REASONS: Array<{
  value:
    | 'CUSTOMER_UNAVAILABLE'
    | 'VEHICLE_NOT_ACCESSIBLE'
    | 'ADDRESS_NOT_FOUND'
    | 'UNSAFE_CONDITION'
    | 'OTHER';
  label: string;
}> = [
  { value: 'CUSTOMER_UNAVAILABLE', label: 'Customer Unavailable' },
  { value: 'VEHICLE_NOT_ACCESSIBLE', label: 'Vehicle Not Accessible' },
  { value: 'ADDRESS_NOT_FOUND', label: 'Address Could Not Be Found' },
  { value: 'UNSAFE_CONDITION', label: 'Unsafe Working Condition' },
  { value: 'OTHER', label: 'Other Issue' },
];

function formatINR(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function PartnerJobConsoleScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, isLoading: authLoading } = usePartnerAuth();

  const [job, setJob] = useState<PartnerJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [photoUploading, setPhotoUploading] = useState<'BEFORE' | 'AFTER' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueReason, setIssueReason] =
    useState<(typeof ISSUE_REASONS)[number]['value']>('CUSTOMER_UNAVAILABLE');
  const [issueNote, setIssueNote] = useState('');

  const loadJob = useCallback(async () => {
    if (!user || !id) return;
    setErrorMsg(null);
    try {
      const detail = await api.getPartnerJob(id);
      setJob(detail);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to load job details.'));
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useFocusEffect(
    useCallback(() => {
      void loadJob();
    }, [loadJob]),
  );

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const readCoordsIfPermitted = async () => {
    if (Platform.OS === 'web') return undefined;
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return undefined;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
    } catch {
      return undefined;
    }
  };

  const handleAccept = async () => {
    if (!job) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyAction(true);
    try {
      const updated = await api.acceptPartnerJob(job.assignmentId, {});
      setJob(updated);
      setSuccessMsg('Job accepted! Customer address & contact unlocked.');
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to accept offer.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleReject = async () => {
    if (!job) return;
    setErrorMsg(null);
    setBusyAction(true);
    try {
      await api.rejectPartnerJob(job.assignmentId, {
        note: 'Declined by specialist',
      });
      router.replace('/(tabs)');
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to reject offer.'));
      setBusyAction(false);
    }
  };

  const handleTransition = async (
    nextStatus: 'TRAVELLING' | 'ARRIVED' | 'IN_PROGRESS' | 'COMPLETED',
  ) => {
    if (!job) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (nextStatus === BookingStatus.COMPLETED) {
      const hasBefore = job.photos.some((p) => p.kind === 'BEFORE');
      const hasAfter = job.photos.some((p) => p.kind === 'AFTER');
      if (!hasBefore || !hasAfter) {
        setErrorMsg('Upload at least one BEFORE and one AFTER wash photo before completing.');
        return;
      }
    }

    setBusyAction(true);
    try {
      const location = await readCoordsIfPermitted();
      const updated = await api.updatePartnerJobStatus(job.assignmentId, {
        status: nextStatus,
        ...(location ? { location } : {}),
      });
      setJob(updated);
      setSuccessMsg(`Status updated to ${nextStatus.replace(/_/g, ' ')}.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to update job status.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleUploadPhoto = async (
    kind: 'BEFORE' | 'AFTER',
    source: 'camera' | 'library' | 'sample',
  ) => {
    if (!job) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (source === 'sample') {
      setPhotoUploading(kind);
      try {
        const updated = await api.uploadPartnerJobPhoto(job.assignmentId, {
          kind,
          contentBase64: SANDBOX_SAMPLE_PNG_BASE64,
          contentType: 'image/png',
          fileName: `sandbox-${kind.toLowerCase()}.png`,
        });
        setJob(updated);
        setSuccessMsg(`${kind} sample photo uploaded.`);
      } catch (err) {
        setErrorMsg(getErrorMessage(err, 'Photo upload failed.'));
      } finally {
        setPhotoUploading(null);
      }
      return;
    }

    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg('Camera permission is required to capture inspection photos.');
          return;
        }
      } else if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg('Media library permission is required to select photos.');
          return;
        }
      }

      const pickerResult =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              base64: true,
              quality: 0.7,
            });

      if (pickerResult.canceled || !pickerResult.assets[0]) return;
      const asset = pickerResult.assets[0];
      if (!asset.base64) {
        setErrorMsg('Selected image did not contain uploadable bytes.');
        return;
      }

      const mime = asset.mimeType || 'image/jpeg';
      setPhotoUploading(kind);
      const updated = await api.uploadPartnerJobPhoto(job.assignmentId, {
        kind,
        contentBase64: asset.base64,
        contentType: mime,
        fileName: asset.fileName || `${kind.toLowerCase()}.jpg`,
      });
      setJob(updated);
      setSuccessMsg(`${kind} wash photo uploaded.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Photo upload failed.'));
    } finally {
      setPhotoUploading(null);
    }
  };

  const formatAddressLine = (addr: PartnerJobDetail['exactAddress']) =>
    [addr.line1, addr.line2, addr.landmark, addr.city, addr.state, addr.postalCode]
      .filter(Boolean)
      .join(', ');

  const handleOpenNavigation = () => {
    if (!job) return;
    const addr = job.exactAddress;
    const dest =
      addr?.latitude != null && addr?.longitude != null
        ? `${addr.latitude},${addr.longitude}`
        : encodeURIComponent(formatAddressLine(addr) || job.approximateAddress);
    const url = `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
    void Linking.openURL(url);
  };

  const handleSubmitIssue = async () => {
    if (!job) return;
    setErrorMsg(null);
    setBusyAction(true);
    try {
      const updated = await api.reportPartnerJobIssue(job.assignmentId, {
        reason: issueReason,
        note: issueNote.trim() ? issueNote.trim() : undefined,
      });
      setJob(updated);
      setIssueModalOpen(false);
      setIssueNote('');
      setSuccessMsg('Issue ticket logged with Operations & Customer.');
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Could not report issue.'));
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </SafeAreaView>
    );
  }

  if (!job) {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <Text style={styles.errorText}>{errorMsg || 'Job not found.'}</Text>
        <Button title="Retry" onPress={() => void loadJob()} style={{ marginTop: 12 }} />
      </SafeAreaView>
    );
  }

  const isOffer = job.assignmentStatus === AssignmentStatus.OFFERED;
  const isAccepted = job.assignmentStatus === AssignmentStatus.ACCEPTED;
  const beforePhotos = job.photos.filter((p) => p.kind === 'BEFORE');
  const afterPhotos = job.photos.filter((p) => p.kind === 'AFTER');
  const isTerminal =
    job.status === BookingStatus.COMPLETED ||
    job.status === BookingStatus.CANCELLED ||
    job.assignmentStatus === AssignmentStatus.REJECTED ||
    job.assignmentStatus === AssignmentStatus.TIMED_OUT;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {errorMsg ? (
          <View style={styles.alertDanger}>
            <Ionicons name="alert-circle" size={18} color="#FCA5A5" />
            <Text style={styles.alertDangerText}>{errorMsg}</Text>
          </View>
        ) : null}

        {successMsg ? (
          <View style={styles.alertSuccess}>
            <Ionicons name="checkmark-circle" size={18} color="#6EE7B7" />
            <Text style={styles.alertSuccessText}>{successMsg}</Text>
          </View>
        ) : null}

        {/* Job Header Card */}
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.refText}>{job.reference}</Text>
            <Badge
              label={job.status.replace(/_/g, ' ')}
              variant={job.status === BookingStatus.COMPLETED ? 'success' : 'accent'}
            />
          </View>
          <Text style={styles.titleText}>{job.serviceNames.join(' + ')}</Text>
          <Text style={styles.metaText}>
            {new Date(job.scheduledStart).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </Text>
          {job.vehicle ? (
            <View style={styles.infoLine}>
              <Ionicons name="car-sport-outline" size={16} color={Colors.accent} />
              <Text style={styles.infoText}>
                {job.vehicle.make} {job.vehicle.model} ({job.vehicle.size}) ·{' '}
                {job.vehicle.registrationNumber}
              </Text>
            </View>
          ) : (
            <View style={styles.infoLine}>
              <Ionicons name="car-outline" size={16} color={Colors.accent} />
              <Text style={styles.infoText}>{job.vehicleLabel}</Text>
            </View>
          )}
        </Card>

        {/* Offer Actions */}
        {isOffer ? (
          <Card style={styles.offerBox}>
            <Text style={styles.sectionTitle}>Respond to Dispatch Offer</Text>
            <Text style={styles.metaText}>
              Accepting locks the booking and reveals exact doorstep location & customer contact.
            </Text>
            <View style={styles.btnRow}>
              <Button
                title="Decline"
                variant="outline"
                loading={busyAction}
                onPress={() => void handleReject()}
                style={{ flex: 1 }}
              />
              <Button
                title="Accept Job"
                variant="success"
                loading={busyAction}
                onPress={() => void handleAccept()}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        ) : null}

        {/* Customer & Navigation Card */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Customer & Doorstep Address</Text>
          {job.customerName ? (
            <Text style={styles.customerName}>{job.customerName}</Text>
          ) : null}
          <Text style={styles.addressBody}>
            {isOffer
              ? `${job.areaName} · ${job.approximateAddress} (exact flat unlocked after accept)`
              : formatAddressLine(job.exactAddress)}
          </Text>
          {job.exactAddress.landmark ? (
            <Text style={styles.metaText}>Landmark: {job.exactAddress.landmark}</Text>
          ) : null}
          {job.addressInstructions ? (
            <View style={styles.noteBox}>
              <Text style={styles.noteTitle}>Instructions</Text>
              <Text style={styles.noteBody}>{job.addressInstructions}</Text>
            </View>
          ) : null}

          {!isOffer ? (
            <View style={styles.btnRow}>
              <Button
                title="Navigate"
                variant="primary"
                size="sm"
                icon={<Ionicons name="navigate" size={15} color="#FFF" />}
                onPress={handleOpenNavigation}
                style={{ flex: 1 }}
              />
              {job.customerPhone ? (
                <Button
                  title="Call Customer"
                  variant="secondary"
                  size="sm"
                  icon={<Ionicons name="call" size={15} color="#FFF" />}
                  onPress={() => void Linking.openURL(`tel:${job.customerPhone}`)}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          ) : null}
        </Card>

        {/* Job Step Execution Console */}
        {isAccepted && !isTerminal ? (
          <Card style={styles.actionCard}>
            <Text style={styles.sectionTitle}>Live Execution Step</Text>
            {job.status === BookingStatus.PARTNER_ACCEPTED ? (
              <Button
                title="Mark On the Way (Travelling)"
                variant="primary"
                size="lg"
                loading={busyAction}
                onPress={() => void handleTransition('TRAVELLING')}
              />
            ) : null}
            {job.status === BookingStatus.TRAVELLING ? (
              <Button
                title="Mark Arrived at Customer Location"
                variant="primary"
                size="lg"
                loading={busyAction}
                onPress={() => void handleTransition('ARRIVED')}
              />
            ) : null}
            {job.status === BookingStatus.ARRIVED ? (
              <Button
                title="Start Wash Service"
                variant="success"
                size="lg"
                loading={busyAction}
                onPress={() => void handleTransition('IN_PROGRESS')}
              />
            ) : null}
            {job.status === BookingStatus.IN_PROGRESS ? (
              <Button
                title="Complete Wash Service"
                variant="success"
                size="lg"
                loading={busyAction}
                onPress={() => void handleTransition('COMPLETED')}
              />
            ) : null}
          </Card>
        ) : null}

        {/* Before & After Photos */}
        {!isOffer ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Before & After Quality Photos</Text>
            <Text style={styles.metaText}>
              Both BEFORE and AFTER photographs are required before completing the booking.
            </Text>

            {(['BEFORE', 'AFTER'] as const).map((kind) => {
              const list = kind === 'BEFORE' ? beforePhotos : afterPhotos;
              const isUploading = photoUploading === kind;
              return (
                <View key={kind} style={styles.photoSection}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.photoTitle}>
                      {kind} Photos ({list.length})
                    </Text>
                    {!isTerminal && isAccepted ? (
                      <View style={styles.photoButtons}>
                        {Platform.OS !== 'web' ? (
                          <Button
                            title="Camera"
                            size="sm"
                            variant="outline"
                            loading={isUploading}
                            onPress={() => void handleUploadPhoto(kind, 'camera')}
                          />
                        ) : null}
                        <Button
                          title="Gallery"
                          size="sm"
                          loading={isUploading}
                          onPress={() => void handleUploadPhoto(kind, 'library')}
                        />
                        <TouchableOpacity
                          disabled={isUploading}
                          onPress={() => void handleUploadPhoto(kind, 'sample')}
                          style={styles.samplePill}
                        >
                          <Text style={styles.samplePillText}>Sample</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>

                  {list.length > 0 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.thumbRow}>
                        {list.map((photo) => {
                          const uri = resolveMediaUrl(photo.url);
                          return uri ? (
                            <Image key={photo.id} source={{ uri }} style={styles.photoThumb} />
                          ) : null;
                        })}
                      </View>
                    </ScrollView>
                  ) : (
                    <Text style={styles.mutedTiny}>No {kind.toLowerCase()} photos uploaded yet.</Text>
                  )}
                </View>
              );
            })}
          </Card>
        ) : null}

        {/* Payout Breakdown */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Job Payout Breakdown</Text>
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>Gross Service Amount</Text>
            <Text style={styles.kvValue}>{formatINR(job.payoutBreakdown.grossMinor)}</Text>
          </View>
          <View style={styles.kvRow}>
            <Text style={styles.kvLabel}>
              Platform Commission ({job.payoutBreakdown.commissionPercent}%)
            </Text>
            <Text style={[styles.kvValue, { color: Colors.danger }]}>
              -{formatINR(job.payoutBreakdown.commissionMinor)}
            </Text>
          </View>
          {job.payoutBreakdown.incentiveMinor > 0 ? (
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Incentive</Text>
              <Text style={[styles.kvValue, { color: Colors.success }]}>
                +{formatINR(job.payoutBreakdown.incentiveMinor)}
              </Text>
            </View>
          ) : null}
          <View style={[styles.kvRow, styles.kvTotal]}>
            <Text style={styles.totalLabel}>Net Specialist Earning</Text>
            <Text style={styles.totalValue}>{formatINR(job.payoutBreakdown.netMinor)}</Text>
          </View>
        </Card>

        {/* Line Items */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Service Checklist ({job.items.length})</Text>
          {job.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.serviceName}</Text>
                {item.addons.length > 0 ? (
                  <Text style={styles.metaText}>
                    Add-ons: {item.addons.map((a) => a.name).join(', ')}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.kvValue}>{formatINR(item.totalMinor)}</Text>
            </View>
          ))}
        </Card>

        {/* Issue Report */}
        {job.issueReport ? (
          <Card style={[styles.card, { borderColor: Colors.warning }]}>
            <Text style={styles.sectionTitle}>Reported Issue</Text>
            <Text style={styles.metaText}>
              {job.issueReport.reason.replace(/_/g, ' ')} ·{' '}
              {new Date(job.issueReport.reportedAt).toLocaleString('en-IN')}
            </Text>
          </Card>
        ) : !isTerminal ? (
          <Button
            title="Report Doorstep Issue"
            variant="danger"
            onPress={() => setIssueModalOpen(true)}
          />
        ) : null}
      </ScrollView>

      {/* Issue Modal */}
      <Modal
        visible={issueModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIssueModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Report Service Issue</Text>
              <TouchableOpacity onPress={() => setIssueModalOpen(false)}>
                <Ionicons name="close" size={22} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8, marginVertical: 12 }}>
              {ISSUE_REASONS.map((opt) => {
                const selected = issueReason === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setIssueReason(opt.value)}
                    style={[styles.reasonOpt, selected && styles.reasonOptActive]}
                  >
                    <Text style={styles.reasonText}>{opt.label}</Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={18} color={Colors.accent} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>

            <Input
              label="Notes for Operations (Optional)"
              value={issueNote}
              onChangeText={setIssueNote}
              placeholder="Explain what happened at the doorstep..."
              multiline
            />

            <Button
              title="Submit Issue Report"
              variant="danger"
              loading={busyAction}
              onPress={() => void handleSubmitIssue()}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 24,
  },
  scrollContent: { padding: 16, paddingBottom: 48, gap: 14 },
  errorText: { color: Colors.danger, fontSize: 14, textAlign: 'center' },
  alertDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 12,
    padding: 12,
  },
  alertDangerText: { flex: 1, color: '#FECACA', fontSize: 12, fontWeight: '600' },
  alertSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.success,
    borderRadius: 12,
    padding: 12,
  },
  alertSuccessText: { flex: 1, color: '#A7F3D0', fontSize: 12, fontWeight: '600' },
  card: { gap: 8 },
  offerBox: { borderColor: Colors.warning, borderWidth: 1.5, gap: 10 },
  actionCard: { borderColor: Colors.accent, borderWidth: 1.5, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refText: { fontSize: 13, fontWeight: '800', color: Colors.accent },
  titleText: { fontSize: 18, fontWeight: '800', color: Colors.text },
  metaText: { fontSize: 12, color: Colors.textSecondary },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  infoText: { fontSize: 13, color: Colors.text, fontWeight: '600' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: Colors.text },
  customerName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  addressBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  noteBox: {
    backgroundColor: '#0B1220',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  noteTitle: { fontSize: 11, fontWeight: '800', color: Colors.warning },
  noteBody: { fontSize: 12, color: Colors.text, marginTop: 2 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  photoSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 8,
  },
  photoTitle: { fontSize: 13, fontWeight: '700', color: Colors.text },
  photoButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  samplePill: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  samplePillText: { fontSize: 11, color: Colors.accent, fontWeight: '700' },
  thumbRow: { flexDirection: 'row', gap: 8 },
  photoThumb: {
    width: 78,
    height: 78,
    borderRadius: 10,
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mutedTiny: { fontSize: 11, color: Colors.textMuted },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kvLabel: { fontSize: 13, color: Colors.textSecondary },
  kvValue: { fontSize: 13, fontWeight: '700', color: Colors.text },
  kvTotal: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8, marginTop: 4 },
  totalLabel: { fontSize: 14, fontWeight: '800', color: Colors.text },
  totalValue: { fontSize: 17, fontWeight: '800', color: Colors.success },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  itemTitle: { fontSize: 13, fontWeight: '700', color: Colors.text },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.8)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  reasonOpt: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reasonOptActive: { borderColor: Colors.accent, backgroundColor: '#10213A' },
  reasonText: { fontSize: 13, color: Colors.text, fontWeight: '600' },
});
