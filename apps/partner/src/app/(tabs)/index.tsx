import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import {
  AppNotification,
  AssignmentStatus,
  BookingStatus,
  PartnerEarningsResponse,
  PartnerJobSummary,
  PartnerJobsResponse,
  PartnerStatus,
} from '@autowra/shared-types';
import { ApiClientError } from '@autowra/api-client';
import { usePartnerAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

type JobFilter = 'all' | 'offers' | 'today' | 'upcoming' | 'completed';

const TERMINAL_BOOKING_STATUSES: readonly BookingStatus[] = [
  BookingStatus.COMPLETED,
  BookingStatus.CANCELLED,
  BookingStatus.NO_PARTNER_FOUND,
];

function formatINR(minor: number): string {
  return `₹${(minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function formatSlotWindow(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const day = start.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  const startTime = start.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const endTime = end.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${day} · ${startTime} – ${endTime}`;
}

function formatCountdown(expiresAt: string | null, nowMs: number): string | null {
  if (!expiresAt) return null;
  const diffSec = Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000);
  if (diffSec <= 0) return 'Expired';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function statusBadgeVariant(status: BookingStatus): 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'accent' {
  switch (status) {
    case BookingStatus.COMPLETED:
      return 'success';
    case BookingStatus.IN_PROGRESS:
    case BookingStatus.ARRIVED:
    case BookingStatus.TRAVELLING:
      return 'accent';
    case BookingStatus.PARTNER_ACCEPTED:
    case BookingStatus.ASSIGNED:
      return 'warning';
    case BookingStatus.CANCELLED:
    case BookingStatus.NO_PARTNER_FOUND:
      return 'danger';
    default:
      return 'neutral';
  }
}

export default function PartnerDutyConsole() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading, isOnline, refreshProfile, toggleDuty } =
    usePartnerAuth();

  const [jobsData, setJobsData] = useState<PartnerJobsResponse | null>(null);
  const [earnings, setEarnings] = useState<PartnerEarningsResponse | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifModalOpen, setNotifModalOpen] = useState(false);

  const [filter, setFilter] = useState<JobFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [offerBusyId, setOfferBusyId] = useState<string | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadConsole = useCallback(async (quiet = false) => {
    if (!user) return;
    if (!quiet) setLoading(true);
    setBannerError(null);

    try {
      await refreshProfile();

      const [jobsResult, earningsResult, notifResult] = await Promise.allSettled([
        api.listPartnerJobs({ scope: 'all', page: 1, pageSize: 50 }),
        api.getPartnerEarnings({ page: 1, pageSize: 5 }),
        api.listNotifications({ page: 1, pageSize: 20 }),
      ]);

      if (jobsResult.status === 'fulfilled') {
        setJobsData(jobsResult.value);
      } else {
        const err = jobsResult.reason;
        if (err instanceof ApiClientError && err.statusCode === 404) {
          setJobsData(null);
        } else {
          setBannerError(getErrorMessage(err, 'Unable to load partner jobs.'));
        }
      }

      if (earningsResult.status === 'fulfilled') {
        setEarnings(earningsResult.value);
      } else {
        setEarnings(null);
      }

      if (notifResult.status === 'fulfilled') {
        const items = notifResult.value.items ?? [];
        setNotifications(items);
        setUnreadCount(items.filter((n) => !n.readAt).length);
      }
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Failed refreshing specialist console.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshProfile, user]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        void loadConsole();
      }
    }, [loadConsole, user]),
  );

  // Poll live offers while approved & online
  useEffect(() => {
    if (!user || profile?.status !== PartnerStatus.APPROVED) return;
    const timer = setInterval(() => {
      void loadConsole(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [loadConsole, profile?.status, user]);

  const liveOffers = useMemo(
    () =>
      (jobsData?.jobs ?? []).filter(
        (j) =>
          j.assignmentStatus === AssignmentStatus.OFFERED &&
          !TERMINAL_BOOKING_STATUSES.includes(j.status),
      ),
    [jobsData],
  );

  // Tick countdown clock while any live offer is visible
  useEffect(() => {
    if (liveOffers.length === 0) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [liveOffers.length]);

  const captureCurrentCoords = useCallback(async () => {
    if (Platform.OS === 'web') return null;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsNotice('Location permission denied; distance updates paused.');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
    } catch {
      return null;
    }
  }, []);

  const handleToggleDuty = async () => {
    setBannerError(null);
    setGpsNotice(null);

    if (!profile) {
      router.push('/onboarding/kyc');
      return;
    }
    if (profile.status !== PartnerStatus.APPROVED) {
      setBannerError(
        profile.status === PartnerStatus.PENDING_VERIFICATION
          ? 'Your KYC is under review. You can go online once approved.'
          : 'Complete and get your KYC approved before going online.',
      );
      return;
    }

    setDutyBusy(true);
    const goingOnline = !isOnline;
    try {
      if (goingOnline) {
        const coords = await captureCurrentCoords();
        if (coords) {
          const updated = await api.setPartnerDutyStatus({
            isOnline: true,
            location: coords,
          });
          setGpsNotice(
            `GPS synced (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`,
          );
          await refreshProfile();
          if (updated.isOnline) {
            await loadConsole(true);
          }
          setDutyBusy(false);
          return;
        }
      }

      const res = await toggleDuty();
      if (res.error) {
        setBannerError(res.error);
      } else {
        await loadConsole(true);
      }
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Unable to update duty status.'));
    } finally {
      setDutyBusy(false);
    }
  };

  const handleSyncGps = async () => {
    setGpsNotice(null);
    setBannerError(null);
    const coords = await captureCurrentCoords();
    if (!coords) {
      setGpsNotice('GPS unavailable in this environment.');
      return;
    }
    try {
      await api.pushPartnerLocation(coords);
      setGpsNotice(`Location pushed at ${new Date().toLocaleTimeString('en-IN')}`);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Unable to update GPS location.'));
    }
  };

  const handleAcceptOffer = async (job: PartnerJobSummary) => {
    setBannerError(null);
    setOfferBusyId(job.assignmentId);
    try {
      await api.acceptPartnerJob(job.assignmentId, {});
      await loadConsole(true);
      router.push(`/job/${job.assignmentId}`);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Could not accept this job offer.'));
      await loadConsole(true);
    } finally {
      setOfferBusyId(null);
    }
  };

  const handleRejectOffer = async (job: PartnerJobSummary) => {
    setBannerError(null);
    setOfferBusyId(job.assignmentId);
    try {
      await api.rejectPartnerJob(job.assignmentId, {
        note: 'Declined from partner console',
      });
      await loadConsole(true);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Could not reject this offer.'));
    } finally {
      setOfferBusyId(null);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
      setUnreadCount(0);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Unable to mark notifications read.'));
    }
  };

  const filteredJobs = useMemo(() => {
    const all = jobsData?.jobs ?? [];
    const nonOfferJobs = all.filter(
      (j) => j.assignmentStatus !== AssignmentStatus.OFFERED,
    );
    const now = new Date();
    const todayDateStr = now.toDateString();

    switch (filter) {
      case 'offers':
        return liveOffers;
      case 'today':
        return all.filter(
          (j) =>
            new Date(j.scheduledStart).toDateString() === todayDateStr &&
            !TERMINAL_BOOKING_STATUSES.includes(j.status),
        );
      case 'upcoming':
        return nonOfferJobs.filter(
          (j) =>
            j.assignmentStatus === AssignmentStatus.ACCEPTED &&
            !TERMINAL_BOOKING_STATUSES.includes(j.status),
        );
      case 'completed':
        return nonOfferJobs.filter((j) => j.status === BookingStatus.COMPLETED);
      default:
        return nonOfferJobs;
    }
  }, [filter, jobsData?.jobs, liveOffers]);

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (authLoading && !user) {
    return (
      <SafeAreaView style={styles.centered} edges={['top', 'bottom']}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </SafeAreaView>
    );
  }

  const isApproved = profile?.status === PartnerStatus.APPROVED;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadConsole(true);
            }}
            tintColor={Colors.accent}
          />
        }
      >
        {/* Header Bar */}
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>
              {profile?.fullName || user?.name || 'Autowra Specialist'}
            </Text>
            <Text style={styles.subGreeting}>
              {profile
                ? `${profile.serviceAreaNames.join(', ') || 'No areas assigned'} · ★ ${profile.rating.toFixed(1)}`
                : 'Complete registration to receive doorstep jobs'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setNotifModalOpen(true)}
            style={styles.bellBtn}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color={Colors.text} />
            {unreadCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {bannerError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#FCA5A5" />
            <Text style={styles.errorBannerText}>{bannerError}</Text>
            <TouchableOpacity onPress={() => void loadConsole()}>
              <Text style={styles.retryLink}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* KYC Gate Card when not yet approved */}
        {!profile ? (
          <Card style={styles.kycCard}>
            <View style={styles.kycHeader}>
              <Ionicons name="shield-outline" size={24} color={Colors.warning} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.kycTitle}>Partner Registration Required</Text>
                <Text style={styles.kycBody}>
                  Set up your service areas, payout details, and upload Aadhaar, PAN &
                  Driving Licence to start receiving wash bookings.
                </Text>
              </View>
            </View>
            <Button
              title="Start Onboarding & KYC"
              onPress={() => router.push('/onboarding/kyc')}
              style={{ marginTop: 12 }}
            />
          </Card>
        ) : !isApproved ? (
          <Card style={styles.kycCard}>
            <View style={styles.kycHeader}>
              <Ionicons
                name={
                  profile.status === PartnerStatus.SUSPENDED
                    ? 'ban'
                    : profile.status === PartnerStatus.REJECTED
                      ? 'close-circle'
                      : 'document-text'
                }
                size={24}
                color={
                  profile.status === PartnerStatus.REJECTED ||
                  profile.status === PartnerStatus.SUSPENDED
                    ? Colors.danger
                    : Colors.warning
                }
              />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Badge
                  label={profile.status.replace(/_/g, ' ')}
                  variant={
                    profile.status === PartnerStatus.REJECTED ||
                    profile.status === PartnerStatus.SUSPENDED
                      ? 'danger'
                      : 'warning'
                  }
                />
                <Text style={[styles.kycTitle, { marginTop: 6 }]}>
                  {profile.status === PartnerStatus.PENDING_VERIFICATION
                    ? 'Verification in Progress'
                    : profile.status === PartnerStatus.REJECTED
                      ? 'Application Needs Attention'
                      : profile.status === PartnerStatus.SUSPENDED
                        ? 'Account Suspended'
                        : 'Finish KYC Submission'}
                </Text>
                <Text style={styles.kycBody}>
                  {profile.rejectionReason
                    ? `Reason: ${profile.rejectionReason}`
                    : profile.status === PartnerStatus.PENDING_VERIFICATION
                      ? 'Operations team is reviewing your documents. Duty switch unlocks automatically upon approval.'
                      : profile.status === PartnerStatus.SUSPENDED
                        ? 'Your partner account is suspended. Open Support in your Profile tab.'
                        : 'Upload remaining verification documents and submit your profile.'}
                </Text>
              </View>
            </View>
            {profile.status !== PartnerStatus.SUSPENDED ? (
              <Button
                title={
                  profile.status === PartnerStatus.PENDING_VERIFICATION
                    ? 'View KYC Submission'
                    : 'Continue KYC Onboarding'
                }
                variant="outline"
                onPress={() => router.push('/onboarding/kyc')}
                style={{ marginTop: 12 }}
              />
            ) : null}
          </Card>
        ) : null}

        {/* Online / Offline Duty Switch */}
        <Card
          style={[
            styles.dutyCard,
            isOnline ? styles.dutyCardOnline : styles.dutyCardOffline,
          ]}
        >
          <View style={styles.dutyRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.dutyTitleRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOnline ? Colors.onlineGreen : Colors.offlineGray },
                  ]}
                />
                <Text style={styles.dutyTitle}>
                  {isOnline ? 'ON DUTY · ACCEPTING JOBS' : 'OFFLINE · NOT RECEIVING OFFERS'}
                </Text>
              </View>
              <Text style={styles.dutySub}>
                {isApproved
                  ? isOnline
                    ? 'Live dispatch can assign nearby vehicle wash bookings to you.'
                    : 'Switch online when ready to take doorstep service jobs.'
                  : 'Available once your specialist KYC is approved.'}
              </Text>
              {gpsNotice ? <Text style={styles.gpsNotice}>{gpsNotice}</Text> : null}
            </View>

            <Switch
              value={isOnline}
              onValueChange={() => void handleToggleDuty()}
              disabled={dutyBusy || !isApproved}
              trackColor={{ false: '#334155', true: '#065F46' }}
              thumbColor={isOnline ? Colors.onlineGreen : '#94A3B8'}
            />
          </View>

          {isApproved && isOnline ? (
            <TouchableOpacity onPress={() => void handleSyncGps()} style={styles.syncGpsBtn}>
              <Ionicons name="locate" size={14} color={Colors.accent} />
              <Text style={styles.syncGpsText}>Sync GPS Coordinates Now</Text>
            </TouchableOpacity>
          ) : null}
        </Card>

        {/* Quick Performance & Earnings Strip */}
        {profile ? (
          <View style={styles.kpiGrid}>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Today&apos;s Earnings</Text>
              <Text style={styles.kpiValue}>
                {formatINR(earnings?.summary.todayMinor ?? 0)}
              </Text>
              <Text style={styles.kpiMeta}>
                {earnings?.summary.jobsCompletedToday ?? 0} jobs today
              </Text>
            </Card>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Pending Payout</Text>
              <Text style={[styles.kpiValue, { color: Colors.accent }]}>
                {formatINR(earnings?.summary.pendingSettlementMinor ?? 0)}
              </Text>
              <Text style={styles.kpiMeta}>
                Week: {formatINR(earnings?.summary.weekMinor ?? 0)}
              </Text>
            </Card>
          </View>
        ) : null}

        {/* Incoming Live Job Offers */}
        {liveOffers.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Incoming Job Offers ({liveOffers.length})</Text>
              <Badge label="Action Needed" variant="warning" />
            </View>
            {liveOffers.map((offer) => {
              const countdown = formatCountdown(offer.offerExpiresAt, nowMs);
              const busy = offerBusyId === offer.assignmentId;
              return (
                <Card key={offer.assignmentId} style={styles.offerCard}>
                  <View style={styles.offerTop}>
                    <Badge label={offer.reference} variant="accent" />
                    {countdown ? (
                      <View style={styles.timerChip}>
                        <Ionicons name="time-outline" size={14} color="#FBBF24" />
                        <Text style={styles.timerText}>{countdown}</Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.jobTitle}>{offer.serviceNames.join(' + ')}</Text>
                  <Text style={styles.jobMeta}>
                    {offer.vehicleLabel} · {formatSlotWindow(offer.scheduledStart, offer.scheduledEnd)}
                  </Text>
                  <View style={styles.addressRow}>
                    <Ionicons name="location-outline" size={15} color={Colors.textSecondary} />
                    <Text style={styles.addressText}>
                      {offer.areaName} · {offer.approximateAddress}
                      {offer.distanceKm != null ? ` (${offer.distanceKm.toFixed(1)} km)` : ''}
                    </Text>
                  </View>

                  <View style={styles.offerFooter}>
                    <View>
                      <Text style={styles.payoutHint}>Est. Net Payout</Text>
                      <Text style={styles.payoutValue}>{formatINR(offer.payoutMinor)}</Text>
                    </View>
                    <View style={styles.offerActions}>
                      <Button
                        title="Reject"
                        variant="outline"
                        size="sm"
                        loading={busy}
                        onPress={() => void handleRejectOffer(offer)}
                      />
                      <Button
                        title="Accept"
                        variant="success"
                        size="sm"
                        loading={busy}
                        onPress={() => void handleAcceptOffer(offer)}
                      />
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        ) : null}

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {(
            [
              { key: 'all', label: 'All Assigned' },
              {
                key: 'offers',
                label: `Offers (${jobsData?.counts.offers ?? 0})`,
              },
              {
                key: 'today',
                label: `Today (${jobsData?.counts.today ?? 0})`,
              },
              {
                key: 'upcoming',
                label: `Active (${jobsData?.counts.upcoming ?? 0})`,
              },
              {
                key: 'completed',
                label: `Completed (${jobsData?.counts.completed ?? 0})`,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Job List */}
        {loading && !jobsData ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator color={Colors.accent} />
            <Text style={styles.emptySub}>Fetching real-time dispatch queue...</Text>
          </View>
        ) : filteredJobs.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="briefcase-outline" size={30} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No jobs in this view</Text>
            <Text style={styles.emptySub}>
              {isApproved
                ? isOnline
                  ? 'Stay online and pull down to check for nearby bookings.'
                  : 'Go online using the duty switch above to receive new job offers.'
                : 'Complete specialist KYC verification to become eligible for jobs.'}
            </Text>
          </Card>
        ) : (
          filteredJobs.map((job) => (
            <TouchableOpacity
              key={job.assignmentId}
              activeOpacity={0.85}
              onPress={() => router.push(`/job/${job.assignmentId}`)}
            >
              <Card style={styles.jobCard}>
                <View style={styles.jobHeader}>
                  <Text style={styles.jobRef}>{job.reference}</Text>
                  <Badge
                    label={job.status.replace(/_/g, ' ')}
                    variant={statusBadgeVariant(job.status)}
                  />
                </View>

                <Text style={styles.jobTitle}>{job.serviceNames.join(' + ')}</Text>
                <Text style={styles.jobMeta}>
                  {job.vehicleLabel} · {formatSlotWindow(job.scheduledStart, job.scheduledEnd)}
                </Text>

                <View style={styles.addressRow}>
                  <Ionicons name="navigate-outline" size={14} color={Colors.accent} />
                  <Text style={styles.addressText}>
                    {job.customerName ? `${job.customerName} · ` : ''}
                    {job.areaName} ({job.approximateAddress})
                  </Text>
                </View>

                <View style={styles.jobBottomRow}>
                  <Text style={styles.payoutValue}>{formatINR(job.payoutMinor)}</Text>
                  <View style={styles.openLink}>
                    <Text style={styles.openLinkText}>Open Job Console</Text>
                    <Ionicons name="chevron-forward" size={16} color={Colors.accent} />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Notifications Modal */}
      <Modal
        visible={notifModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNotifModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Partner Notifications</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {unreadCount > 0 ? (
                  <TouchableOpacity onPress={() => void handleMarkNotificationsRead()}>
                    <Text style={styles.markReadText}>Mark all read</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                  <Ionicons name="close" size={22} color={Colors.text} />
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              {notifications.length === 0 ? (
                <Text style={styles.emptySub}>No notifications yet.</Text>
              ) : (
                notifications.map((item) => (
                  <View
                    key={item.id}
                    style={[styles.notifItem, !item.readAt && styles.notifUnread]}
                  >
                    <Text style={styles.notifTitle}>{item.title}</Text>
                    <Text style={styles.notifBody}>{item.body}</Text>
                    <Text style={styles.notifTime}>
                      {new Date(item.createdAt).toLocaleString('en-IN')}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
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
  },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greeting: { fontSize: 20, fontWeight: '800', color: Colors.text },
  subGreeting: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.danger,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  errorBannerText: { flex: 1, color: '#FECACA', fontSize: 12, fontWeight: '600' },
  retryLink: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, textDecorationLine: 'underline' },
  kycCard: { borderColor: Colors.warning },
  kycHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  kycTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  kycBody: { fontSize: 12, color: Colors.textSecondary, marginTop: 4, lineHeight: 18 },
  dutyCard: { borderWidth: 1.5 },
  dutyCardOnline: { borderColor: Colors.onlineGreen, backgroundColor: '#0A251E' },
  dutyCardOffline: { borderColor: Colors.cardBorder },
  dutyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dutyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  dutyTitle: { fontSize: 13, fontWeight: '800', color: Colors.text, letterSpacing: 0.4 },
  dutySub: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  gpsNotice: { fontSize: 11, color: Colors.accent, marginTop: 6, fontWeight: '600' },
  syncGpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  syncGpsText: { fontSize: 12, color: Colors.accent, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', gap: 12 },
  kpiCard: { flex: 1, padding: 14 },
  kpiLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '700', textTransform: 'uppercase' },
  kpiValue: { fontSize: 22, fontWeight: '800', color: Colors.success, marginTop: 4 },
  kpiMeta: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  offerCard: { borderColor: Colors.warning, borderWidth: 1.5, gap: 6 },
  offerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  timerText: { color: '#FBBF24', fontWeight: '800', fontSize: 12 },
  offerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  offerActions: { flexDirection: 'row', gap: 8 },
  payoutHint: { fontSize: 10, color: Colors.textMuted, textTransform: 'uppercase' },
  payoutValue: { fontSize: 16, fontWeight: '800', color: Colors.success },
  tabsRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: '#FFFFFF' },
  loadingBlock: { paddingVertical: 36, alignItems: 'center', gap: 10 },
  emptyCard: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  emptySub: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  jobCard: { gap: 6 },
  jobHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  jobRef: { fontSize: 12, fontWeight: '800', color: Colors.accent },
  jobTitle: { fontSize: 15, fontWeight: '800', color: Colors.text },
  jobMeta: { fontSize: 12, color: Colors.textSecondary },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  addressText: { flex: 1, fontSize: 12, color: Colors.textSecondary },
  jobBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  openLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  openLinkText: { color: Colors.accent, fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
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
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  markReadText: { color: Colors.accent, fontSize: 12, fontWeight: '700' },
  notifItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  notifUnread: { borderLeftWidth: 3, borderLeftColor: Colors.accent, paddingLeft: 10 },
  notifTitle: { fontSize: 13, fontWeight: '700', color: Colors.text },
  notifBody: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  notifTime: { fontSize: 10, color: Colors.textMuted, marginTop: 4 },
});
