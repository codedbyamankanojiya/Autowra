import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useBookingCart } from '../../lib/cart-store';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Vehicle, Service, VehicleType, formatMinorUnits } from '@autowra/shared-types';

export default function ServiceSelectScreen() {
  const router = useRouter();
  const { vehicle: cartVehicle, setVehicle, setService } = useBookingCart();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(cartVehicle?.id ?? null);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingServices, setLoadingServices] = useState(true);

  const loadVehicles = useCallback(async () => {
    try {
      setLoadingVehicles(true);
      const res = await api.listVehicles();
      const items = res.items || [];
      setVehicles(items);
      setSelectedVehicleId((prev) => {
        if (prev && items.some((v) => v.id === prev)) return prev;
        if (cartVehicle && items.some((v) => v.id === cartVehicle.id)) return cartVehicle.id;
        return (items.find((v) => v.isDefault) ?? items[0])?.id ?? null;
      });
    } catch (err) {
      console.error('Failed to load vehicles:', err);
    } finally {
      setLoadingVehicles(false);
    }
  }, [cartVehicle]);

  useFocusEffect(
    useCallback(() => {
      void loadVehicles();
    }, [loadVehicles]),
  );

  useEffect(() => {
    const selectedV = vehicles.find((v) => v.id === selectedVehicleId);
    if (!selectedV) {
      setServices([]);
      setLoadingServices(false);
      return;
    }
    let active = true;
    setLoadingServices(true);
    void api
      .listServices({ vehicleType: selectedV.type })
      .then((res) => {
        if (active) setServices(res.items || []);
      })
      .catch((err) => {
        console.error('Failed to load services:', err);
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });
    return () => {
      active = false;
    };
  }, [selectedVehicleId, vehicles]);

  const handleSelectVehicle = (v: Vehicle) => {
    setSelectedVehicleId(v.id);
  };

  const handleSelectService = (svc: Service) => {
    const selectedV = vehicles.find((v) => v.id === selectedVehicleId);
    if (selectedV) {
      setVehicle(selectedV);
    }
    setService(svc);
    router.push('/booking/addons');
  };

  const getVehicleLabel = (v: Vehicle) => {
    if (v.nickname) return v.nickname;
    if (v.make && v.model) return `${v.make} ${v.model}`;
    return v.registrationNumber || v.type;
  };

  const getVehicleIcon = (type: VehicleType): keyof typeof Ionicons.glyphMap => {
    return type === VehicleType.BIKE ? 'bicycle' : 'car';
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Vehicle Selector */}
        <Text style={styles.sectionTitle}>1. Select Your Vehicle</Text>
        {loadingVehicles ? (
          <ActivityIndicator size="small" color={Colors.primary} style={styles.loader} />
        ) : vehicles.length === 0 ? (
          <Card style={styles.emptyState}>
            <Ionicons name="car-outline" size={36} color={Colors.textSecondary} />
            <Text style={styles.emptyText}>No vehicles in garage. Please add one first.</Text>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.addVehicleBtn}
            >
              <Text style={styles.addVehicleBtnText}>+ Add Vehicle in Garage</Text>
            </TouchableOpacity>
          </Card>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.vehicleRow}
          >
            {vehicles.map((v) => {
              const isSelected = v.id === selectedVehicleId;
              return (
                <TouchableOpacity
                  key={v.id}
                  style={[styles.vehicleChip, isSelected && styles.vehicleChipSelected]}
                  onPress={() => handleSelectVehicle(v)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={getVehicleIcon(v.type)}
                    size={20}
                    color={isSelected ? '#FFFFFF' : Colors.text}
                  />
                  <Text
                    style={[styles.vehicleChipText, isSelected && styles.vehicleChipTextSelected]}
                    numberOfLines={1}
                  >
                    {getVehicleLabel(v)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Services */}
        <Text style={styles.sectionTitle}>2. Choose Wash Package</Text>
        {loadingServices ? (
          <ActivityIndicator size="small" color={Colors.primary} style={styles.loader} />
        ) : services.length === 0 ? (
          <Card style={styles.emptyState}>
            <Ionicons name="construct-outline" size={36} color={Colors.textSecondary} />
            <Text style={styles.emptyText}>No packages available for this vehicle type.</Text>
          </Card>
        ) : (
          <View style={styles.serviceList}>
            {services.map((svc) => (
              <TouchableOpacity
                key={svc.id}
                activeOpacity={0.7}
                onPress={() => handleSelectService(svc)}
              >
                <Card style={styles.serviceCard}>
                  <View style={styles.serviceCardContent}>
                    <View style={styles.serviceIcon}>
                      <Ionicons
                        name={svc.vehicleType === VehicleType.BIKE ? 'bicycle' : 'car-sport'}
                        size={24}
                        color={Colors.primary}
                      />
                    </View>
                    <View style={styles.serviceInfo}>
                      <Text style={styles.serviceName}>{svc.name}</Text>
                      <Text style={styles.serviceDesc} numberOfLines={2}>
                        {svc.description}
                      </Text>
                      <View style={styles.serviceMeta}>
                        <View style={styles.metaItem}>
                          <Ionicons name="time-outline" size={13} color={Colors.textSecondary} />
                          <Text style={styles.metaText}>{svc.durationMinutes} mins</Text>
                        </View>
                        <Text style={styles.servicePrice}>
                          Starts at {formatMinorUnits(svc.basePriceMinor)}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 12,
    marginTop: 8,
  },
  loader: {
    marginVertical: 24,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  addVehicleBtn: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
  },
  addVehicleBtnText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  vehicleRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 16,
  },
  vehicleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  vehicleChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  vehicleChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    maxWidth: 140,
  },
  vehicleChipTextSelected: {
    color: '#FFFFFF',
  },
  serviceList: {
    gap: 12,
  },
  serviceCard: {
    padding: 0,
  },
  serviceCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  serviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  serviceDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
    lineHeight: 16,
  },
  serviceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  servicePrice: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
});
