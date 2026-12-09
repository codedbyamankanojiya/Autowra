import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { usePartnerAuth } from '../../lib/auth-context';
import { Colors } from '../../theme/colors';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PartnerLoginScreen() {
  const router = useRouter();
  const { requestOtp, verifyOtp, loginAsDemo } = usePartnerAuth();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('+919000000002');
  const [otp, setOtp] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setError(null);
    const normalizedPhone = phone.trim();
    if (!/^\+91\d{10}$/.test(normalizedPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number');
      return;
    }
    setLoading(true);
    const res = await requestOtp(normalizedPhone);
    setLoading(false);
    if (res.success) {
      const code = res.simulatedOtp ?? null;
      setSimulatedOtp(code);
      setOtp(code ?? '');
      setStep('otp');
    } else {
      setError(res.message);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!otp.trim()) {
      setError('Please enter the 6-digit verification code');
      return;
    }
    setLoading(true);
    const res = await verifyOtp(phone, otp);
    setLoading(false);
    if (res.success) {
      router.replace('/(tabs)');
    } else {
      setError(res.error || 'Failed to verify partner OTP');
    }
  };

  const handleQuickDemo = async () => {
    setError(null);
    setLoading(true);
    const res = await loginAsDemo();
    setLoading(false);
    if (res.success) {
      router.replace('/(tabs)');
    } else {
      setError(res.error || 'Could not sign in with sandbox partner account');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Header brand */}
          <View style={styles.header}>
            <View style={styles.logoBadge}>
              <Ionicons name="construct" size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>Autowra Partner</Text>
            <Text style={styles.tagline}>Doorstep Detailing Specialist Fleet</Text>
            <Text style={styles.subtext}>
              Fulfill certified car & bike washes in your locality. Real-time job offers, daily payouts, and flexible work.
            </Text>
          </View>

          {/* Quick Demo Access Button */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleQuickDemo}
            style={styles.demoCard}
          >
            <View style={styles.demoIconBox}>
              <Ionicons name="flash" size={20} color="#F59E0B" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.demoTitle}>Instant 1-Click Specialist Access</Text>
              <Text style={styles.demoSub}>Sign in with seeded sandbox partner (+91 90000 00002) to test duty & jobs</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color="#D97706" />
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR SIGN IN WITH PHONE</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Main Card */}
          <View style={styles.card}>
            {step === 'phone' ? (
              <>
                <Text style={styles.stepTitle}>Partner Registered Mobile</Text>
                <Text style={styles.stepSubtitle}>
                  Enter your mobile number to receive your login code.
                </Text>

                <View style={styles.phoneInputRow}>
                  <View style={styles.countryCode}>
                    <Text style={styles.countryCodeText}>🇮🇳 +91</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      value={phone.replace(/^\+91/, '')}
                      onChangeText={(val) => setPhone(`+91${val.replace(/\D/g, '')}`)}
                      placeholder="9000000002"
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                  </View>
                </View>

                {error && <Text style={styles.errorText}>{error}</Text>}

                <Button
                  title="Receive One-Time Code"
                  onPress={handleSendOtp}
                  loading={loading}
                  style={styles.actionBtn}
                />
              </>
            ) : (
              <>
                <View style={styles.otpHeader}>
                  <TouchableOpacity onPress={() => setStep('phone')} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={20} color={Colors.text} />
                  </TouchableOpacity>
                  <Text style={styles.stepTitle}>Verify Partner Code</Text>
                </View>

                <Text style={styles.stepSubtitle}>
                  Verification sent to <Text style={{ fontWeight: '700', color: Colors.text }}>{phone}</Text>
                </Text>

                {simulatedOtp && (
                  <View style={styles.sandboxBox}>
                    <Ionicons name="shield-checkmark" size={16} color={Colors.primary} />
                    <Text style={styles.sandboxText}>
                      Sandbox Code: <Text style={{ fontWeight: '700' }}>{simulatedOtp}</Text>
                    </Text>
                  </View>
                )}

                <Input
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="Enter 6-digit OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                />

                {error && <Text style={styles.errorText}>{error}</Text>}

                <Button
                  title="Authenticate & Open Duty"
                  onPress={handleVerifyOtp}
                  loading={loading}
                  style={styles.actionBtn}
                />

                <TouchableOpacity onPress={handleSendOtp} style={styles.resendBtn}>
                  <Text style={styles.resendText}>Resend Verification Code</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Benefits */}
          <View style={styles.perksCard}>
            <Text style={styles.perksHeading}>Partner Benefits</Text>
            <View style={styles.perkItem}>
              <Ionicons name="cash-outline" size={18} color={Colors.success} />
              <Text style={styles.perkText}>Daily bank settlement with zero hidden deductions</Text>
            </View>
            <View style={styles.perkItem}>
              <Ionicons name="battery-charging-outline" size={18} color={Colors.primary} />
              <Text style={styles.perkText}>High-pressure mobile equipment kit provided</Text>
            </View>
            <View style={styles.perkItem}>
              <Ionicons name="shield-outline" size={18} color="#D97706" />
              <Text style={styles.perkText}>₹5,00,000 on-duty medical & accidental insurance</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '700',
    color: '#60A5FA',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  subtext: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  demoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FBBF24',
  },
  demoSub: {
    fontSize: 11,
    color: '#FCD34D',
    marginTop: 2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#334155',
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginHorizontal: 10,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stepSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 16,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  countryCode: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  otpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  backBtn: {
    padding: 4,
  },
  sandboxBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    marginBottom: 14,
  },
  sandboxText: {
    fontSize: 12,
    color: '#93C5FD',
  },
  actionBtn: {
    marginTop: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#F87171',
    marginBottom: 8,
  },
  resendBtn: {
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 4,
  },
  resendText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#60A5FA',
  },
  perksCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 12,
  },
  perksHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F1F5F9',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  perkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  perkText: {
    fontSize: 12,
    color: '#CBD5E1',
    flex: 1,
  },
});
