import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export default function BookingSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    bookingId: string;
    reference: string;
  }>();

  const bookingId = params.bookingId || '';
  const reference = params.reference || '';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="checkmark" size={48} color="#FFFFFF" />
        </View>

        <Text style={styles.title}>Booking Confirmed!</Text>
        <Text style={styles.subtitle}>
          Your doorstep wash appointment is scheduled. We have notified nearby certified wash specialists.
        </Text>

        <Card style={styles.refCard}>
          <Text style={styles.refLabel}>Booking Reference</Text>
          <Text style={styles.refCode}>#{reference || 'AUTOWRA-BOOKED'}</Text>
          <View style={styles.statusPill}>
            <View style={styles.pulseDot} />
            <Text style={styles.statusText}>Searching for nearest specialist...</Text>
          </View>
        </Card>

        <View style={styles.actionsBox}>
          {bookingId ? (
            <Button
              title="Track Service Status Live"
              size="lg"
              onPress={() =>
                router.replace({
                  pathname: '/track/[id]',
                  params: { id: bookingId },
                })
              }
            />
          ) : null}

          <Button
            title="Return to Home Dashboard"
            variant="outline"
            size="md"
            onPress={() => router.replace('/(tabs)')}
            style={{ marginTop: 10 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
  },
  refCard: {
    width: '100%',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 32,
  },
  refLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  refCode: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    fontFamily: 'monospace',
    marginVertical: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EBF4FE',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    marginTop: 4,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  actionsBox: {
    width: '100%',
    gap: 8,
  },
});

