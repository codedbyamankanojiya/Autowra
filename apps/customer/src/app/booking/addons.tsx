import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useBookingCart } from '../../lib/cart-store';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ServiceAddon, formatMinorUnits } from '@autowra/shared-types';

export default function AddonsScreen() {
  const router = useRouter();
  const { service, vehicle, addons: selectedAddons, toggleAddon } = useBookingCart();

  const [availableAddons, setAvailableAddons] = useState<ServiceAddon[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAddons() {
      if (!service) {
        router.replace('/booking/service-select');
        return;
      }

      try {
        if (service.addons && service.addons.length > 0) {
          setAvailableAddons(service.addons);
        } else {
          const freshService = await api.getService(service.id);
          if (freshService && freshService.addons) {
            setAvailableAddons(freshService.addons);
          }
        }
      } catch (err) {
        console.warn('Error fetching addons', err);
      } finally {
        setLoading(false);
      }
    }

    void loadAddons();
  }, [router, service]);

  if (!service || !vehicle) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.errorText}>No service or vehicle selected.</Text>
        <Button
          title="Choose Service"
          onPress={() => router.replace('/booking/service-select')}
          style={{ marginTop: 16 }}
        />
      </SafeAreaView>
    );
  }

  const basePriceMinor = service.basePriceMinor || 0;
  const addonsTotalMinor = selectedAddons.reduce((sum, a) => sum + (a.priceMinor || 0), 0);
  const currentTotal = basePriceMinor + addonsTotalMinor;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Selected Service Card */}
        <Card style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.vehicleSubtitle}>
                {vehicle.make} {vehicle.model} ({vehicle.type})
              </Text>
              <Text style={styles.serviceTitle}>{service.name}</Text>
            </View>
            <Text style={styles.basePriceText}>{formatMinorUnits(basePriceMinor)}</Text>
          </View>
          <View style={styles.durationRow}>
            <Ionicons name="time-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.durationText}>{service.durationMinutes} mins base wash</Text>
          </View>
        </Card>

        {/* Section title */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Customize with Add-ons</Text>
          <Text style={styles.sectionSubtitle}>
            Recommended enhancements for extra gloss and interior hygiene.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 32 }} />
        ) : availableAddons.length === 0 ? (
          <Card style={styles.emptyAddonsCard}>
            <Ionicons name="sparkles-outline" size={32} color={Colors.textMuted} />
            <Text style={styles.emptyAddonsText}>
              No extra add-ons required for this package. All key detailing steps are included!
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {availableAddons.map((addon) => {
              const isSelected = selectedAddons.some((a) => a.id === addon.id);

              return (
                <TouchableOpacity
                  key={addon.id}
                  activeOpacity={0.8}
                  onPress={() => toggleAddon(addon)}
                >
                  <Card
                    style={[
                      styles.addonCard,
                      isSelected ? styles.addonCardSelected : null,
                    ]}
                  >
                    <View style={styles.addonInfo}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.addonName}>{addon.name}</Text>
                        <Text style={styles.addonDesc}>{addon.description}</Text>
                        <View style={styles.addonMeta}>
                          <Ionicons name="time-outline" size={12} color={Colors.textMuted} />
                          <Text style={styles.addonMetaText}>+{addon.durationMinutes} mins</Text>
                        </View>
                      </View>
                      <View style={styles.addonAction}>
                        <Text style={styles.addonPrice}>{formatMinorUnits(addon.priceMinor)}</Text>
                        <View
                          style={[
                            styles.checkbox,
                            isSelected ? styles.checkboxChecked : null,
                          ]}
                        >
                          {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                        </View>
                      </View>
                    </View>
                  </Card>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Footer CTA */}
      <View style={styles.footer}>
        <View style={styles.footerTotal}>
          <Text style={styles.footerTotalLabel}>Estimated Subtotal</Text>
          <Text style={styles.footerTotalAmount}>{formatMinorUnits(currentTotal)}</Text>
        </View>
        <Button
          title="Continue to Schedule"
          size="lg"
          onPress={() => router.push('/booking/slot-picker')}
          style={{ flex: 1 }}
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
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: Colors.background,
  },
  errorText: {
    fontSize: 16,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: '#0B1220',
    borderColor: '#1E293B',
    padding: 16,
    marginBottom: 20,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  vehicleSubtitle: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  serviceTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  basePriceText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  addonCard: {
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  addonCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F8FAFF',
  },
  addonInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  addonName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  addonDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  addonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  addonMetaText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  addonAction: {
    alignItems: 'flex-end',
    gap: 8,
  },
  addonPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  emptyAddonsCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  emptyAddonsText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 16,
  },
  footerTotal: {
    justifyContent: 'center',
  },
  footerTotalLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  footerTotalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.primary,
  },
});

