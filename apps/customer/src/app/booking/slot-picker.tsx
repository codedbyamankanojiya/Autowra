import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Address, AvailabilitySlot } from '@autowra/shared-types';
import { useBookingCart } from '../../lib/cart-store';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

function formatLocalYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function SlotPickerScreen() {
  const router = useRouter();
  const {
    service,
    address: selectedAddress,
    setAddress,
    slot: selectedSlot,
    setSlot,
  } = useBookingCart();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);

  const [days, setDays] = useState<{ date: string; dayLabel: string; monthLabel: string }[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    const dateList: { date: string; dayLabel: string; monthLabel: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const localDate = formatLocalYmd(d);
      const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString('en-IN', { weekday: 'short' });
      const monthLabel = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      dateList.push({ date: localDate, dayLabel, monthLabel });
    }
    setDays(dateList);
    if (dateList[0]) {
      setSelectedDate(dateList[0].date);
    }
  }, []);

  const loadAddresses = useCallback(async () => {
    try {
      setLoadingAddresses(true);
      const res = await api.listAddresses();
      const items = res.items || [];
      setAddresses(items);
      if (items.length > 0 && (!selectedAddress || !items.some((a) => a.id === selectedAddress.id))) {
        const defaultAddr = items.find((a) => a.isDefault) || items[0]!;
        setAddress(defaultAddr);
      }
    } catch (e) {
      console.warn('Failed loading addresses', e);
    } finally {
      setLoadingAddresses(false);
    }
  }, [selectedAddress, setAddress]);

  useFocusEffect(
    useCallback(() => {
      void loadAddresses();
    }, [loadAddresses]),
  );

  useEffect(() => {
    let active = true;
    async function loadSlots() {
      if (!selectedDate || !service || !selectedAddress) {
        setSlots([]);
        setAvailabilityMessage(null);
        return;
      }
      setLoadingSlots(true);
      setAvailabilityMessage(null);
      try {
        const res = await api.getAvailability({
          serviceId: service.id,
          date: selectedDate,
          addressId: selectedAddress.id,
        });
        if (!active) return;

        const dayData = res.days?.find((d) => d.date === selectedDate);
        setSlots(dayData?.slots ?? []);
        setAvailabilityMessage(res.message ?? null);
      } catch (e) {
        if (!active) return;
        setSlots([]);
        setAvailabilityMessage(getErrorMessage(e, 'Could not fetch live arrival slots.'));
      } finally {
        if (active) setLoadingSlots(false);
      }
    }

    void loadSlots();
    return () => {
      active = false;
    };
  }, [selectedDate, selectedAddress, service]);

  const handleContinue = () => {
    if (!selectedAddress) {
      Alert.alert('Address Required', 'Please select or add a service address.');
      return;
    }
    if (!selectedSlot) {
      Alert.alert('Slot Required', 'Please select a wash arrival time slot.');
      return;
    }
    router.push('/booking/review');
  };

  const formatSlotTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return isoString;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Address Selection */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>1. Service Address</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
              <Text style={styles.addAddressLink}>+ Manage</Text>
            </TouchableOpacity>
          </View>

          {loadingAddresses ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 12 }} />
          ) : addresses.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="location-outline" size={28} color={Colors.textMuted} />
              <Text style={styles.emptyCardText}>No saved addresses found.</Text>
              <Button
                title="Add Address in Profile"
                size="sm"
                onPress={() => router.push('/(tabs)/profile')}
                style={{ marginTop: 8 }}
              />
            </Card>
          ) : (
            <View style={{ gap: 8 }}>
              {addresses.map((addr) => {
                const isSelected = selectedAddress?.id === addr.id;
                return (
                  <TouchableOpacity
                    key={addr.id}
                    activeOpacity={0.8}
                    onPress={() => setAddress(addr)}
                  >
                    <Card
                      style={[
                        styles.addressCard,
                        isSelected ? styles.addressCardSelected : null,
                      ]}
                    >
                      <View style={styles.addressRow}>
                        <View
                          style={[
                            styles.radio,
                            isSelected ? styles.radioSelected : null,
                          ]}
                        >
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.labelBadge}>
                            <Text style={styles.labelText}>{addr.label}</Text>
                          </View>
                          <Text style={styles.addressLine1}>{addr.line1}</Text>
                          <Text style={styles.addressCity}>
                            {addr.city}, {addr.postalCode}
                          </Text>
                        </View>
                      </View>
                    </Card>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Date Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Choose Wash Date</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayScroll}
          >
            {days.map((d) => {
              const isSelected = selectedDate === d.date;
              return (
                <TouchableOpacity
                  key={d.date}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedDate(d.date);
                    setSlot(null, d.date);
                  }}
                  style={[styles.dayCard, isSelected ? styles.dayCardSelected : null]}
                >
                  <Text style={[styles.dayLabel, isSelected ? styles.dayTextSelected : null]}>
                    {d.dayLabel}
                  </Text>
                  <Text style={[styles.monthLabel, isSelected ? styles.dayTextSelected : null]}>
                    {d.monthLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Time Slot Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Specialist Arrival Window</Text>
          {loadingSlots ? (
            <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 20 }} />
          ) : slots.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="time-outline" size={28} color={Colors.textMuted} />
              <Text style={styles.emptyCardText}>
                {availabilityMessage || 'No slots open for this date and location. Try another day.'}
              </Text>
            </Card>
          ) : (
            <View style={styles.slotsGrid}>
              {slots.map((s, idx) => {
                const isSelected =
                  selectedSlot?.startTime === s.startTime &&
                  selectedSlot?.endTime === s.endTime;
                const isAvailable = s.available && s.capacity > s.booked;

                return (
                  <TouchableOpacity
                    key={idx}
                    disabled={!isAvailable}
                    activeOpacity={0.8}
                    onPress={() => setSlot(s, selectedDate)}
                    style={[
                      styles.slotCard,
                      isSelected ? styles.slotCardSelected : null,
                      !isAvailable ? styles.slotCardDisabled : null,
                    ]}
                  >
                    <Ionicons
                      name="time"
                      size={14}
                      color={isSelected ? Colors.primary : isAvailable ? Colors.text : Colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.slotText,
                        isSelected ? styles.slotTextSelected : null,
                        !isAvailable ? styles.slotTextDisabled : null,
                      ]}
                    >
                      {formatSlotTime(s.startTime)} - {formatSlotTime(s.endTime)}
                    </Text>
                    {!isAvailable && <Text style={styles.bookedTag}>Full</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <Button
          title="Review Order & Pricing"
          size="lg"
          onPress={handleContinue}
          style={{ width: '100%' }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  addAddressLink: {
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '700',
  },
  addressCard: {
    padding: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  addressCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F8FAFF',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  labelBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  labelText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  addressLine1: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  addressCity: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  dayScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  dayCard: {
    width: 72,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  dayCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  dayTextSelected: {
    color: '#FFFFFF',
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '48%',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  slotCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F8FAFF',
  },
  slotCardDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.6,
  },
  slotText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  slotTextSelected: {
    color: Colors.primary,
  },
  slotTextDisabled: {
    color: Colors.textMuted,
  },
  bookedTag: {
    fontSize: 10,
    color: Colors.danger,
    fontWeight: '800',
    marginLeft: 'auto',
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 6,
  },
  emptyCardText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
