import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  VehicleType,
  formatMinorUnits,
  type Address,
  type AppNotification,
  type BookingSummary,
  type Coupon,
  type Service,
  type Vehicle,
} from '@autowra/shared-types';
import { useAuth } from '../../lib/auth-context';
import { useBookingCart } from '../../lib/cart-store';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    vehicle: currentVehicle,
    setVehicle,
    address: currentAddress,
    setAddress,
    setService,
  } = useBookingCart();

  const [services, setServices] = useState<Service[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [upcomingBooking, setUpcomingBooking] = useState<BookingSummary | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'CAR' | 'BIKE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailService, setDetailService] = useState<Service | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoadError(null);
      const servicesRes = await api.listServices();
      setServices(servicesRes.items || []);

      if (user) {
        const [vehiclesRes, addressesRes, bookingsRes, couponsRes, notifRes] = await Promise.allSettled([
          api.listVehicles(),
          api.listAddresses(),
          api.listBookings({ upcomingOnly: true, pageSize: 1 }),
          api.listMyCoupons(),
          api.listNotifications({ page: 1, pageSize: 20 }),
        ]);

        if (vehiclesRes.status === 'fulfilled') {
          const items = vehiclesRes.value.items || [];
          setVehicles(items);
          const stillValid = currentVehicle && items.some((v) => v.id === currentVehicle.id);
          if (!stillValid) {
            const def = items.find((v) => v.isDefault) ?? items[0] ?? null;
            setVehicle(def);
          }
        }

        if (addressesRes.status === 'fulfilled') {
          const items = addressesRes.value.items || [];
          setAddresses(items);
          const stillValid = currentAddress && items.some((a) => a.id === currentAddress.id);
          if (!stillValid) {
            const def = items.find((a) => a.isDefault) ?? items[0] ?? null;
            setAddress(def);
          }
        }

        if (bookingsRes.status === 'fulfilled') {
          setUpcomingBooking(bookingsRes.value.items[0] ?? null);
        }
        if (couponsRes.status === 'fulfilled') {
          setCoupons(couponsRes.value.items || []);
        }
        if (notifRes.status === 'fulfilled') {
          setNotifications(notifRes.value.items || []);
        }
      } else {
        setVehicles([]);
        setAddresses([]);
        setUpcomingBooking(null);
        setCoupons([]);
        setNotifications([]);
      }
    } catch (e) {
      setLoadError(getErrorMessage(e, 'Unable to reach Autowra services right now.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, currentVehicle, currentAddress, setVehicle, setAddress]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadData();
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredServices = services.filter((s) => {
    if (selectedFilter === 'CAR' && s.vehicleType !== VehicleType.CAR) return false;
    if (selectedFilter === 'BIKE' && s.vehicleType !== VehicleType.BIKE) return false;
    if (normalizedQuery) {
      const hay = `${s.name} ${s.shortDescription} ${s.categoryName}`.toLowerCase();
      return hay.includes(normalizedQuery);
    }
    return true;
  });

  const handleBookService = (service: Service) => {
    setDetailService(null);
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    setService(service);
    if (!currentVehicle || currentVehicle.type !== service.vehicleType) {
      const matchingVehicle = vehicles.find((v) => v.type === service.vehicleType) ?? null;
      if (matchingVehicle) {
        setVehicle(matchingVehicle);
        setService(service);
        router.push('/booking/addons');
        return;
      }
      router.push('/booking/service-select');
      return;
    }
    router.push('/booking/addons');
  };

  const handleQuickBook = (type: 'CAR' | 'BIKE') => {
    setSelectedFilter(type);
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    const matchingVehicle = vehicles.find((v) => v.type === type) ?? null;
    if (matchingVehicle) setVehicle(matchingVehicle);
    router.push('/booking/service-select');
  };

  const handleMarkNotificationsRead = async () => {
    setNotifOpen(true);
    try {
      await api.markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
    } catch {
      // ignore non-critical read marker failure
    }
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const activeAddr = currentAddress ?? addresses[0] ?? null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={{ flex: 1, marginRight: 10 }}
            onPress={() => router.push(user ? '/(tabs)/profile' : '/(auth)/login')}
          >
            <View style={styles.locationRow}>
              <Ionicons name="location-sharp" size={16} color={Colors.primary} />
              <Text style={styles.locationText} numberOfLines={1}>
                {activeAddr
                  ? `${activeAddr.city} • ${activeAddr.label}`
                  : user
                    ? 'Add doorstep address'
                    : 'Sign in for address'}
              </Text>
              <Ionicons name="chevron-down" size={14} color={Colors.textSecondary} />
            </View>
            <Text style={styles.greetingText}>
              {user ? `Hey, ${user.name || 'Driver'}!` : 'Doorstep Vehicle Care'}
            </Text>
          </TouchableOpacity>

          <View style={styles.topRightActions}>
            {user ? (
              <TouchableOpacity onPress={() => void handleMarkNotificationsRead()} style={styles.bellBtn}>
                <Ionicons name="notifications-outline" size={22} color={Colors.text} />
                {unreadCount > 0 ? <View style={styles.bellDot} /> : null}
              </TouchableOpacity>
            ) : null}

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
        </View>

        {/* Error banner */}
        {loadError ? (
          <Card style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{loadError}</Text>
            <Button title="Retry" size="sm" onPress={onRefresh} style={{ marginTop: 8 }} />
          </Card>
        ) : null}

        {/* Active / Upcoming Booking Preview */}
        {upcomingBooking ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push(`/track/${upcomingBooking.id}`)}
            style={styles.upcomingCard}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.upcomingLabel}>UPCOMING WASH • #{upcomingBooking.reference}</Text>
              <Text style={styles.upcomingTitle}>{upcomingBooking.serviceNames.join(', ')}</Text>
              <Text style={styles.upcomingTime}>
                {new Date(upcomingBooking.scheduledStart).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                })}{' '}
                • {upcomingBooking.status.replace(/_/g, ' ')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}

        {/* Active Vehicle Card */}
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
              <Text style={styles.vehicleLabel}>Active Garage Vehicle</Text>
              {currentVehicle ? (
                <>
                  <Text style={styles.vehicleTitle}>
                    {currentVehicle.make} {currentVehicle.model}
                  </Text>
                  <Text style={styles.vehiclePlate}>
                    {currentVehicle.registrationNumber || currentVehicle.size}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.vehicleTitle}>No vehicle selected</Text>
                  <Text style={styles.vehiclePlate}>
                    {user ? 'Add your car or bike to begin booking' : 'Sign in to load your saved garage'}
                  </Text>
                </>
              )}
            </View>
            <TouchableOpacity
              onPress={() => router.push(user ? '/(tabs)/profile' : '/(auth)/login')}
              style={styles.switchVehicleBtn}
            >
              <Text style={styles.switchVehicleText}>
                {vehicles.length > 0 ? 'Switch' : 'Add'}
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Search bar */}
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search car spa, foam wash, chain clean..."
            placeholderTextColor={Colors.textMuted}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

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
            <Text style={styles.quickSub}>Foam • Interior • Polish</Text>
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
            <Text style={styles.quickSub}>Foam • Chain Lube</Text>
          </TouchableOpacity>
        </View>

        {/* Offers / Coupons strip */}
        {coupons.length > 0 ? (
          <View style={styles.offersSection}>
            <Text style={styles.sectionTitle}>Active Offers</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {coupons.map((c) => (
                <View key={c.id} style={styles.couponCard}>
                  <Text style={styles.couponCode}>{c.code}</Text>
                  <Text style={styles.couponTitle} numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Text style={styles.couponSub}>Min {formatMinorUnits(c.minOrderMinor)}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Subscriptions Promo Banner */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push('/(tabs)/subscriptions')}
          style={styles.heroBanner}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>AUTOWRA PLUS PASS</Text>
            </View>
            <Text style={styles.heroTitle}>Save on Monthly Washes</Text>
            <Text style={styles.heroSubtitle}>
              Scheduled car & bike care bundles with priority doorstep slots.
            </Text>
          </View>
          <View style={styles.heroIconBox}>
            <Ionicons name="sparkles" size={32} color="#FBBF24" />
          </View>
        </TouchableOpacity>

        {/* Filter Pills */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Service Catalogue</Text>
          <View style={styles.pillRow}>
            {(['ALL', 'CAR', 'BIKE'] as const).map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedFilter(cat)}
                style={[styles.pill, selectedFilter === cat && styles.pillActive]}
              >
                <Text style={[styles.pillText, selectedFilter === cat && styles.pillTextActive]}>
                  {cat === 'ALL' ? 'All Services' : cat === 'CAR' ? 'Cars & SUVs' : 'Bikes & Scooters'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Services List */}
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginVertical: 32 }} />
        ) : filteredServices.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No services match your current filter.</Text>
          </Card>
        ) : (
          <View style={styles.serviceList}>
            {filteredServices.map((service) => (
              <Card key={service.id} style={styles.serviceCard}>
                <TouchableOpacity activeOpacity={0.85} onPress={() => setDetailService(service)}>
                  <View style={styles.badgeRow}>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>{service.vehicleType}</Text>
                    </View>
                    <View style={styles.durationBadge}>
                      <Ionicons name="time-outline" size={12} color={Colors.textSecondary} />
                      <Text style={styles.durationText}>{service.durationMinutes} mins</Text>
                    </View>
                    {service.isPopular ? (
                      <View style={styles.popularBadge}>
                        <Text style={styles.popularText}>★ POPULAR</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.serviceDesc} numberOfLines={2}>
                    {service.description}
                  </Text>
                  {service.includedTasks.length > 0 ? (
                    <View style={styles.checklist}>
                      {service.includedTasks.slice(0, 3).map((task, idx) => (
                        <View key={idx} style={styles.checkItem}>
                          <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                          <Text style={styles.checkText}>{task}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </TouchableOpacity>

                <View style={styles.serviceFooter}>
                  <View>
                    <Text style={styles.startsAt}>Starts at</Text>
                    <Text style={styles.servicePrice}>{formatMinorUnits(service.basePriceMinor)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      title="Details"
                      variant="outline"
                      size="sm"
                      onPress={() => setDetailService(service)}
                    />
                    <Button title="Book Wash" size="sm" onPress={() => handleBookService(service)} />
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Service Details Modal */}
      <Modal
        visible={Boolean(detailService)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailService(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{detailService?.name}</Text>
              <TouchableOpacity onPress={() => setDetailService(null)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            {detailService ? (
              <ScrollView style={{ maxHeight: 460 }}>
                <Text style={styles.modalMeta}>
                  {detailService.categoryName} • {detailService.vehicleType} •{' '}
                  {detailService.durationMinutes} mins
                </Text>
                <Text style={styles.modalDesc}>{detailService.description}</Text>

                <Text style={styles.modalSubheader}>Included Activities</Text>
                {detailService.includedTasks.map((t, i) => (
                  <View key={i} style={styles.checkItem}>
                    <Ionicons name="checkmark-circle" size={15} color={Colors.success} />
                    <Text style={styles.checkText}>{t}</Text>
                  </View>
                ))}

                {detailService.sizePrices.length > 0 ? (
                  <>
                    <Text style={[styles.modalSubheader, { marginTop: 14 }]}>Pricing by Vehicle Size</Text>
                    {detailService.sizePrices.map((sp) => (
                      <View key={sp.vehicleSize} style={styles.sizeRow}>
                        <Text style={styles.sizeLabel}>{sp.vehicleSize.replace(/_/g, ' ')}</Text>
                        <Text style={styles.sizePrice}>{formatMinorUnits(sp.priceMinor)}</Text>
                      </View>
                    ))}
                  </>
                ) : null}

                {detailService.addons.length > 0 ? (
                  <>
                    <Text style={[styles.modalSubheader, { marginTop: 14 }]}>Available Add-ons</Text>
                    {detailService.addons.map((a) => (
                      <View key={a.id} style={styles.sizeRow}>
                        <Text style={styles.sizeLabel}>{a.name}</Text>
                        <Text style={styles.sizePrice}>+{formatMinorUnits(a.priceMinor)}</Text>
                      </View>
                    ))}
                  </>
                ) : null}

                <Text style={[styles.modalSubheader, { marginTop: 14 }]}>Service Terms</Text>
                <Text style={styles.termsText}>
                  Partner carries eco-wash sprays, microfibre cloths & cordless equipment. Please ensure safe parking access at the booked address and slot time.
                </Text>
              </ScrollView>
            ) : null}
            {detailService ? (
              <Button
                title={`Select Package • ${formatMinorUnits(detailService.basePriceMinor)}`}
                size="lg"
                onPress={() => handleBookService(detailService)}
                style={{ marginTop: 14 }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setNotifOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications</Text>
              <TouchableOpacity onPress={() => setNotifOpen(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              {notifications.length === 0 ? (
                <Text style={styles.emptyText}>You are all caught up.</Text>
              ) : (
                notifications.map((n) => (
                  <View key={n.id} style={styles.notifItem}>
                    <Text style={styles.notifTitle}>{n.title}</Text>
                    <Text style={styles.notifBody}>{n.body}</Text>
                    <Text style={styles.notifTime}>
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  topRightActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  greetingText: { fontSize: 20, fontWeight: '800', color: Colors.text, marginTop: 2 },
  bellBtn: { padding: 6, position: 'relative' },
  bellDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.danger,
  },
  loginPill: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  loginPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  avatarPill: { padding: 2 },
  errorBanner: { padding: 14, backgroundColor: '#FEF2F2', borderColor: '#FECACA', marginBottom: 12 },
  errorBannerText: { color: Colors.danger, fontSize: 13, fontWeight: '600' },
  upcomingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E3A8A',
    padding: 14,
    borderRadius: 14,
    marginBottom: 14,
  },
  upcomingLabel: { fontSize: 10, fontWeight: '800', color: '#93C5FD', letterSpacing: 0.5 },
  upcomingTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  upcomingTime: { fontSize: 12, color: '#DBEAFE', marginTop: 2 },
  vehicleCard: { padding: 14, marginBottom: 14 },
  vehicleRow: { flexDirection: 'row', alignItems: 'center' },
  vehicleIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600' },
  vehicleTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  vehiclePlate: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  switchVehicleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  switchVehicleText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.text },
  quickActionRow: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  quickActionCard: { flex: 1, padding: 16, borderRadius: 16 },
  quickIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  quickSub: { fontSize: 11, color: '#CBD5E1', marginTop: 3 },
  offersSection: { marginBottom: 18 },
  couponCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    width: 210,
  },
  couponCode: { fontSize: 12, fontWeight: '800', color: Colors.primary, letterSpacing: 0.6 },
  couponTitle: { fontSize: 13, fontWeight: '700', color: Colors.text, marginTop: 2 },
  couponSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(251,191,36,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  heroBadgeText: { fontSize: 10, fontWeight: '800', color: '#FBBF24' },
  heroTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  heroSubtitle: { fontSize: 12, color: '#94A3B8', marginTop: 4, lineHeight: 17 },
  heroIconBox: { marginLeft: 12 },
  filterSection: { marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: Colors.text, marginBottom: 10 },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pillText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  pillTextActive: { color: '#FFFFFF' },
  serviceList: { gap: 14 },
  serviceCard: { padding: 16 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  categoryBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryBadgeText: { fontSize: 10, fontWeight: '800', color: Colors.primary },
  durationBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  durationText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600' },
  popularBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  popularText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  serviceName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  serviceDesc: { fontSize: 13, color: Colors.textSecondary, marginTop: 4, lineHeight: 18 },
  checklist: { marginTop: 10, gap: 4 },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  checkText: { fontSize: 12, color: Colors.text, flex: 1 },
  serviceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  startsAt: { fontSize: 11, color: Colors.textSecondary },
  servicePrice: { fontSize: 18, fontWeight: '800', color: Colors.text },
  emptyCard: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, flex: 1, marginRight: 8 },
  modalMeta: { fontSize: 12, color: Colors.primary, fontWeight: '700', marginBottom: 8 },
  modalDesc: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20, marginBottom: 14 },
  modalSubheader: { fontSize: 13, fontWeight: '800', color: Colors.text, marginBottom: 6 },
  sizeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sizeLabel: { fontSize: 13, color: Colors.textSecondary },
  sizePrice: { fontSize: 13, fontWeight: '700', color: Colors.text },
  termsText: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
  notifItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  notifTitle: { fontSize: 14, fontWeight: '700', color: Colors.text },
  notifBody: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  notifTime: { fontSize: 11, color: Colors.textMuted, marginTop: 4 },
});
