import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/auth-context';
import { useBookingCart } from '../../lib/cart-store';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Service, Vehicle, VehicleType, VehicleSize, formatMinorUnits } from '@autowra/shared-types';

const REAL_WORLD_FALLBACK_SERVICES: Service[] = [
  {
    id: 'svc_real_car_1',
    categoryId: 'cat_spa',
    categoryName: 'Full Spa',
    slug: 'deep-interior-steam-foam-spa',
    name: 'Deep Interior Steam & Exterior Foam Spa',
    shortDescription: 'Complete 360° cabin rejuvenation with high-pressure foam wash',
    description: 'High-pressure snow foam exterior wash, tyre glossing, antibacterial cabin steaming, seat shampooing, and roof lining cleaning.',
    vehicleType: VehicleType.CAR,
    categorySlug: 'full-spa',
    eligibleVehicleSizes: [VehicleSize.HATCHBACK, VehicleSize.SEDAN, VehicleSize.SUV, VehicleSize.LUXURY],
    includedTasks: [
      'High-Pressure Snow Foam Bath',
      'Cabin Antibacterial Steam Fumigation',
      'Deep Carpet & Seat Extraction',
      'Tyre & Trim UV Protection',
    ],
    basePriceMinor: 149900,
    durationMinutes: 75,
    sizePrices: [],
    addons: [],
    taxPercent: 18,
    isPopular: true,
    isActive: true,
    sortOrder: 1,
    imageUrl: null,
  },
  {
    id: 'svc_real_car_2',
    categoryId: 'cat_exterior',
    categoryName: 'Exterior Wash',
    slug: 'eco-wash-carnauba-wax',
    name: 'Eco Exterior Wash & Carnauba Wax',
    shortDescription: 'High-gloss exterior wash saving 150L water per wash',
    description: 'Waterless scratch-free polymer wash, micro-fiber buffing, Brazilian Carnauba wax polish, and glass rain-repellent.',
    vehicleType: VehicleType.CAR,
    categorySlug: 'exterior',
    eligibleVehicleSizes: [VehicleSize.HATCHBACK, VehicleSize.SEDAN, VehicleSize.SUV, VehicleSize.LUXURY],
    includedTasks: [
      'Polymer Waterless Bath',
      'Rim Brake Dust Degreasing',
      'Hand-applied Carnauba Wax Buff',
      'Tyre High-Gloss Finish',
    ],
    basePriceMinor: 69900,
    durationMinutes: 45,
    sizePrices: [],
    addons: [],
    taxPercent: 18,
    isPopular: true,
    isActive: true,
    sortOrder: 2,
    imageUrl: null,
  },
  {
    id: 'svc_real_car_3',
    categoryId: 'cat_detailing',
    categoryName: 'Detailing',
    slug: 'ceramic-shield-express',
    name: 'Signature Ceramic Wax & Paint Decontamination',
    shortDescription: 'Clay bar treatment & hydrophobic ceramic coat for 6-month shine',
    description: 'Industrial fallout clay bar decontamination, 3M machine buffing, and high-hydrophobic ceramic liquid wax.',
    vehicleType: VehicleType.CAR,
    categorySlug: 'detailing',
    eligibleVehicleSizes: [VehicleSize.HATCHBACK, VehicleSize.SEDAN, VehicleSize.SUV, VehicleSize.LUXURY],
    includedTasks: [
      'Clay Bar Paint Decontamination',
      'Single-Stage Gloss Enhancement',
      'Hydrophobic Ceramic Shield',
      'Interior Deep Vacuum',
    ],
    basePriceMinor: 249900,
    durationMinutes: 120,
    sizePrices: [],
    addons: [],
    taxPercent: 18,
    isPopular: false,
    isActive: true,
    sortOrder: 3,
    imageUrl: null,
  },
  {
    id: 'svc_real_bike_1',
    categoryId: 'cat_bike',
    categoryName: 'Bike Spa',
    slug: 'superbike-spa-chain-lube',
    name: 'Superbike Spa & Motul Chain Lube',
    shortDescription: 'High-pressure foam wash with chain degrease and Motul lube',
    description: 'Specialist motorcycle wash with chain clean, Motul C2/C1 chain lubrication, engine fins degreasing, and teflon tank polish.',
    vehicleType: VehicleType.BIKE,
    categorySlug: 'bike-spa',
    eligibleVehicleSizes: [VehicleSize.BIKE_SMALL, VehicleSize.BIKE_MEDIUM, VehicleSize.BIKE_LARGE],
    includedTasks: [
      'Pressure Foam Bath',
      'Chain Degrease & Motul Lube',
      'Engine Fin De-greasing',
      'Tank Scratch Buffing',
    ],
    basePriceMinor: 49900,
    durationMinutes: 40,
    sizePrices: [],
    addons: [],
    taxPercent: 18,
    isPopular: true,
    isActive: true,
    sortOrder: 4,
    imageUrl: null,
  },
  {
    id: 'svc_real_bike_2',
    categoryId: 'cat_bike',
    categoryName: 'Bike Spa',
    slug: 'standard-commuter-bike-wash',
    name: 'Standard Doorstep Two-Wheeler Wash',
    shortDescription: 'Quick, high-gloss foam bath for scooters & commuter bikes',
    description: 'Quick exterior pressure rinse, foam bath, mirror & visor cleaning, and tyre shine at your doorstep.',
    vehicleType: VehicleType.BIKE,
    categorySlug: 'bike-spa',
    eligibleVehicleSizes: [VehicleSize.BIKE_SMALL, VehicleSize.BIKE_MEDIUM],
    includedTasks: [
      'Doorstep Foam Wash',
      'Visor & Mirror Clean',
      'Tyre Black Dressing',
    ],
    basePriceMinor: 29900,
    durationMinutes: 25,
    sizePrices: [],
    addons: [],
    taxPercent: 18,
    isPopular: false,
    isActive: true,
    sortOrder: 5,
    imageUrl: null,
  },
];

const DEFAULT_DEMO_VEHICLE: Vehicle = {
  id: 'veh_demo_creta',
  customerId: 'usr_cust_demo_neha',
  type: VehicleType.CAR,
  size: VehicleSize.SUV,
  make: 'Hyundai',
  model: 'Creta SX (O)',
  color: 'Polar White',
  registrationNumber: 'KA 03 MX 4412',
  nickname: 'My Creta',
  isDefault: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { vehicle: currentVehicle, setVehicle, setService } = useBookingCart();

  const [services, setServices] = useState<Service[]>(REAL_WORLD_FALLBACK_SERVICES);
  const [vehicles, setVehicles] = useState<Vehicle[]>([DEFAULT_DEMO_VEHICLE]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'CAR' | 'BIKE'>('ALL');

  const loadData = async () => {
    try {
      const [servicesRes, vehiclesRes] = await Promise.allSettled([
        api.listServices(),
        user ? api.listVehicles() : Promise.resolve({ items: [] }),
      ]);

      if (servicesRes.status === 'fulfilled' && servicesRes.value?.items && servicesRes.value.items.length > 0) {
        setServices(servicesRes.value.items);
      }
      if (vehiclesRes.status === 'fulfilled' && vehiclesRes.value?.items && vehiclesRes.value.items.length > 0) {
        setVehicles(vehiclesRes.value.items);
        if (!currentVehicle) {
          const defaultV = vehiclesRes.value.items.find((v) => v.isDefault) ?? vehiclesRes.value.items[0]!;
          setVehicle(defaultV);
        }
      } else if (!currentVehicle) {
        setVehicle(DEFAULT_DEMO_VEHICLE);
      }
    } catch (e) {
      console.warn('Backend offline, using fallback catalog:', e);
      if (!currentVehicle) setVehicle(DEFAULT_DEMO_VEHICLE);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!currentVehicle) {
      setVehicle(DEFAULT_DEMO_VEHICLE);
    }
    loadData();
  }, [user]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const filteredServices = services.filter((s) => {
    if (selectedFilter === 'CAR') return s.vehicleType === VehicleType.CAR;
    if (selectedFilter === 'BIKE') return s.vehicleType === VehicleType.BIKE;
    return true;
  });

  const handleSelectService = (service: Service) => {
    setService(service);
    if (!currentVehicle) {
      router.push('/booking/service-select');
    } else {
      router.push('/booking/addons');
    }
  };

  const handleQuickBook = (type: 'CAR' | 'BIKE') => {
    setSelectedFilter(type);
    const targetService = services.find((s) => s.vehicleType === type) ?? services[0]!;
    handleSelectService(targetService);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <View>
            <View style={styles.locationRow}>
              <Ionicons name="location-sharp" size={16} color={Colors.primary} />
              <Text style={styles.locationText}>Bengaluru • Indiranagar</Text>
              <Ionicons name="chevron-down" size={14} color={Colors.textSecondary} />
            </View>
            <Text style={styles.greetingText}>
              {user ? `Hey, ${user.name || 'Neha'}!` : 'Doorstep Detailing'}
            </Text>
          </View>
          {!user ? (
            <TouchableOpacity onPress={() => router.push('/(auth)/login')} style={styles.loginPill}>
              <Text style={styles.loginPillText}>Sign In</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => router.push('/(tabs)/profile')} style={styles.avatarPill}>
              <Ionicons name="person-circle" size={32} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Selected Vehicle Card */}
        <Card style={styles.vehicleCard}>
          <View style={styles.vehicleRow}>
            <View style={styles.vehicleIconCircle}>
              <Ionicons
                name={currentVehicle?.type === VehicleType.BIKE ? 'bicycle' : 'car'}
                size={24}
                color={Colors.primary}
              />
            </View>
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.vehicleLabel}>Active Vehicle</Text>
              <Text style={styles.vehicleTitle}>
                {currentVehicle ? `${currentVehicle.make} ${currentVehicle.model}` : 'Hyundai Creta SX (O)'}
              </Text>
              <Text style={styles.vehiclePlate}>
                {currentVehicle?.registrationNumber || 'KA 03 MX 4412'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(tabs)/profile')} style={styles.switchVehicleBtn}>
              <Text style={styles.switchVehicleText}>Switch</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Quick Booking CTAs */}
        <View style={styles.quickActionRow}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => handleQuickBook('CAR')}
            style={[styles.quickActionCard, { backgroundColor: '#1E293B' }]}
          >
            <View style={styles.quickIconCircle}>
              <Ionicons name="car-sport" size={24} color="#60A5FA" />
            </View>
            <Text style={styles.quickTitle}>Book Car Wash</Text>
            <Text style={styles.quickSub}>From ₹699 • Foam & Steam</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => handleQuickBook('BIKE')}
            style={[styles.quickActionCard, { backgroundColor: '#0F172A' }]}
          >
            <View style={styles.quickIconCircle}>
              <Ionicons name="bicycle" size={24} color="#FBBF24" />
            </View>
            <Text style={styles.quickTitle}>Book Bike Wash</Text>
            <Text style={styles.quickSub}>From ₹299 • Chain Lube</Text>
          </TouchableOpacity>
        </View>

        {/* Promo Banner */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/(tabs)/subscriptions')}
          style={styles.heroBanner}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>AUTOWRA PASS • 35% OFF</Text>
            </View>
            <Text style={styles.heroTitle}>Unlimited Doorstep Shine</Text>
            <Text style={styles.heroSubtitle}>
              VIP slot reservation, priority technician arrival & free monsoon ceramic coats.
            </Text>
          </View>
          <View style={styles.heroIconBox}>
            <Ionicons name="sparkles" size={32} color="#FBBF24" />
          </View>
        </TouchableOpacity>

        {/* How It Works Banner */}
        <View style={styles.howItWorksCard}>
          <Text style={styles.howItWorksTitle}>How Doorstep Wash Works</Text>
          <View style={styles.stepGrid}>
            <View style={styles.howStep}>
              <View style={styles.stepNumCircle}><Text style={styles.stepNumText}>1</Text></View>
              <Text style={styles.stepDesc}>Pick slot at home or office</Text>
            </View>
            <View style={styles.howStep}>
              <View style={styles.stepNumCircle}><Text style={styles.stepNumText}>2</Text></View>
              <Text style={styles.stepDesc}>Van arrives with power & water</Text>
            </View>
            <View style={styles.howStep}>
              <View style={styles.stepNumCircle}><Text style={styles.stepNumText}>3</Text></View>
              <Text style={styles.stepDesc}>60-min detailing & showroom shine</Text>
            </View>
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Popular Detailing Packages</Text>
          <View style={styles.pillRow}>
            {(['ALL', 'CAR', 'BIKE'] as const).map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedFilter(cat)}
                style={[styles.pill, selectedFilter === cat && styles.pillActive]}
              >
                <Text style={[styles.pillText, selectedFilter === cat && styles.pillTextActive]}>
                  {cat === 'ALL' ? 'All Packages' : cat === 'CAR' ? 'Cars & SUVs' : 'Motorcycles'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Services List */}
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginVertical: 32 }} />
        ) : (
          <View style={styles.serviceList}>
            {filteredServices.map((service) => (
              <Card key={service.id} style={styles.serviceCard}>
                <View style={styles.serviceHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.badgeRow}>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText}>{service.vehicleType}</Text>
                      </View>
                      <View style={styles.durationBadge}>
                        <Ionicons name="time-outline" size={12} color={Colors.textSecondary} />
                        <Text style={styles.durationText}>{service.durationMinutes} mins</Text>
                      </View>
                      {service.isPopular && (
                        <View style={styles.popularBadge}>
                          <Text style={styles.popularText}>★ MOST POPULAR</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.serviceName}>{service.name}</Text>
                    <Text style={styles.serviceDesc} numberOfLines={2}>
                      {service.description}
                    </Text>
                  </View>
                </View>

                {service.includedTasks && service.includedTasks.length > 0 && (
                  <View style={styles.checklist}>
                    {service.includedTasks.slice(0, 3).map((task, idx) => (
                      <View key={idx} style={styles.checkItem}>
                        <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                        <Text style={styles.checkText}>{task}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.serviceFooter}>
                  <View>
                    <Text style={styles.startsAt}>Doorstep Price</Text>
                    <Text style={styles.servicePrice}>{formatMinorUnits(service.basePriceMinor)}</Text>
                  </View>
                  <Button title="Book Wash" size="sm" onPress={() => handleSelectService(service)} />
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Trust Badges */}
        <View style={styles.trustBanner}>
          <View style={styles.trustItem}>
            <Ionicons name="shield-checkmark" size={20} color={Colors.success} />
            <Text style={styles.trustTitle}>₹10,000 Damage Cover</Text>
            <Text style={styles.trustDesc}>Free re-wash guarantee</Text>
          </View>
          <View style={styles.trustItem}>
            <Ionicons name="leaf" size={20} color={Colors.primary} />
            <Text style={styles.trustTitle}>100% Eco-Friendly</Text>
            <Text style={styles.trustDesc}>Saves 150L water/wash</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  greetingText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
    letterSpacing: -0.3,
  },
  loginPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.primary,
  },
  loginPillText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  avatarPill: {
    padding: 2,
  },
  vehicleCard: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vehicleIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  vehicleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  vehiclePlate: {
    fontSize: 12,
    color: '#64748B',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  switchVehicleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  switchVehicleText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  quickActionCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  quickIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  heroBanner: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  heroBadgeText: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
    lineHeight: 16,
  },
  heroIconBox: {
    marginLeft: 12,
  },
  howItWorksCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  howItWorksTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  stepGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  howStep: {
    flex: 1,
    alignItems: 'center',
  },
  stepNumCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  stepNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  stepDesc: {
    fontSize: 10,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 13,
  },
  filterSection: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  pillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  serviceList: {
    gap: 12,
  },
  serviceCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  serviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  categoryBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  categoryBadgeText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '800',
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  durationText: {
    fontSize: 11,
    color: '#64748B',
  },
  popularBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  popularText: {
    color: '#B45309',
    fontSize: 9,
    fontWeight: '800',
  },
  serviceName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  serviceDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  checklist: {
    marginTop: 10,
    gap: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkText: {
    fontSize: 11,
    color: '#475569',
  },
  serviceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  startsAt: {
    fontSize: 10,
    color: '#64748B',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  servicePrice: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  trustBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  trustItem: {
    flex: 1,
    alignItems: 'center',
    textAlign: 'center',
  },
  trustTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 4,
  },
  trustDesc: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
});
