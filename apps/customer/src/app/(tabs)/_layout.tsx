import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Platform } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: Colors.secondary,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Autowra',
          tabBarLabel: 'Home',
          headerShown: false,
          tabBarIcon: (props) => (
            <Ionicons name="water" size={props.size} color={typeof props.color === 'string' ? props.color : Colors.primary} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'My Bookings',
          tabBarLabel: 'Bookings',
          tabBarIcon: (props) => (
            <Ionicons name="calendar-outline" size={props.size} color={typeof props.color === 'string' ? props.color : Colors.primary} />
          ),
        }}
      />
      <Tabs.Screen
        name="subscriptions"
        options={{
          title: 'Autowra Plus',
          tabBarLabel: 'Plus Pass',
          tabBarIcon: (props) => (
            <Ionicons name="sparkles-outline" size={props.size} color={typeof props.color === 'string' ? props.color : Colors.primary} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'My Profile & Garage',
          tabBarLabel: 'Profile',
          tabBarIcon: (props) => (
            <Ionicons name="person-outline" size={props.size} color={typeof props.color === 'string' ? props.color : Colors.primary} />
          ),
        }}
      />
    </Tabs>
  );
}
