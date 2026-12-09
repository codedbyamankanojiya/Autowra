import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  DocumentStatus,
  DocumentType,
  PartnerStatus,
  ServiceArea,
} from '@autowra/shared-types';
import { usePartnerAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const SKILL_OPTIONS = [
  'Exterior Wash',
  'Interior Deep Clean',
  'Foam Wash',
  'Car Detailing',
  'Bike Wash',
  'Chain Cleaning',
  'Polish & Wax',
];

const DOC_SLOTS: Array<{ type: DocumentType; label: string; required: boolean }> = [
  { type: DocumentType.AADHAAR, label: 'Aadhaar Card', required: true },
  { type: DocumentType.PAN, label: 'PAN Card', required: true },
  { type: DocumentType.DRIVING_LICENSE, label: 'Driving Licence', required: true },
  { type: DocumentType.PROFILE_PHOTO, label: 'Profile Photo', required: false },
  { type: DocumentType.BANK_PROOF, label: 'Cancelled Cheque / Bank Proof', required: false },
];

// Valid 1x1 PNG for explicit simulator / sandbox testing when no photo library item is picked
const SANDBOX_SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+8WcAAAAASUVORK5CYII=';

export default function PartnerKycScreen() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading, refreshProfile } = usePartnerAuth();

  const [serviceAreas, setServiceAreas] = useState<ServiceArea[]>([]);
  const [areasLoading, setAreasLoading] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [experienceYears, setExperienceYears] = useState('2');
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [skills, setSkills] = useState<string[]>(['Exterior Wash', 'Foam Wash']);
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([]);
  const [upiId, setUpiId] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingType, setUploadingType] = useState<DocumentType | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAreas() {
      try {
        const res = await api.listServiceAreas();
        if (active) setServiceAreas(res.items.filter((a) => a.isActive));
      } catch (err) {
        if (active) setErrorMsg(getErrorMessage(err, 'Could not load service areas.'));
      } finally {
        if (active) setAreasLoading(false);
      }
    }
    void loadAreas();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setEmail(profile.email ?? '');
      setExperienceYears(String(profile.experienceYears));
      setVehicleLabel(profile.vehicleLabel ?? '');
      setSkills(profile.skills.length > 0 ? profile.skills : ['Exterior Wash']);
      setSelectedAreaIds(profile.serviceAreaIds);
      setUpiId(profile.upiId ?? '');
      return;
    }
    if (user) {
      setFullName((prev) => prev || user.name || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  const docsByType = useMemo(() => {
    const map = new Map<DocumentType, (typeof profile extends null ? never : NonNullable<typeof profile>['documents'][number])>();
    for (const d of profile?.documents ?? []) {
      map.set(d.type, d);
    }
    return map;
  }, [profile]);

  const isLocked =
    profile?.status === PartnerStatus.APPROVED ||
    profile?.status === PartnerStatus.SUSPENDED;
  const isUnderReview = profile?.status === PartnerStatus.PENDING_VERIFICATION;

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const toggleSkill = (skill: string) => {
    if (isLocked) return;
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
  };

  const toggleArea = (areaId: string) => {
    if (isLocked) return;
    setSelectedAreaIds((prev) =>
      prev.includes(areaId) ? prev.filter((id) => id !== areaId) : [...prev, areaId],
    );
  };

  const saveProfileDraft = async (): Promise<boolean> => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 3) {
      setErrorMsg('Enter your full name (at least 3 characters).');
      return false;
    }
    const yearsNum = Number.parseInt(experienceYears.trim(), 10);
    if (Number.isNaN(yearsNum) || yearsNum < 0 || yearsNum > 50) {
      setErrorMsg('Enter valid years of experience (0–50).');
      return false;
    }
    if (skills.length === 0) {
      setErrorMsg('Select at least one service skill.');
      return false;
    }
    if (selectedAreaIds.length === 0) {
      setErrorMsg('Select at least one service area.');
      return false;
    }

    const cleanedUpi = upiId.trim();
    const cleanedAcct = bankAccountNumber.trim();
    const cleanedIfsc = bankIfsc.trim().toUpperCase();

    if (cleanedAcct && !/^\d{9,18}$/.test(cleanedAcct)) {
      setErrorMsg('Bank account number must be 9 to 18 digits.');
      return false;
    }
    if (cleanedIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanedIfsc)) {
      setErrorMsg('Enter a valid 11-character IFSC code (e.g. HDFC0001234).');
      return false;
    }
    if ((cleanedAcct && !cleanedIfsc) || (!cleanedAcct && cleanedIfsc)) {
      setErrorMsg('Enter both Bank Account Number and IFSC code together.');
      return false;
    }
    if (!cleanedUpi && !cleanedAcct && !profile?.maskedBankAccount) {
      setErrorMsg('Provide either a UPI ID or Bank Account details for payouts.');
      return false;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: trimmedName,
        email: email.trim() ? email.trim() : null,
        experienceYears: yearsNum,
        skills,
        vehicleLabel: vehicleLabel.trim() ? vehicleLabel.trim() : null,
        serviceAreaIds: selectedAreaIds,
        upiId: cleanedUpi ? cleanedUpi : null,
        ...(cleanedAcct && cleanedIfsc
          ? { bankAccountNumber: cleanedAcct, bankIfsc: cleanedIfsc }
          : {}),
      };

      if (profile) {
        await api.updatePartnerProfile(payload);
      } else {
        await api.registerPartner(payload);
      }
      await refreshProfile();
      setBankAccountNumber('');
      setBankIfsc('');
      setSuccessMsg('Specialist profile saved.');
      return true;
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Failed saving partner details.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePickAndUploadDoc = async (docType: DocumentType) => {
    if (isLocked) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!profile) {
      const created = await saveProfileDraft();
      if (!created) return;
    }

    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setErrorMsg('Photo library permission is required to upload KYC documents.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.7,
      });

      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        setErrorMsg('Could not read base64 bytes from selected image.');
        return;
      }

      const mime = asset.mimeType || 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : 'jpg';
      setUploadingType(docType);
      await api.uploadPartnerDocument({
        type: docType,
        fileName: asset.fileName || `${docType.toLowerCase()}.${ext}`,
        contentBase64: asset.base64,
        contentType: mime,
      });
      await refreshProfile();
      setSuccessMsg(`${docType.replace(/_/g, ' ')} uploaded successfully.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Failed uploading KYC document.'));
    } finally {
      setUploadingType(null);
    }
  };

  const handleUploadSandboxSample = async (docType: DocumentType) => {
    if (isLocked) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!profile) {
      const created = await saveProfileDraft();
      if (!created) return;
    }

    setUploadingType(docType);
    try {
      await api.uploadPartnerDocument({
        type: docType,
        fileName: `sandbox-${docType.toLowerCase()}.png`,
        contentBase64: SANDBOX_SAMPLE_PNG_BASE64,
        contentType: 'image/png',
      });
      await refreshProfile();
      setSuccessMsg(`Sandbox sample uploaded for ${docType.replace(/_/g, ' ')}.`);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Failed uploading sandbox document.'));
    } finally {
      setUploadingType(null);
    }
  };

  const handleSubmitApplication = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const saved = await saveProfileDraft();
    if (!saved) return;

    setSubmitting(true);
    try {
      await api.submitPartnerApplication();
      await refreshProfile();
      setSuccessMsg('Application submitted for Admin KYC review!');
      if (Platform.OS !== 'web') {
        Alert.alert('Submitted', 'Your KYC application is now under review.');
      }
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Unable to submit application.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Status Banner */}
        <Card style={styles.statusCard}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>KYC Status</Text>
            <Badge
              label={(profile?.status ?? PartnerStatus.DRAFT).replace(/_/g, ' ')}
              variant={
                profile?.status === PartnerStatus.APPROVED
                  ? 'success'
                  : profile?.status === PartnerStatus.REJECTED ||
                      profile?.status === PartnerStatus.SUSPENDED
                    ? 'danger'
                    : profile?.status === PartnerStatus.PENDING_VERIFICATION
                      ? 'warning'
                      : 'neutral'
              }
            />
          </View>
          <Text style={styles.statusHint}>
            {profile?.status === PartnerStatus.APPROVED
              ? 'Your specialist profile is verified and approved. Contact support for detail changes.'
              : profile?.status === PartnerStatus.SUSPENDED
                ? 'Your account is suspended. Please raise a support ticket from your Profile tab.'
                : profile?.status === PartnerStatus.REJECTED && profile.rejectionReason
                  ? `Rejection reason: ${profile.rejectionReason}`
                  : isUnderReview
                    ? 'Your application is queued for verification. You can still update rejected or missing files if requested.'
                    : 'Save your profile & service areas first, upload Aadhaar, PAN and Driving Licence, then submit.'}
          </Text>
        </Card>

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

        {/* Basic Profile Fields */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>1. Specialist Identity & Fleet</Text>
          <Input
            label="Full Name *"
            value={fullName}
            onChangeText={setFullName}
            editable={!isLocked}
            placeholder="Ravi Kumar"
          />
          <Input
            label="Email (Optional)"
            value={email}
            onChangeText={setEmail}
            editable={!isLocked}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="partner@example.com"
          />
          <Input
            label="Years of Experience *"
            value={experienceYears}
            onChangeText={setExperienceYears}
            editable={!isLocked}
            keyboardType="number-pad"
            placeholder="3"
          />
          <Input
            label="Commute Vehicle (Optional)"
            value={vehicleLabel}
            onChangeText={setVehicleLabel}
            editable={!isLocked}
            placeholder="e.g. Honda Activa · KA01AB1234"
          />
        </Card>

        {/* Skills */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>2. Cleaning & Detailing Skills *</Text>
          <View style={styles.chipsWrap}>
            {SKILL_OPTIONS.map((skill) => {
              const selected = skills.includes(skill);
              return (
                <TouchableOpacity
                  key={skill}
                  disabled={isLocked}
                  onPress={() => toggleSkill(skill)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {skill}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* Service Areas */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>3. Operating Service Areas *</Text>
          {areasLoading ? (
            <ActivityIndicator color={Colors.accent} />
          ) : serviceAreas.length === 0 ? (
            <Text style={styles.mutedText}>No active service areas returned by server.</Text>
          ) : (
            <View style={styles.chipsWrap}>
              {serviceAreas.map((area) => {
                const selected = selectedAreaIds.includes(area.id);
                return (
                  <TouchableOpacity
                    key={area.id}
                    disabled={isLocked}
                    onPress={() => toggleArea(area.id)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {area.name} ({area.city})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </Card>

        {/* Payout Details */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>4. Payout & Bank Details *</Text>
          {profile?.maskedBankAccount ? (
            <Text style={styles.savedBankText}>
              Saved Bank Account: {profile.maskedBankAccount} (leave bank inputs blank to keep)
            </Text>
          ) : null}
          <Input
            label="UPI ID"
            value={upiId}
            onChangeText={setUpiId}
            editable={!isLocked}
            autoCapitalize="none"
            placeholder="partner@upi"
          />
          <Input
            label="Bank Account Number (9–18 digits)"
            value={bankAccountNumber}
            onChangeText={(v) => setBankAccountNumber(v.replace(/\D/g, ''))}
            editable={!isLocked}
            keyboardType="number-pad"
            placeholder={profile?.maskedBankAccount ? 'Enter new account to replace' : '123456789012'}
          />
          <Input
            label="IFSC Code"
            value={bankIfsc}
            onChangeText={(v) => setBankIfsc(v.toUpperCase())}
            editable={!isLocked}
            autoCapitalize="characters"
            maxLength={11}
            placeholder="HDFC0001234"
          />
          {!isLocked ? (
            <Button
              title={profile ? 'Save Profile Changes' : 'Create Draft Profile'}
              variant="secondary"
              loading={saving}
              onPress={() => void saveProfileDraft()}
            />
          ) : null}
        </Card>

        {/* KYC Documents */}
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>5. Verification Documents</Text>
          <Text style={styles.mutedText}>
            Required: Aadhaar, PAN, Driving Licence. Tap Upload Photo or use the Sandbox
            sample helper in local/emulator QA.
          </Text>
          <View style={{ gap: 10, marginTop: 10 }}>
            {DOC_SLOTS.map((slot) => {
              const existing = docsByType.get(slot.type);
              const busy = uploadingType === slot.type;
              return (
                <View key={slot.type} style={styles.docRow}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.docTitle}>
                        {slot.label}
                        {slot.required ? ' *' : ''}
                      </Text>
                      {existing ? (
                        <Badge
                          label={existing.status}
                          variant={
                            existing.status === DocumentStatus.APPROVED
                              ? 'success'
                              : existing.status === DocumentStatus.REJECTED
                                ? 'danger'
                                : 'warning'
                          }
                        />
                      ) : (
                        <Badge label="MISSING" variant="neutral" />
                      )}
                    </View>
                    {existing ? (
                      <Text style={styles.docSub}>
                        {existing.fileName}
                        {existing.reviewNote ? ` · ${existing.reviewNote}` : ''}
                      </Text>
                    ) : null}
                  </View>

                  {!isLocked ? (
                    <View style={styles.docActions}>
                      <Button
                        title={existing ? 'Replace' : 'Upload'}
                        size="sm"
                        loading={busy}
                        onPress={() => void handlePickAndUploadDoc(slot.type)}
                      />
                      <TouchableOpacity
                        disabled={busy}
                        onPress={() => void handleUploadSandboxSample(slot.type)}
                        style={styles.sampleBtn}
                      >
                        <Text style={styles.sampleBtnText}>Sample</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Card>

        {!isLocked && !isUnderReview ? (
          <Button
            title="Submit KYC for Approval"
            variant="success"
            size="lg"
            loading={submitting}
            onPress={() => void handleSubmitApplication()}
          />
        ) : (
          <Button
            title="Back to Duty Console"
            variant="outline"
            onPress={() => router.back()}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 44, gap: 14 },
  statusCard: { gap: 8 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusLabel: { fontSize: 13, fontWeight: '800', color: Colors.textSecondary, textTransform: 'uppercase' },
  statusHint: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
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
  sectionCard: { gap: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Colors.text, marginBottom: 8 },
  mutedText: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
  savedBankText: { fontSize: 12, color: Colors.accent, marginBottom: 10, fontWeight: '600' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '700' },
  chipTextSelected: { color: '#FFFFFF' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#0B1220',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  docTitle: { fontSize: 13, fontWeight: '700', color: Colors.text },
  docSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 4 },
  docActions: { alignItems: 'flex-end', gap: 6 },
  sampleBtn: { paddingVertical: 2, paddingHorizontal: 6 },
  sampleBtnText: { fontSize: 11, color: Colors.accent, fontWeight: '700' },
});
