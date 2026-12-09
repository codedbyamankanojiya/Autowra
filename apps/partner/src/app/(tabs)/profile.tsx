import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  PartnerStatus,
  SupportTicket,
  SupportTicketCategory,
} from '@autowra/shared-types';
import { usePartnerAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export default function PartnerProfileScreen() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading, logout, refreshProfile } = usePartnerAuth();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketsModalOpen, setTicketsModalOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listMyTickets();
      setTickets(res.items);
    } catch {
      // ignore initial ticket load issue until opened
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
      void loadTickets();
    }, [loadTickets, refreshProfile]),
  );

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const handleToggleChecklistItem = async (key: string, completed: boolean) => {
    if (!profile) return;
    if (
      profile.status === PartnerStatus.APPROVED ||
      profile.status === PartnerStatus.SUSPENDED
    ) {
      setErrorMsg('Checklist is locked once approved or suspended.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await api.updatePartnerProfile({
        trainingChecklist: profile.trainingChecklist.map((item) =>
          item.key === key ? { key: item.key, completed } : { key: item.key, completed: item.completed },
        ),
      });
      await refreshProfile();
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to update checklist item.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTicket = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (subject.trim().length < 4 || description.trim().length < 10) {
      setErrorMsg('Enter a subject (4+ chars) and clear issue description (10+ chars).');
      return;
    }
    setBusy(true);
    try {
      const created = await api.createTicket({
        category: SupportTicketCategory.PARTNER,
        subject: subject.trim(),
        description: description.trim(),
      });
      setTickets((prev) => [created, ...prev]);
      setSubject('');
      setDescription('');
      setSuccessMsg(`Support ticket ${created.reference} created.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to submit support ticket.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  if (authLoading && !user) {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </SafeAreaView>
    );
  }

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

        {/* Specialist Summary Card */}
        <Card style={styles.heroCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.nameText}>
                {profile?.fullName || user?.name || 'Autowra Specialist'}
              </Text>
              <Text style={styles.metaText}>{profile?.phone || user?.phone}</Text>
              {profile?.email || user?.email ? (
                <Text style={styles.metaText}>{profile?.email || user?.email}</Text>
              ) : null}
            </View>
            <Badge
              label={(profile?.status ?? PartnerStatus.DRAFT).replace(/_/g, ' ')}
              variant={
                profile?.status === PartnerStatus.APPROVED
                  ? 'success'
                  : profile?.status === PartnerStatus.REJECTED ||
                      profile?.status === PartnerStatus.SUSPENDED
                    ? 'danger'
                    : 'warning'
              }
            />
          </View>

          {profile ? (
            <View style={styles.metricsRow}>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>★ {profile.rating.toFixed(1)}</Text>
                <Text style={styles.metricLabel}>Rating</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{profile.completedJobs}</Text>
                <Text style={styles.metricLabel}>Completed</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{profile.experienceYears}y</Text>
                <Text style={styles.metricLabel}>Experience</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricValue}>{profile.documents.length}</Text>
                <Text style={styles.metricLabel}>KYC Docs</Text>
              </View>
            </View>
          ) : null}
        </Card>

        {/* Details & Payouts */}
        {profile ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Zones, Skills & Payouts</Text>
            <Text style={styles.kvLine}>
              <Text style={styles.kvKey}>Service Areas: </Text>
              {profile.serviceAreaNames.join(', ') || 'None selected'}
            </Text>
            <Text style={styles.kvLine}>
              <Text style={styles.kvKey}>Skills: </Text>
              {profile.skills.join(', ') || 'None'}
            </Text>
            <Text style={styles.kvLine}>
              <Text style={styles.kvKey}>Commute Vehicle: </Text>
              {profile.vehicleLabel || 'Not specified'}
            </Text>
            <Text style={styles.kvLine}>
              <Text style={styles.kvKey}>UPI / Bank: </Text>
              {profile.upiId || profile.maskedBankAccount || 'Not configured'}
            </Text>
            <Button
              title="Open KYC, Bank & Documents"
              variant="outline"
              size="sm"
              onPress={() => router.push('/onboarding/kyc')}
              style={{ marginTop: 8 }}
            />
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Partner Onboarding Incomplete</Text>
            <Text style={styles.metaText}>
              Finish registering your zones, payout details, and KYC documents to go online.
            </Text>
            <Button
              title="Start KYC Registration"
              onPress={() => router.push('/onboarding/kyc')}
              style={{ marginTop: 8 }}
            />
          </Card>
        )}

        {/* Training Checklist */}
        {profile && profile.trainingChecklist.length > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Quality & Safety Checklist</Text>
            {profile.trainingChecklist.map((item) => (
              <TouchableOpacity
                key={item.key}
                disabled={busy}
                onPress={() => void handleToggleChecklistItem(item.key, !item.completed)}
                style={styles.checkRow}
              >
                <Ionicons
                  name={item.completed ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={item.completed ? Colors.success : Colors.textMuted}
                />
                <Text style={styles.checkLabel}>
                  {item.label}
                  {item.required ? ' *' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </Card>
        ) : null}

        {/* Support & Actions */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Partner Operations & Support</Text>
          <Button
            title={`Support Tickets (${tickets.length})`}
            variant="secondary"
            icon={<Ionicons name="help-buoy-outline" size={16} color="#FFF" />}
            onPress={() => {
              void loadTickets();
              setTicketsModalOpen(true);
            }}
          />
          <Button
            title="Sign Out"
            variant="danger"
            icon={<Ionicons name="log-out-outline" size={16} color="#FFF" />}
            onPress={() => void handleLogout()}
            style={{ marginTop: 8 }}
          />
        </Card>
      </ScrollView>

      {/* Support Modal */}
      <Modal
        visible={ticketsModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTicketsModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Partner Support Desk</Text>
              <TouchableOpacity onPress={() => setTicketsModalOpen(false)}>
                <Ionicons name="close" size={22} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460, marginTop: 12 }} keyboardShouldPersistTaps="handled">
              <Input
                label="Subject"
                value={subject}
                onChangeText={setSubject}
                placeholder="e.g. Update my bank account or zone"
              />
              <Input
                label="Details"
                value={description}
                onChangeText={setDescription}
                placeholder="Describe how our team can help..."
                multiline
              />
              <Button
                title="Submit Support Ticket"
                loading={busy}
                onPress={() => void handleCreateTicket()}
              />

              <Text style={[styles.sectionTitle, { marginTop: 18, marginBottom: 8 }]}>
                Recent Tickets
              </Text>
              {tickets.length === 0 ? (
                <Text style={styles.metaText}>No tickets submitted yet.</Text>
              ) : (
                tickets.map((t) => (
                  <View key={t.id} style={styles.ticketRow}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.ticketRef}>{t.reference}</Text>
                      <Badge label={t.status.replace(/_/g, ' ')} variant="accent" />
                    </View>
                    <Text style={styles.ticketSubj}>{t.subject}</Text>
                    <Text style={styles.metaText}>{t.description}</Text>
                    {(() => {
                      const latestMsg = t.messages[t.messages.length - 1];
                      return latestMsg ? (
                        <Text style={styles.replyHint}>
                          Latest ({latestMsg.authorRole}): {latestMsg.body}
                        </Text>
                      ) : null;
                    })()}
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
  heroCard: { gap: 14 },
  card: { gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nameText: { fontSize: 19, fontWeight: '800', color: Colors.text },
  metaText: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  metricsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
  },
  metricCell: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 16, fontWeight: '800', color: Colors.text },
  metricLabel: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: Colors.text },
  kvLine: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  kvKey: { color: Colors.text, fontWeight: '700' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  checkLabel: { flex: 1, fontSize: 13, color: Colors.text },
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
  ticketRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 4,
  },
  ticketRef: { fontSize: 12, fontWeight: '800', color: Colors.accent },
  ticketSubj: { fontSize: 13, fontWeight: '700', color: Colors.text },
  replyHint: { fontSize: 11, color: Colors.success, marginTop: 2 },
});
