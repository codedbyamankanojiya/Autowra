import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { PartnerStatus, DocumentType } from '@autowra/shared-types';

export default function PartnerKycScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = usePartnerAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [experienceYears, setExperienceYears] = useState(String(profile?.experienceYears || '2'));
  const [vehicleLabel, setVehicleLabel] = useState(profile?.vehicleLabel || 'Honda Activa (With Pressure Kit)');
  const [upiId, setUpiId] = useState(profile?.upiId || '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingApp, setSubmittingApp] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  useEffect(() => {
    refreshProfile();
  }, []);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    setSavingProfile(true);
    try {
      await api.registerPartner({
        fullName: fullName.trim(),
        email: email.trim() || null,
        experienceYears: Number(experienceYears) || 1,
        skills: ['EXTERIOR_FOAM_WASH', 'INTERIOR_VACUUM', 'PRESSURE_WASH'],
        vehicleLabel: vehicleLabel.trim(),
        serviceAreaIds: [],
        upiId: upiId.trim() || null,
      });
      await refreshProfile();
      Alert.alert('Profile Saved', 'Your professional profile details have been updated.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not save profile details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSimulateDocUpload = async (docType: DocumentType, docName: string) => {
    setUploadingDoc(docType);
    try {
      // Base64 sample verification doc payload
      const mockBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      await api.uploadPartnerDocument({
        type: docType,
        fileName: `${docName.toLowerCase().replace(/\s+/g, '_')}.png`,
        contentType: 'image/png',
        contentBase64: mockBase64,
      });
      await refreshProfile();
      Alert.alert('Document Attached', `${docName} uploaded and queued for review.`);
    } catch (e: any) {
      Alert.alert('Upload Error', e?.message || 'Failed attaching document.');
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleSubmitForReview = async () => {
    setSubmittingApp(true);
    try {
      await api.submitPartnerApplication();
      await refreshProfile();
      Alert.alert(
        'Application Submitted',
        'Our operations team will inspect your KYC documents within 2-4 business hours.'
      );
    } catch (e: any) {
      Alert.alert('Submission Error', e?.message || 'Please upload all required KYC documents.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const status = profile?.status || PartnerStatus.DRAFT;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Status Alert Banner */}
        <Card style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View>
              <Text style={styles.statusLabel}>Verification Status</Text>
              <Text style={styles.statusTitle}>
                {status === PartnerStatus.APPROVED
                  ? 'Authorized Specialist'
                  : status === PartnerStatus.PENDING_VERIFICATION
                  ? 'Verification Under Review'
                  : status === PartnerStatus.REJECTED
                  ? 'Application Requires Update'
                  : 'Onboarding In Progress'}
              </Text>
            </View>
            <Badge
              label={status}
              variant={
                status === PartnerStatus.APPROVED
                  ? 'success'
                  : status === PartnerStatus.PENDING_VERIFICATION
                  ? 'warning'
                  : status === PartnerStatus.REJECTED
                  ? 'danger'
                  : 'neutral'
              }
            />
          </View>

          {profile?.rejectionReason && (
            <View style={styles.rejectionNotice}>
              <Ionicons name="alert-circle" size={16} color={Colors.danger} />
              <Text style={styles.rejectionText}>
                Review Feedback: {profile.rejectionReason}
              </Text>
            </View>
          )}

          {status === PartnerStatus.APPROVED && (
            <Button
              title="Enter Specialist Duty Console"
              variant="success"
              onPress={() => router.replace('/(tabs)')}
              style={{ marginTop: 12 }}
            />
          )}
        </Card>

        {/* Profile Information */}
        <Card style={styles.formCard}>
          <Text style={styles.cardTitle}>1. Specialist Profile</Text>

          <Input
            label="Full Legal Name (as per Aadhaar)"
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Ramesh Kumar"
          />

          <Input
            label="Work Email Address (Optional)"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            placeholder="ramesh@gmail.com"
          />

          <Input
            label="Years of Detailing Experience"
            value={experienceYears}
            onChangeText={setExperienceYears}
            keyboardType="number-pad"
            placeholder="3"
          />

          <Input
            label="Vehicle & Wash Equipment Summary"
            value={vehicleLabel}
            onChangeText={setVehicleLabel}
            placeholder="e.g. Honda Activa + 150 Bar Washer"
          />

          <Input
            label="Payout Bank UPI ID"
            value={upiId}
            onChangeText={setUpiId}
            placeholder="ramesh@okaxis"
          />

          <Button
            title="Save Profile Details"
            variant="outline"
            size="sm"
            loading={savingProfile}
            onPress={handleSaveProfile}
          />
        </Card>

        {/* KYC Document Uploads */}
        <Card style={styles.formCard}>
          <Text style={styles.cardTitle}>2. KYC Verification Documents</Text>
          <Text style={styles.cardSubtitle}>
            Government documents are required for background verification and doorstep entry clearance.
          </Text>

          <View style={styles.docList}>
            {[
              { type: DocumentType.AADHAAR, name: 'Aadhaar Card (Front/Back)' },
              { type: DocumentType.DRIVING_LICENSE, name: 'Driving License' },
              { type: DocumentType.PAN, name: 'PAN Card' },
              { type: DocumentType.BANK_PROOF, name: 'Cancelled Cheque / Passbook' },
            ].map((doc) => {
              const uploaded = profile?.documents?.find((d) => d.type === doc.type);

              return (
                <View key={doc.type} style={styles.docItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.docName}>{doc.name}</Text>
                    <Text style={styles.docStatus}>
                      {uploaded ? `Status: ${uploaded.status}` : 'Not uploaded yet'}
                    </Text>
                  </View>
                  <Button
                    title={uploaded ? 'Re-upload' : 'Attach'}
                    size="sm"
                    variant={uploaded ? 'outline' : 'primary'}
                    loading={uploadingDoc === doc.type}
                    onPress={() => handleSimulateDocUpload(doc.type, doc.name)}
                  />
                </View>
              );
            })}
          </View>
        </Card>

        {/* Submit Application */}
        {status !== PartnerStatus.APPROVED && (
          <Button
            title="Submit Application for Clearance"
            size="lg"
            loading={submittingApp}
            onPress={handleSubmitForReview}
            style={{ marginTop: 8 }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 16 },
  statusCard: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    padding: 18,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: { fontSize: 11, color: Colors.textMuted, textTransform: 'uppercase', fontWeight: '700' },
  statusTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  rejectionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    padding: 10,
    borderRadius: 8,
    marginTop: 12,
  },
  rejectionText: { fontSize: 12, color: '#FCA5A5', fontWeight: '600', flex: 1 },
  formCard: { padding: 18, gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  cardSubtitle: { fontSize: 12, color: Colors.textSecondary, lineHeight: 16, marginTop: -4 },
  docList: { gap: 10, marginTop: 4 },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#0B1220',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  docName: { fontSize: 13, fontWeight: '700', color: Colors.text },
  docStatus: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
});

