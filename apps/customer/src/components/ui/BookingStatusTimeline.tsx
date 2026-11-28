import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BookingStatus } from '@autowra/shared-types';
import { Colors } from '../../theme/colors';
import { Ionicons } from '@expo/vector-icons';

interface TimelineProps {
  status: BookingStatus;
}

const STEPS: Array<{ key: BookingStatus[]; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { key: [BookingStatus.CONFIRMED, BookingStatus.ASSIGNED], label: 'Confirmed', icon: 'checkmark-circle' },
  { key: [BookingStatus.ASSIGNED, BookingStatus.TRAVELLING], label: 'On The Way', icon: 'car-sport' },
  { key: [BookingStatus.ARRIVED, BookingStatus.IN_PROGRESS], label: 'At Doorstep', icon: 'location' },
  { key: [BookingStatus.IN_PROGRESS], label: 'Washing', icon: 'water' },
  { key: [BookingStatus.COMPLETED], label: 'Finished', icon: 'sparkles' },
];

export function BookingStatusTimeline({ status }: TimelineProps) {
  if (status === BookingStatus.CANCELLED) {
    return (
      <View style={styles.cancelledBox}>
        <Ionicons name="close-circle" size={20} color={Colors.danger} />
        <Text style={styles.cancelledText}>This booking has been cancelled.</Text>
      </View>
    );
  }

  const getStepIndex = (current: BookingStatus): number => {
    switch (current) {
      case BookingStatus.CONFIRMED:
        return 0;
      case BookingStatus.ASSIGNED:
      case BookingStatus.PARTNER_ACCEPTED:
        return 1;
      case BookingStatus.TRAVELLING:
        return 1;
      case BookingStatus.ARRIVED:
        return 2;
      case BookingStatus.IN_PROGRESS:
        return 3;
      case BookingStatus.COMPLETED:
        return 4;
      default:
        return 0;
    }
  };

  const currentIndex = getStepIndex(status);

  return (
    <View style={styles.container}>
      <View style={styles.stepsRow}>
        {STEPS.map((step, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const color = isDone || isCurrent ? Colors.primary : '#CBD5E1';

          return (
            <React.Fragment key={step.label}>
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.circle,
                    {
                      borderColor: color,
                      backgroundColor: isDone || isCurrent ? Colors.primaryLight : '#F8FAFC',
                    },
                  ]}
                >
                  <Ionicons name={step.icon} size={14} color={color} />
                </View>
                <Text
                  style={[
                    styles.label,
                    {
                      color: isCurrent ? Colors.primary : isDone ? Colors.text : Colors.textMuted,
                      fontWeight: isCurrent ? '700' : '500',
                    },
                  ]}
                >
                  {step.label}
                </Text>
              </View>

              {idx < STEPS.length - 1 && (
                <View
                  style={[
                    styles.line,
                    { backgroundColor: idx < currentIndex ? Colors.primary : '#E2E8F0' },
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 12 },
  stepsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', width: 60 },
  circle: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', marginBottom: 4,
  },
  line: { flex: 1, height: 2, marginTop: -18, marginHorizontal: 2 },
  label: { fontSize: 10, textAlign: 'center' },
  cancelledBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.dangerLight, padding: 12, borderRadius: 10,
  },
  cancelledText: { color: Colors.danger, fontSize: 13, fontWeight: '600' },
});
