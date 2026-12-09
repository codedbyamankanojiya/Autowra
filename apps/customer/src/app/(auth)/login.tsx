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
import { useAuth } from '../../lib/auth-context';
import { Colors } from '../../theme/colors';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const router = useRouter();
  const { requestOtp, verifyOtp, loginAsDemo } = useAuth();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('+919000000003');
  const [otp, setOtp] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setError(null);
    if (!phone.trim() || phone.replace(/\D/g, '').length < 12) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    const res = await requestOtp(phone);
    setLoading(false);
    if (res.success) {
      setSimulatedOtp(res.simulatedOtp ?? null);
      setOtp(res.simulatedOtp ?? '');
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
      setError(res.error || 'Failed to verify OTP');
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
      setError(res.error || 'Could not reach backend for dev demo sign-in.');
    }
  };

  const handleExploreGuest = () => {
    router.replace('/(tabs)');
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
              <Ionicons name="sparkles" size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>Autowra</Text>
            <Text style={styles.tagline}>Doorstep Car & Bike Detailing</Text>
            <Text style={styles.subtext}>
              Premium eco-friendly detailing at your home or office parking. No water or electricity required.
            </Text>
          </View>

          {/* Quick Demo Access Button */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleQuickDemo}
            style={styles.demoCard}
          >
            <View style={styles.demoIconBox}>
              <Ionicons name="flash" size={20} color="#FBBF24" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.demoTitle}>Instant 1-Click Customer Access</Text>
              <Text style={styles.demoSub}>Explore services, garage & live booking with demo profile</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={Colors.primary} />
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR SIGN IN WITH MOBILE</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Main Card */}
          <View style={styles.card}>
            {step === 'phone' ? (
              <>
                <Text style={styles.stepTitle}>Enter Mobile Number</Text>
                <Text style={styles.stepSubtitle}>
                  We'll send a 6-digit OTP code to verify your account.
                </Text>

                <View style={styles.phoneInputRow}>
                  <View style={styles.countryCode}>
                    <Text style={styles.countryCodeText}>🇮🇳 +91</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      value={phone.replace(/^\+91/, '')}
                      onChangeText={(val) => setPhone(`+91${val.replace(/\D/g, '')}`)}
                      placeholder="9876543210"
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                  </View>
                </View>

                {error && <Text style={styles.errorText}>{error}</Text>}

                <Button
                  title="Get OTP Code"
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
                  <Text style={styles.stepTitle}>Verify Mobile</Text>
                </View>

                <Text style={styles.stepSubtitle}>
                  Code sent to <Text style={{ fontWeight: '700', color: Colors.text }}>{phone}</Text>
                </Text>

                {simulatedOtp && (
                  <View style={styles.sandboxBox}>
                    <Ionicons name="information-circle" size={16} color={Colors.primary} />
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
                  title="Verify & Continue"
                  onPress={handleVerifyOtp}
                  loading={loading}
                  style={styles.actionBtn}
                />

                <TouchableOpacity onPress={handleSendOtp} style={styles.resendBtn}>
                  <Text style={styles.resendText}>Didn't receive code? Resend OTP</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Guest Explore */}
          <TouchableOpacity onPress={handleExploreGuest} style={styles.guestLink}>
            <Text style={styles.guestLinkText}>Skip & Explore Services as Guest →</Text>
          </TouchableOpacity>

          {/* Trust Footnote */}
          <View style={styles.featuresRow}>
            <View style={styles.featureItem}>
              <Ionicons name="shield-checkmark" size={16} color={Colors.success} />
              <Text style={styles.featureText}>Verified Detailers</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="water" size={16} color={Colors.primary} />
              <Text style={styles.featureText}>Saves 150L Water</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="star" size={16} color={Colors.star} />
              <Text style={styles.featureText}>4.8/5 Rating</Text>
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
    backgroundColor: '#F8FAFC',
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
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtext: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    paddingHorizontal: 16,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  demoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
  },
  demoSub: {
    fontSize: 11,
    color: '#3B82F6',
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
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    marginHorizontal: 10,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepSubtitle: {
    fontSize: 13,
    color: '#64748B',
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
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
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
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    marginBottom: 14,
  },
  sandboxText: {
    fontSize: 12,
    color: '#0369A1',
  },
  actionBtn: {
    marginTop: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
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
    color: Colors.primary,
  },
  guestLink: {
    alignItems: 'center',
    marginTop: 18,
    paddingVertical: 8,
  },
  guestLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  featuresRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 28,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  featureText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
});
