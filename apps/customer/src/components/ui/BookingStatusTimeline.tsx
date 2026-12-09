import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BookingStatus } from '@autowra/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';

interface TimelineProps {
  status: BookingStatus;
}

const STEPS: Array<{ label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { label: 'Confirmed', icon: 'checkmark-circle' },
  { label: 'Assigned', icon: 'person-add' },
  { label: 'On Way', icon: 'car-sport' },
  { label: 'Arrived', icon: 'location' },
  { label: 'Washing', icon: 'water' },
  { label: 'Done', icon: 'sparkles' },
];

export function BookingStatusTimeline({ status }: TimelineProps) {
  if (status === BookingStatus.CANCELLED) {
    return (
      <View style={styles.alertBoxDanger}>
        <Ionicons name="close-circle" size={20} color={Colors.danger} />
        <Text style={styles.alertTextDanger}>This booking has been cancelled.</Text>
      </View>
    );
  }

  if (status === BookingStatus.PENDING_PAYMENT) {
    return (
      <View style={styles.alertBoxWarning}>
        <Ionicons name="card-outline" size={20} color={Colors.warning} />
        <Text style={styles.alertTextWarning}>Awaiting payment completion to confirm this slot.</Text>
      </View>
    );
  }

  const getStepIndex = (current: BookingStatus): number => {
    switch (current) {
      case BookingStatus.CONFIRMED:
      case BookingStatus.NO_PARTNER_FOUND:
        return 0;
      case BookingStatus.ASSIGNED:
      case BookingStatus.PARTNER_ACCEPTED:
        return 1;
      case BookingStatus.TRAVELLING:
        return 2;
      case BookingStatus.ARRIVED:
        return 3;
      case BookingStatus.IN_PROGRESS:
        return 4;
      case BookingStatus.COMPLETED:
        return 5;
      default:
        return 0;
    }
  };

  const currentIndex = getStepIndex(status);

  return (
    <View style={styles.container}>
      {status === BookingStatus.NO_PARTNER_FOUND ? (
        <View style={[styles.alertBoxWarning, { marginBottom: 12 }]}>
          <Ionicons name="time-outline" size={18} color={Colors.warning} />
          <Text style={styles.alertTextWarning}>
            All nearby partners are busy right now. Dispatch is prioritizing your booking.
          </Text>
        </View>
      ) : null}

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
                  <Ionicons name={step.icon} size={13} color={color} />
                </View>
                <Text
                  style={[
                    styles.label,
                    {
                      color: isCurrent ? Colors.primary : isDone ? Colors.text : Colors.textMuted,
                      fontWeight: isCurrent ? '700' : '500',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {step.label}
                </Text>
              </View>

              {idx < STEPS.length - 1 ? (
                <View
                  style={[
                    styles.line,
                    { backgroundColor: idx < currentIndex ? Colors.primary : '#E2E8F0' },
                  ]}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 8 },
  stepsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', width: 48 },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  label: { fontSize: 10, textAlign: 'center' },
  line: { flex: 1, height: 2, marginBottom: 16, marginHorizontal: 1 },
  alertBoxDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.dangerLight,
    padding: 12,
    borderRadius: 10,
  },
  alertTextDanger: { color: Colors.danger, fontSize: 13, fontWeight: '600', flex: 1 },
  alertBoxWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.warningLight,
    padding: 12,
    borderRadius: 10,
  },
  alertTextWarning: { color: '#92400E', fontSize: 12, fontWeight: '600', flex: 1 },
});
