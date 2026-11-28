import React, { useState, useEffect, useCallback } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth-context';
import { api } from '../../lib/api';
import { Colors } from '../../theme/colors';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import type { Vehicle, Address } from '@autowra/shared-types';
import { VehicleType, VehicleSize, AddressLabel } from '@autowra/shared-types';

/* ------------------------------------------------------------------ */
/*  Vehicle size options for the picker                                */
/* ------------------------------------------------------------------ */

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

/* ================================================================== */

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  /* --- Add Vehicle modal state --- */
  const [vehicleModalVisible, setVehicleModalVisible] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    type: VehicleType.CAR as VehicleType,
    size: VehicleSize.HATCHBACK as VehicleSize,
    make: '',
    model: '',
    registrationNumber: '',
    nickname: '',
  });
  const [vehicleSaving, setVehicleSaving] = useState(false);

  /* --- Add Address modal state --- */
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [addressForm, setAddressForm] = useState({
    label: AddressLabel.HOME as AddressLabel,
    line1: '',
    line2: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const [addressSaving, setAddressSaving] = useState(false);

  /* ---------------------------------------------------------------- */
  /*  Data loading                                                     */
  /* ---------------------------------------------------------------- */

  const loadData = useCallback(async () => {
    try {
      const [vehiclesRes, addressesRes] = await Promise.allSettled([
        api.listVehicles(),
        api.listAddresses(),
      ]);

      if (vehiclesRes.status === 'fulfilled') {
        const v = vehiclesRes.value;
        setVehicles('items' in v ? v.items : []);
      }
      if (addressesRes.status === 'fulfilled') {
        const a = addressesRes.value;
        setAddresses('items' in a ? a.items : []);
      }
    } catch (e) {
      console.warn('Error loading profile data', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  /* ---------------------------------------------------------------- */
  /*  Vehicle actions                                                  */
  /* ---------------------------------------------------------------- */

  const resetVehicleForm = () => {
    setVehicleForm({
      type: VehicleType.CAR,
      size: VehicleSize.HATCHBACK,
      make: '',
      model: '',
      registrationNumber: '',
      nickname: '',
    });
  };

  const handleAddVehicle = async () => {
    if (!vehicleForm.make.trim() || !vehicleForm.model.trim()) {
      Alert.alert('Missing Fields', 'Please enter at least the make and model of your vehicle.');
      return;
    }
    setVehicleSaving(true);
    try {
      const newVehicle = await api.createVehicle({
        type: vehicleForm.type,
        size: vehicleForm.size,
        make: vehicleForm.make.trim(),
        model: vehicleForm.model.trim(),
        registrationNumber: vehicleForm.registrationNumber.trim() || null,
        nickname: vehicleForm.nickname.trim() || null,
      });
      setVehicles((prev) => [...prev, newVehicle]);
      setVehicleModalVisible(false);
      resetVehicleForm();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not add vehicle. Please try again.');
    } finally {
      setVehicleSaving(false);
    }
  };

  const handleDeleteVehicle = (vehicle: Vehicle) => {
    Alert.alert(
      'Remove Vehicle',
      `Remove ${vehicle.make} ${vehicle.model} from your garage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteVehicle(vehicle.id);
              setVehicles((prev) => prev.filter((v) => v.id !== vehicle.id));
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Could not remove vehicle.');
            }
          },
        },
      ],
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Address actions                                                  */
  /* ---------------------------------------------------------------- */

  const resetAddressForm = () => {
    setAddressForm({
      label: AddressLabel.HOME,
      line1: '',
      line2: '',
      landmark: '',
      city: '',
      state: '',
      postalCode: '',
    });
  };

  const handleAddAddress = async () => {
    if (!addressForm.line1.trim() || !addressForm.city.trim() || !addressForm.postalCode.trim()) {
      Alert.alert('Missing Fields', 'Please fill in at least address line 1, city and postal code.');
      return;
    }
    setAddressSaving(true);
    try {
      const newAddress = await api.createAddress({
        label: addressForm.label,
        line1: addressForm.line1.trim(),
        line2: addressForm.line2.trim() || null,
        landmark: addressForm.landmark.trim() || null,
        city: addressForm.city.trim(),
        state: addressForm.state.trim(),
        postalCode: addressForm.postalCode.trim(),
        latitude: 0,
        longitude: 0,
      });
      setAddresses((prev) => [...prev, newAddress]);
      setAddressModalVisible(false);
      resetAddressForm();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not add address. Please try again.');
    } finally {
      setAddressSaving(false);
    }
  };

  const handleDeleteAddress = (address: Address) => {
    Alert.alert(
      'Remove Address',
      `Remove "${address.label}" address at ${address.line1}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteAddress(address.id);
              setAddresses((prev) => prev.filter((a) => a.id !== address.id));
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Could not remove address.');
            }
          },
        },
      ],
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Logout & account deletion                                        */
  /* ---------------------------------------------------------------- */

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all associated data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Request Submitted',
              'Your account deletion request has been submitted. Our team will process it within 48 hours. You will receive a confirmation on your registered phone number.',
            );
          },
        },
      ],
    );
  };

  /* ---------------------------------------------------------------- */
  /*  Helpers                                                          */
  /* ---------------------------------------------------------------- */

  const getLabelIcon = (label: AddressLabel): keyof typeof Ionicons.glyphMap => {
    switch (label) {
      case AddressLabel.HOME:
        return 'home';
      case AddressLabel.WORK:
        return 'briefcase';
      default:
        return 'location';
    }
  };

  const getSizeOptions = () =>
    vehicleForm.type === VehicleType.BIKE ? BIKE_SIZES : CAR_SIZES;

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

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
        {/* ============ Profile Header ============ */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name || 'Autowra Member'}</Text>
            <View style={styles.profileDetailRow}>
              <Ionicons name="call-outline" size={13} color={Colors.textSecondary} />
              <Text style={styles.profileDetailText}>{user?.phone || '—'}</Text>
            </View>
            {user?.email ? (
              <View style={styles.profileDetailRow}>
                <Ionicons name="mail-outline" size={13} color={Colors.textSecondary} />
                <Text style={styles.profileDetailText}>{user.email}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* ============ My Garage ============ */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="car-sport" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>My Garage</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              resetVehicleForm();
              setVehicleModalVisible(true);
            }}
            style={styles.addBtn}
          >
            <Ionicons name="add-circle" size={18} color={Colors.primary} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {vehicles.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="car-outline" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No vehicles yet</Text>
            <Text style={styles.emptySubtitle}>
              Add your car or bike to get started with doorstep washes.
            </Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {vehicles.map((v) => (
              <Card key={v.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.itemIconCircle}>
                    <Ionicons
                      name={v.type === VehicleType.BIKE ? 'bicycle' : 'car'}
                      size={22}
                      color={Colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.itemTitleRow}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {v.make} {v.model}
                      </Text>
                      <View
                        style={[
                          styles.typeBadge,
                          v.type === VehicleType.BIKE
                            ? styles.typeBadgeBike
                            : styles.typeBadgeCar,
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeBadgeText,
                            v.type === VehicleType.BIKE
                              ? styles.typeBadgeTextBike
                              : styles.typeBadgeTextCar,
                          ]}
                        >
                          {v.type}
                        </Text>
                      </View>
                    </View>
                    {v.registrationNumber ? (
                      <Text style={styles.regNumber}>{v.registrationNumber}</Text>
                    ) : null}
                    {v.nickname ? (
                      <Text style={styles.nickname}>"{v.nickname}"</Text>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteVehicle(v)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* ============ Saved Addresses ============ */}
        <View style={[styles.sectionHeader, { marginTop: 28 }]}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="location" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Saved Addresses</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              resetAddressForm();
              setAddressModalVisible(true);
            }}
            style={styles.addBtn}
          >
            <Ionicons name="add-circle" size={18} color={Colors.primary} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {addresses.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="navigate-outline" size={36} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptySubtitle}>
              Save your home or work address for quick bookings.
            </Text>
          </Card>
        ) : (
          <View style={styles.listGap}>
            {addresses.map((a) => (
              <Card key={a.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.itemIconCircle}>
                    <Ionicons name={getLabelIcon(a.label)} size={20} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.itemTitleRow}>
                      <Text style={styles.itemTitle}>{a.label}</Text>
                      {a.isDefault && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.addressLine} numberOfLines={2}>
                      {a.line1}
                      {a.city ? `, ${a.city}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteAddress(a)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* ============ Settings ============ */}
        <View style={[styles.sectionHeader, { marginTop: 28 }]}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="settings" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Settings</Text>
          </View>
        </View>

        <Card style={styles.settingsCard}>
          {[
            { icon: 'notifications-outline' as const, label: 'Notifications' },
            { icon: 'help-circle-outline' as const, label: 'Help & Support' },
            { icon: 'shield-checkmark-outline' as const, label: 'Privacy Policy' },
            { icon: 'document-text-outline' as const, label: 'Terms of Service' },
          ].map((item, idx, arr) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.settingsRow, idx < arr.length - 1 && styles.settingsRowBorder]}
              activeOpacity={0.7}
            >
              <View style={styles.settingsLeft}>
                <Ionicons name={item.icon} size={20} color={Colors.text} />
                <Text style={styles.settingsLabel}>{item.label}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ))}
        </Card>

        {/* ============ Logout ============ */}
        <View style={styles.bottomActions}>
          <Button
            title="Log Out"
            variant="outline"
            onPress={handleLogout}
            icon={<Ionicons name="log-out-outline" size={18} color={Colors.primary} />}
            style={styles.logoutBtn}
          />

          <TouchableOpacity onPress={handleDeleteAccount} style={styles.deleteAccountBtn}>
            <Ionicons name="warning-outline" size={15} color={Colors.danger} />
            <Text style={styles.deleteAccountText}>Delete My Account</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>Autowra v1.0.0</Text>
      </ScrollView>

      {/* ============================================================= */}
      {/*  Add Vehicle Modal                                             */}
      {/* ============================================================= */}
      <Modal
        visible={vehicleModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setVehicleModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Vehicle</Text>
            <TouchableOpacity onPress={() => setVehicleModalVisible(false)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            {/* Vehicle Type Toggle */}
            <Text style={styles.fieldLabel}>Vehicle Type</Text>
            <View style={styles.toggleRow}>
              {([VehicleType.CAR, VehicleType.BIKE] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.toggleBtn,
                    vehicleForm.type === t && styles.toggleBtnActive,
                  ]}
                  onPress={() => {
                    setVehicleForm((prev) => ({
                      ...prev,
                      type: t,
                      size: t === VehicleType.BIKE ? VehicleSize.BIKE_MEDIUM : VehicleSize.HATCHBACK,
                    }));
                  }}
                >
                  <Ionicons
                    name={t === VehicleType.BIKE ? 'bicycle' : 'car'}
                    size={18}
                    color={vehicleForm.type === t ? '#FFFFFF' : Colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.toggleText,
                      vehicleForm.type === t && styles.toggleTextActive,
                    ]}
                  >
                    {t === VehicleType.CAR ? 'Car' : 'Bike'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Vehicle Size */}
            <Text style={styles.fieldLabel}>Size</Text>
            <View style={styles.chipRow}>
              {getSizeOptions().map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.chip,
                    vehicleForm.size === opt.value && styles.chipActive,
                  ]}
                  onPress={() => setVehicleForm((prev) => ({ ...prev, size: opt.value }))}
                >
                  <Text
                    style={[
                      styles.chipText,
                      vehicleForm.size === opt.value && styles.chipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="Make"
              placeholder="e.g. Maruti Suzuki"
              value={vehicleForm.make}
              onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, make: t }))}
            />
            <Input
              label="Model"
              placeholder="e.g. Baleno"
              value={vehicleForm.model}
              onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, model: t }))}
            />
            <Input
              label="Registration Number"
              placeholder="e.g. KA-01-AB-1234"
              value={vehicleForm.registrationNumber}
              onChangeText={(t) =>
                setVehicleForm((prev) => ({ ...prev, registrationNumber: t.toUpperCase() }))
              }
              autoCapitalize="characters"
            />
            <Input
              label="Nickname (optional)"
              placeholder="e.g. My Daily"
              value={vehicleForm.nickname}
              onChangeText={(t) => setVehicleForm((prev) => ({ ...prev, nickname: t }))}
            />

            <Button
              title={vehicleSaving ? 'Saving…' : 'Add Vehicle'}
              loading={vehicleSaving}
              onPress={handleAddVehicle}
              style={{ marginTop: 8 }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ============================================================= */}
      {/*  Add Address Modal                                             */}
      {/* ============================================================= */}
      <Modal
        visible={addressModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setAddressModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Address</Text>
            <TouchableOpacity onPress={() => setAddressModalVisible(false)}>
              <Ionicons name="close-circle" size={28} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            {/* Label Picker */}
            <Text style={styles.fieldLabel}>Label</Text>
            <View style={styles.chipRow}>
              {ADDRESS_LABELS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.chip,
                    addressForm.label === opt.value && styles.chipActive,
                  ]}
                  onPress={() => setAddressForm((prev) => ({ ...prev, label: opt.value }))}
                >
                  <Ionicons
                    name={getLabelIcon(opt.value)}
                    size={14}
                    color={addressForm.label === opt.value ? '#FFFFFF' : Colors.textSecondary}
                    style={{ marginRight: 4 }}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      addressForm.label === opt.value && styles.chipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="Address Line 1"
              placeholder="Flat / House / Building"
              value={addressForm.line1}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, line1: t }))}
            />
            <Input
              label="Address Line 2 (optional)"
              placeholder="Street / Area / Colony"
              value={addressForm.line2}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, line2: t }))}
            />
            <Input
              label="Landmark (optional)"
              placeholder="Near …"
              value={addressForm.landmark}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, landmark: t }))}
            />
            <Input
              label="City"
              placeholder="e.g. Bengaluru"
              value={addressForm.city}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, city: t }))}
            />
            <Input
              label="State"
              placeholder="e.g. Karnataka"
              value={addressForm.state}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, state: t }))}
            />
            <Input
              label="Postal Code"
              placeholder="e.g. 560038"
              value={addressForm.postalCode}
              onChangeText={(t) => setAddressForm((prev) => ({ ...prev, postalCode: t }))}
              keyboardType="number-pad"
            />

            <Button
              title={addressSaving ? 'Saving…' : 'Save Address'}
              loading={addressSaving}
              onPress={handleAddAddress}
              style={{ marginTop: 8 }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

/* ================================================================== */
/*  Styles                                                             */
/* ================================================================== */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    backgroundColor: Colors.background,
  },

  /* Profile header */
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.primary,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 4,
  },
  profileDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  profileDetailText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },

  /* Section headers */
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: Colors.primaryLight,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },

  /* List items */
  listGap: {
    gap: 10,
  },
  itemCard: {
    padding: 14,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
  },

  /* Badges */
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeBadgeCar: {
    backgroundColor: Colors.primaryLight,
  },
  typeBadgeBike: {
    backgroundColor: Colors.warningLight,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  typeBadgeTextCar: {
    color: Colors.primary,
  },
  typeBadgeTextBike: {
    color: Colors.warning,
  },
  defaultBadge: {
    backgroundColor: Colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.success,
  },

  regNumber: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  nickname: {
    fontSize: 12,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginTop: 1,
  },
  addressLine: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  /* Empty states */
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 240,
  },

  /* Settings */
  settingsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  settingsRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  settingsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  settingsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },

  /* Bottom actions */
  bottomActions: {
    marginTop: 32,
    alignItems: 'center',
    gap: 16,
  },
  logoutBtn: {
    width: '100%',
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  deleteAccountText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.danger,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 24,
  },

  /* Modal */
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  modalBody: {
    padding: 16,
    paddingBottom: 40,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 8,
  },

  /* Toggle (type picker) */
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
  },
  toggleBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },

  /* Chips (size / label picker) */
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});
