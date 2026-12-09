import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import {
  AddressLabel,
  SupportTicketCategory,
  VehicleSize,
  VehicleType,
  formatMinorUnits,
  type Address,
  type AppNotification,
  type SupportTicket,
  type Vehicle,
} from '@autowra/shared-types';
import { useAuth } from '../../lib/auth-context';
import { api, getErrorMessage } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const CAR_SIZES: { label: string; value: VehicleSize }[] = [
  { label: 'Hatchback', value: VehicleSize.HATCHBACK },
  { label: 'Sedan', value: VehicleSize.SEDAN },
  { label: 'SUV', value: VehicleSize.SUV },
  { label: 'MUV', value: VehicleSize.MUV },
  { label: 'Luxury', value: VehicleSize.LUXURY },
];

const BIKE_SIZES: { label: string; value: VehicleSize }[] = [
  { label: 'Small', value: VehicleSize.BIKE_SMALL },
  { label: 'Medium', value: VehicleSize.BIKE_MEDIUM },
  { label: 'Large', value: VehicleSize.BIKE_LARGE },
];

const ADDRESS_LABELS: { label: string; value: AddressLabel }[] = [
  { label: 'Home', value: AddressLabel.HOME },
  { label: 'Work', value: AddressLabel.WORK },
  { label: 'Other', value: AddressLabel.OTHER },
];

interface PaymentRecord {
  id: string;
  bookingId: string;
  amountMinor: number;
  status: string;
  createdAt: string;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit Profile Modal
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Add/Edit Vehicle Modal
  const [vehicleModalVisible, setVehicleModalVisible] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [vehicleForm, setVehicleForm] = useState({
    type: VehicleType.CAR as VehicleType,
    size: VehicleSize.HATCHBACK as VehicleSize,
    make: '',
    model: '',
    registrationNumber: '',
    nickname: '',
    isDefault: false,
  });
  const [vehicleSaving, setVehicleSaving] = useState(false);

  // Add/Edit Address Modal
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addressForm, setAddressForm] = useState({
    label: AddressLabel.HOME as AddressLabel,
    line1: '',
    line2: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
    latitude: 12.9716,
    longitude: 77.5946,
    isDefault: false,
  });
  const [detectingGps, setDetectingGps] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);

  // Auxiliary sheets (Notifications, Payments, Support, Legal)
  const [infoSheet, setInfoSheet] = useState<'NOTIFS' | 'PAYMENTS' | 'SUPPORT' | 'PRIVACY' | 'TERMS' | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [creatingTicket, setCreatingTicket] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [vehiclesRes, addressesRes] = await Promise.allSettled([
        api.listVehicles(),
        api.listAddresses(),
      ]);
      if (vehiclesRes.status === 'fulfilled') {
        setVehicles(vehiclesRes.value.items || []);
      }
      if (addressesRes.status === 'fulfilled') {
        setAddresses(addressesRes.value.items || []);
      }
    } catch (e) {
      console.warn('Error loading profile data', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadData();
  };

  /* --- Profile editing --- */
  const openEditProfile = () => {
    setProfileName(user?.name || '');
    setProfileEmail(user?.email || '');
    setProfileModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (profileName.trim().length < 2) {
      Alert.alert('Invalid Name', 'Please enter your name (at least 2 characters).');
      return;
    }
    setProfileSaving(true);
    try {
      await api.updateMyProfile({
        name: profileName.trim(),
        email: profileEmail.trim() || null,
      });
      await refreshUser();
      setProfileModalVisible(false);
    } catch (e) {
      Alert.alert('Profile Update Failed', getErrorMessage(e));
    } finally {
      setProfileSaving(false);
    }
  };

  /* --- Vehicle actions --- */
  const openAddVehicle = () => {
    setEditingVehicle(null);
    setVehicleForm({
      type: VehicleType.CAR,
      size: VehicleSize.HATCHBACK,
      make: '',
      model: '',
      registrationNumber: '',
      nickname: '',
      isDefault: vehicles.length === 0,
    });
    setVehicleModalVisible(true);
  };

  const openEditVehicle = (v: Vehicle) => {
    setEditingVehicle(v);
    setVehicleForm({
      type: v.type,
      size: v.size,
      make: v.make,
      model: v.model,
      registrationNumber: v.registrationNumber || '',
      nickname: v.nickname || '',
      isDefault: v.isDefault,
    });
    setVehicleModalVisible(true);
  };

  const handleSaveVehicle = async () => {
    if (!vehicleForm.make.trim() || !vehicleForm.model.trim()) {
      Alert.alert('Missing Fields', 'Please enter at least the make and model of your vehicle.');
      return;
    }
    setVehicleSaving(true);
    try {
      if (editingVehicle) {
        await api.updateVehicle(editingVehicle.id, {
          type: vehicleForm.type,
          size: vehicleForm.size,
          make: vehicleForm.make.trim(),
          model: vehicleForm.model.trim(),
          registrationNumber: vehicleForm.registrationNumber.trim() || null,
          nickname: vehicleForm.nickname.trim() || null,
          isDefault: vehicleForm.isDefault,
        });
      } else {
        await api.createVehicle({
          type: vehicleForm.type,
          size: vehicleForm.size,
          make: vehicleForm.make.trim(),
          model: vehicleForm.model.trim(),
          registrationNumber: vehicleForm.registrationNumber.trim() || null,
          nickname: vehicleForm.nickname.trim() || null,
          isDefault: vehicleForm.isDefault,
        });
      }
      setVehicleModalVisible(false);
      void loadData();
    } catch (e) {
      Alert.alert('Error', getErrorMessage(e, 'Could not save vehicle.'));
    } finally {
      setVehicleSaving(false);
    }
  };

  const handleDeleteVehicle = (vehicle: Vehicle) => {
    Alert.alert('Remove Vehicle', `Remove ${vehicle.make} ${vehicle.model} from your garage?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteVehicle(vehicle.id);
            setVehicles((prev) => prev.filter((v) => v.id !== vehicle.id));
          } catch (e) {
            Alert.alert('Error', getErrorMessage(e, 'Could not remove vehicle.'));
          }
        },
      },
    ]);
  };

  /* --- Address actions --- */
  const openAddAddress = () => {
    setEditingAddress(null);
    setAddressForm({
      label: AddressLabel.HOME,
      line1: '',
      line2: '',
      landmark: '',
      city: '',
      state: '',
      postalCode: '',
      latitude: 12.9716,
      longitude: 77.5946,
      isDefault: addresses.length === 0,
    });
    setAddressModalVisible(true);
  };

  const openEditAddress = (a: Address) => {
    setEditingAddress(a);
    setAddressForm({
      label: a.label,
      line1: a.line1,
      line2: a.line2 || '',
      landmark: a.landmark || '',
      city: a.city,
      state: a.state,
      postalCode: a.postalCode,
      latitude: a.latitude,
      longitude: a.longitude,
      isDefault: a.isDefault,
    });
    setAddressModalVisible(true);
  };

  const handleDetectLocation = async () => {
    setDetectingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Permission Needed', 'Grant location access to auto-fill coordinates.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
      const first = geo[0];
      setAddressForm((prev) => ({
        ...prev,
        latitude,
        longitude,
        city: prev.city || first?.city || first?.subregion || prev.city,
        state: prev.state || first?.region || prev.state,
        postalCode: prev.postalCode || first?.postalCode || prev.postalCode,
        line1: prev.line1 || [first?.streetNumber, first?.street].filter(Boolean).join(' ') || prev.line1,
      }));
    } catch (e) {
      Alert.alert('GPS Unavailable', getErrorMessage(e, 'Could not detect device location.'));
    } finally {
      setDetectingGps(false);
    }
  };

  const handleSaveAddress = async () => {
    if (
      !addressForm.line1.trim() ||
      !addressForm.city.trim() ||
      !addressForm.state.trim() ||
      !/^\d{6}$/.test(addressForm.postalCode.trim())
    ) {
      Alert.alert('Invalid Address', 'Please enter address line 1, city, state, and a valid 6-digit PIN code.');
      return;
    }
    setAddressSaving(true);
    try {
      const payload = {
        label: addressForm.label,
        line1: addressForm.line1.trim(),
        line2: addressForm.line2.trim() || null,
        landmark: addressForm.landmark.trim() || null,
        city: addressForm.city.trim(),
        state: addressForm.state.trim(),
        postalCode: addressForm.postalCode.trim(),
        latitude: addressForm.latitude,
        longitude: addressForm.longitude,
        isDefault: addressForm.isDefault,
      };
      if (editingAddress) {
        await api.updateAddress(editingAddress.id, payload);
      } else {
        await api.createAddress(payload);
      }
      setAddressModalVisible(false);
      void loadData();
    } catch (e) {
      Alert.alert('Error', getErrorMessage(e, 'Could not save address.'));
    } finally {
      setAddressSaving(false);
    }
  };

  const handleDeleteAddress = (address: Address) => {
    Alert.alert('Remove Address', `Remove "${address.label}" address at ${address.line1}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteAddress(address.id);
            setAddresses((prev) => prev.filter((a) => a.id !== address.id));
          } catch (e) {
            Alert.alert('Error', getErrorMessage(e, 'Could not remove address.'));
          }
        },
      },
    ]);
  };

  /* --- Settings drawers --- */
  const openInfoSheet = async (sheet: 'NOTIFS' | 'PAYMENTS' | 'SUPPORT' | 'PRIVACY' | 'TERMS') => {
    setInfoSheet(sheet);
    try {
      if (sheet === 'NOTIFS') {
        const res = await api.listNotifications({ page: 1, pageSize: 30 });
        setNotifications(res.items || []);
        await api.markAllNotificationsRead().catch(() => undefined);
      } else if (sheet === 'PAYMENTS') {
        const res = await api.listMyPayments();
        setPayments(res.items || []);
      } else if (sheet === 'SUPPORT') {
        const res = await api.listMyTickets();
        setTickets(res.items || []);
      }
    } catch {
      // show empty state cleanly
    }
  };

  const handleCreateSupportTicket = async () => {
    if (ticketSubject.trim().length < 4 || ticketDesc.trim().length < 10) {
      Alert.alert('More Info Needed', 'Please enter a subject and at least 10 characters describing your issue.');
      return;
    }
    setCreatingTicket(true);
    try {
      const created = await api.createTicket({
        category: SupportTicketCategory.OTHER,
        subject: ticketSubject.trim(),
        description: ticketDesc.trim(),
      });
      setTickets((prev) => [created, ...prev]);
      setTicketSubject('');
      setTicketDesc('');
      Alert.alert('Ticket Submitted', `Support ticket #${created.reference} created.`);
    } catch (e) {
      Alert.alert('Support Error', getErrorMessage(e, 'Unable to submit support request.'));
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This deactivates your Autowra account and closes active sessions. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await api.requestAccountDeletion({ confirm: true, reason: 'User requested in app' });
              Alert.alert('Account Deletion Requested', res.message);
              await logout();
              router.replace('/(auth)/login');
            } catch (e) {
              Alert.alert('Deletion Error', getErrorMessage(e, 'Unable to process deletion request.'));
            }
          },
        },
      ],
    );
  };

  const getSizeOptions = () => (vehicleForm.type === VehicleType.BIKE ? BIKE_SIZES : CAR_SIZES);

  if (!user) {
    return (
      <SafeAreaView style={styles.centered} edges={['top']}>
        <Ionicons name="person-circle-outline" size={64} color={Colors.textMuted} />
        <Text style={styles.emptyTitle}>Sign in to manage your profile</Text>
        <Button title="Sign In" onPress={() => router.push('/(auth)/login')} style={{ marginTop: 16 }} />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.profileHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{user.name ? user.name.charAt(0).toUpperCase() : 'U'}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user.name || 'Autowra Member'}</Text>
            <View style={styles.profileDetailRow}>
              <Ionicons name="call-outline" size={13} color={Colors.textSecondary} />
              <Text style={styles.profileDetailText}>{user.phone}</Text>
            </View>
            {user.email ? (
              <View style={styles.profileDetailRow}>
                <Ionicons name="mail-outline" size={13} color={Colors.textSecondary} />
                <Text style={styles.profileDetailText}>{user.email}</Text>
              </View>
            ) : null}
          </View>
          <TouchableOpacity onPress={openEditProfile} style={styles.editProfileBtn}>
            <Ionicons name="create-outline" size={18} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="car-sport" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>My Garage</Text>
          </View>
          <TouchableOpacity onPress={openAddVehicle} style={styles.addBtn}>
            <Ionicons name="add-circle" size={18} color={Colors.primary} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {vehicles.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="car-outline" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No vehicles yet</Text>
            <Text style={styles.emptySubtitle}>Add your car or bike to begin booking.</Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {vehicles.map((v) => (
              <Card key={v.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.itemIconCircle}>
                    <Ionicons name={v.type === VehicleType.BIKE ? 'bicycle' : 'car'} size={22} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.itemTitleRow}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {v.make} {v.model}
                      </Text>
                      {v.isDefault ? (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.regNumber}>
                      {v.type} • {v.size} {v.registrationNumber ? `• ${v.registrationNumber}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => openEditVehicle(v)} style={{ marginRight: 10 }}>
                    <Ionicons name="create-outline" size={18} color={Colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeleteVehicle(v)}>
                    <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}

        <View style={[styles.sectionHeader, { marginTop: 28 }]}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="location" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Saved Addresses</Text>
          </View>
          <TouchableOpacity onPress={openAddAddress} style={styles.addBtn}>
            <Ionicons name="add-circle" size={18} color={Colors.primary} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {addresses.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="navigate-outline" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptySubtitle}>Save your home or office location for doorstep washes.</Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {addresses.map((a) => (
              <Card key={a.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.itemIconCircle}>
                    <Ionicons
                      name={a.label === AddressLabel.HOME ? 'home' : a.label === AddressLabel.WORK ? 'briefcase' : 'location'}
                      size={20}
                      color={Colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.itemTitleRow}>
                      <Text style={styles.itemTitle}>{a.label}</Text>
                      {a.isDefault ? (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.addressLine} numberOfLines={2}>
                      {a.line1}, {a.city} - {a.postalCode}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => openEditAddress(a)} style={{ marginRight: 10 }}>
                    <Ionicons name="create-outline" size={18} color={Colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeleteAddress(a)}>
                    <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}

        <View style={[styles.sectionHeader, { marginTop: 28 }]}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="settings" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Account & Support</Text>
          </View>
        </View>

        <Card style={styles.settingsCard}>
          {[
            { icon: 'receipt-outline' as const, label: 'Payment History', key: 'PAYMENTS' as const },
            { icon: 'notifications-outline' as const, label: 'Notifications', key: 'NOTIFS' as const },
            { icon: 'help-circle-outline' as const, label: 'Help & Support Tickets', key: 'SUPPORT' as const },
            { icon: 'shield-checkmark-outline' as const, label: 'Privacy Policy', key: 'PRIVACY' as const },
            { icon: 'document-text-outline' as const, label: 'Terms of Service', key: 'TERMS' as const },
          ].map((item, idx, arr) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => void openInfoSheet(item.key)}
              style={[styles.settingsRow, idx < arr.length - 1 && styles.settingsRowBorder]}
            >
              <View style={styles.settingsLeft}>
                <Ionicons name={item.icon} size={20} color={Colors.text} />
                <Text style={styles.settingsLabel}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ))}
        </Card>

        <View style={styles.bottomActions}>
          <Button
            title="Log Out"
            variant="outline"
            onPress={handleLogout}
            icon={<Ionicons name="log-out-outline" size={18} color={Colors.primary} />}
          />
          <TouchableOpacity onPress={handleDeleteAccount} style={styles.deleteAccountBtn}>
            <Ionicons name="warning-outline" size={15} color={Colors.danger} />
            <Text style={styles.deleteAccountText}>Delete My Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={profileModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setProfileModalVisible(false)}>
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TouchableOpacity onPress={() => setProfileModalVisible(false)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
          <View style={styles.modalBody}>
            <Input label="Full Name" value={profileName} onChangeText={setProfileName} placeholder="Your name" />
            <Input label="Email Address" value={profileEmail} onChangeText={setProfileEmail} placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" />
            <Button title={profileSaving ? 'Saving...' : 'Save Profile'} loading={profileSaving} onPress={() => void handleSaveProfile()} />
          </View>
        </SafeAreaView>
      </Modal>

      {/* Add/Edit Vehicle Modal */}
      <Modal visible={vehicleModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setVehicleModalVisible(false)}>
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingVehicle ? 'Edit Vehicle' : 'Add Vehicle'}</Text>
            <TouchableOpacity onPress={() => setVehicleModalVisible(false)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Vehicle Type</Text>
            <View style={styles.toggleRow}>
              {([VehicleType.CAR, VehicleType.BIKE] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.toggleBtn, vehicleForm.type === t && styles.toggleBtnActive]}
                  onPress={() =>
                    setVehicleForm((prev) => ({
                      ...prev,
                      type: t,
                      size: t === VehicleType.BIKE ? VehicleSize.BIKE_MEDIUM : VehicleSize.HATCHBACK,
                    }))
                  }
                >
                  <Text style={[styles.toggleText, vehicleForm.type === t && styles.toggleTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Size</Text>
            <View style={styles.chipRow}>
              {getSizeOptions().map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.chip, vehicleForm.size === opt.value && styles.chipActive]}
                  onPress={() => setVehicleForm((prev) => ({ ...prev, size: opt.value }))}
                >
                  <Text style={[styles.chipText, vehicleForm.size === opt.value && styles.chipTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input label="Make" placeholder="e.g. Hyundai" value={vehicleForm.make} onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, make: t }))} />
            <Input label="Model" placeholder="e.g. Creta" value={vehicleForm.model} onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, model: t }))} />
            <Input
              label="Registration Number"
              placeholder="KA03MX4412"
              value={vehicleForm.registrationNumber}
              onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, registrationNumber: t.toUpperCase() }))}
              autoCapitalize="characters"
            />
            <Input label="Nickname (optional)" placeholder="My Daily Car" value={vehicleForm.nickname} onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, nickname: t }))} />

            <TouchableOpacity onPress={() => setVehicleForm((p) => ({ ...p, isDefault: !p.isDefault }))} style={styles.defaultToggleRow}>
              <Ionicons name={vehicleForm.isDefault ? 'checkbox' : 'square-outline'} size={20} color={Colors.primary} />
              <Text style={styles.defaultToggleText}>Set as default garage vehicle</Text>
            </TouchableOpacity>

            <Button title={vehicleSaving ? 'Saving...' : 'Save Vehicle'} loading={vehicleSaving} onPress={() => void handleSaveVehicle()} style={{ marginTop: 12 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Add/Edit Address Modal */}
      <Modal visible={addressModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAddressModalVisible(false)}>
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingAddress ? 'Edit Address' : 'Add Service Address'}</Text>
            <TouchableOpacity onPress={() => setAddressModalVisible(false)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <Button
              title={detectingGps ? 'Detecting Location...' : 'Detect Current GPS Location'}
              variant="outline"
              size="sm"
              loading={detectingGps}
              onPress={() => void handleDetectLocation()}
              style={{ marginBottom: 14 }}
            />
            <Text style={styles.fieldLabel}>Label</Text>
            <View style={styles.chipRow}>
              {ADDRESS_LABELS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.chip, addressForm.label === opt.value && styles.chipActive]}
                  onPress={() => setAddressForm((prev) => ({ ...prev, label: opt.value }))}
                >
                  <Text style={[styles.chipText, addressForm.label === opt.value && styles.chipTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Input label="Flat / Building / Street" placeholder="Flat 402, Prestige Palms" value={addressForm.line1} onChangeText={(t) => setAddressForm((prev) => ({ ...prev, line1: t }))} />
            <Input label="Area / Landmark (optional)" placeholder="Near Indiranagar Metro" value={addressForm.landmark} onChangeText={(t) => setAddressForm((prev) => ({ ...prev, landmark: t }))} />
            <Input label="City" placeholder="Bengaluru" value={addressForm.city} onChangeText={(t) => setAddressForm((prev) => ({ ...prev, city: t }))} />
            <Input label="State" placeholder="Karnataka" value={addressForm.state} onChangeText={(t) => setAddressForm((prev) => ({ ...prev, state: t }))} />
            <Input label="6-Digit PIN Code" placeholder="560038" value={addressForm.postalCode} onChangeText={(t) => setAddressForm((prev) => ({ ...prev, postalCode: t.replace(/\D/g, '') }))} keyboardType="number-pad" maxLength={6} />

            <TouchableOpacity onPress={() => setAddressForm((p) => ({ ...p, isDefault: !p.isDefault }))} style={styles.defaultToggleRow}>
              <Ionicons name={addressForm.isDefault ? 'checkbox' : 'square-outline'} size={20} color={Colors.primary} />
              <Text style={styles.defaultToggleText}>Set as default service location</Text>
            </TouchableOpacity>

            <Button title={addressSaving ? 'Saving...' : 'Save Address'} loading={addressSaving} onPress={() => void handleSaveAddress()} style={{ marginTop: 12 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Info / Support / Payments / Notifications Sheet */}
      <Modal visible={Boolean(infoSheet)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setInfoSheet(null)}>
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {infoSheet === 'PAYMENTS'
                ? 'Payment History'
                : infoSheet === 'NOTIFS'
                  ? 'Notifications'
                  : infoSheet === 'SUPPORT'
                    ? 'Help Centre & Tickets'
                    : infoSheet === 'PRIVACY'
                      ? 'Privacy Policy'
                      : 'Terms of Service'}
            </Text>
            <TouchableOpacity onPress={() => setInfoSheet(null)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            {infoSheet === 'PAYMENTS' ? (
              payments.length === 0 ? (
                <Text style={styles.emptySubtitle}>No payment transactions recorded yet.</Text>
              ) : (
                payments.map((p) => (
                  <Card key={p.id} style={{ marginBottom: 10 }}>
                    <View style={styles.itemRow}>
                      <View>
                        <Text style={styles.itemTitle}>{formatMinorUnits(p.amountMinor)}</Text>
                        <Text style={styles.regNumber}>{new Date(p.createdAt).toLocaleString('en-IN')}</Text>
                      </View>
                      <Text style={styles.defaultBadgeText}>{p.status}</Text>
                    </View>
                  </Card>
                ))
              )
            ) : infoSheet === 'NOTIFS' ? (
              notifications.length === 0 ? (
                <Text style={styles.emptySubtitle}>No notifications yet.</Text>
              ) : (
                notifications.map((n) => (
                  <Card key={n.id} style={{ marginBottom: 10 }}>
                    <Text style={styles.itemTitle}>{n.title}</Text>
                    <Text style={styles.addressLine}>{n.body}</Text>
                  </Card>
                ))
              )
            ) : infoSheet === 'SUPPORT' ? (
              <View style={{ gap: 12 }}>
                <Input label="Subject" value={ticketSubject} onChangeText={setTicketSubject} placeholder="Booking, refund or service issue" />
                <Input label="Description" value={ticketDesc} onChangeText={setTicketDesc} placeholder="Explain how our team can help..." multiline />
                <Button title="Submit Support Ticket" loading={creatingTicket} onPress={() => void handleCreateSupportTicket()} />
                <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Your Tickets ({tickets.length})</Text>
                {tickets.map((t) => (
                  <Card key={t.id}>
                    <Text style={styles.itemTitle}>#{t.reference} • {t.subject}</Text>
                    <Text style={styles.regNumber}>{t.status.replace(/_/g, ' ')} • {t.messages.length} message(s)</Text>
                  </Card>
                ))}
              </View>
            ) : (
              <Text style={{ fontSize: 14, color: Colors.textSecondary, lineHeight: 22 }}>
                {infoSheet === 'PRIVACY'
                  ? 'Autowra collects your mobile number, vehicle details, and service address solely to dispatch verified doorstep vehicle-care specialists, issue invoices, and send service updates. Account deletion permanently revokes access tokens and anonymizes your data.'
                  : 'All bookings are priced transparently by Autowra before dispatch. Cancellations prior to the configured free-cancellation window receive full refunds on prepaid orders. Partners upload mandatory before and after photographs for quality verification.'}
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background, padding: 24 },
  scrollContent: { padding: 16, paddingBottom: 48, backgroundColor: Colors.background },
  profileHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  avatarCircle: { width: 58, height: 58, borderRadius: 29, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '800', color: Colors.primary },
  profileInfo: { flex: 1, marginLeft: 14 },
  profileName: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 2 },
  profileDetailRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  profileDetailText: { fontSize: 13, color: Colors.textSecondary },
  editProfileBtn: { padding: 8, borderRadius: 10, backgroundColor: Colors.primaryLight },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  listGap: { gap: 10 },
  itemCard: { padding: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemIconCircle: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  itemTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  regNumber: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  addressLine: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  defaultBadge: { backgroundColor: Colors.primaryLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  defaultBadgeText: { fontSize: 10, fontWeight: '700', color: Colors.primary },
  emptyCard: { padding: 24, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginTop: 8 },
  emptySubtitle: { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', marginTop: 4 },
  settingsCard: { padding: 4 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  settingsRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  settingsLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsLabel: { fontSize: 14, fontWeight: '600', color: Colors.text },
  bottomActions: { marginTop: 24, gap: 14 },
  deleteAccountBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 },
  deleteAccountText: { fontSize: 13, fontWeight: '600', color: Colors.danger },
  modalSafeArea: { flex: 1, backgroundColor: '#FFFFFF', paddingTop: Platform.OS === 'android' ? 8 : 0 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  modalBody: { padding: 16, paddingBottom: 32 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: Colors.text, marginBottom: 8 },
  toggleRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  toggleBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  toggleText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  toggleTextActive: { color: '#FFFFFF' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: Colors.border },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  defaultToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  defaultToggleText: { fontSize: 13, fontWeight: '600', color: Colors.text },
});
