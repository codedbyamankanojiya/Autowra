import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePartnerAuth } from '../../lib/auth-context';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PartnerStatus } from '@autowra/shared-types';

export default function PartnerProfileScreen() {
  const router = useRouter();
  const { profile, logout, refreshProfile } = usePartnerAuth();

  useEffect(() => {
    refreshProfile();
  }, []);

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of the specialist console?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Header */}
        <Card style={styles.profileHeaderCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="construct" size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.partnerName}>{profile?.fullName || 'Washing Specialist'}</Text>
          <Text style={styles.partnerPhone}>{profile?.phone || '+91 98765 43211'}</Text>

          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={16} color="#F59E0B" />
            <Text style={styles.ratingValue}>{profile?.rating ? profile.rating.toFixed(1) : '4.9'}</Text>
            <Text style={styles.ratingCount}>({profile?.completedJobs || 12} washes completed)</Text>
          </View>

          <View style={styles.badgeRow}>
            <Badge
              label={profile?.status || PartnerStatus.APPROVED}
              variant={profile?.status === PartnerStatus.APPROVED ? 'success' : 'warning'}
            />
          </View>
        </Card>

        {/* Equipment & Verification */}
        <Card style={styles.infoCard}>
          <Text style={styles.cardTitle}>Equipment & Setup</Text>
          <View style={styles.infoRow}>
            <Ionicons name="car" size={16} color={Colors.accent} />
            <Text style={styles.infoText}>{profile?.vehicleLabel || 'Service Vehicle + Washer'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="briefcase" size={16} color={Colors.accent} />
            <Text style={styles.infoText}>{profile?.experienceYears || 2} Years Professional Detailing</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="card" size={16} color={Colors.accent} />
            <Text style={styles.infoText}>UPI Payout: {profile?.upiId || 'Not configured'}</Text>
          </View>

          <TouchableOpacity
            onPress={() => router.push('/onboarding/kyc')}
            style={styles.kycLink}
          >
            <Text style={styles.kycLinkText}>Manage KYC Documents & Bank Account</Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.accent} />
          </TouchableOpacity>
        </Card>

        {/* Mandatory Safety & Quality Checklist */}
        <Card style={styles.infoCard}>
          <Text style={styles.cardTitle}>Standard Operating Checklist</Text>
          <View style={styles.checklist}>
            {[
              'Always inspect car exterior before wash',
              'Take mandatory Before-wash evidence photos',
              'Use clean separate microfibers for wheels vs paint',
              'Take final After-wash evidence photos with customer',
            ].map((item, idx) => (
              <View key={idx} style={styles.checkItem}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.onlineGreen} />
                <Text style={styles.checkText}>{item}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Support & Helpline */}
        <Card style={styles.infoCard}>
          <Text style={styles.cardTitle}>Specialist Support & Hotline</Text>
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoText}>Ops Emergency Desk: +91 800 123 4567</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="mail-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.infoText}>Partner Desk: partners@autowra.in</Text>
          </View>
        </Card>

        {/* Logout */}
        <Button
          title="Sign Out of Duty Console"
          variant="danger"
          size="md"
          onPress={handleLogout}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 16 },
  profileHeaderCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#0F172A',
    borderColor: '#334155',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  partnerName: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  partnerPhone: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginVertical: 12,
  },
  ratingValue: { fontSize: 13, fontWeight: '800', color: '#F59E0B' },
  ratingCount: { fontSize: 12, color: Colors.textMuted },
  badgeRow: { marginTop: 4 },
  infoCard: { padding: 18, gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { fontSize: 13, color: Colors.text, fontWeight: '500' },
  kycLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#23324D',
  },
  kycLinkText: { fontSize: 13, fontWeight: '700', color: Colors.accent },
  checklist: { gap: 8 },
  checkItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  checkText: { fontSize: 12, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
});

