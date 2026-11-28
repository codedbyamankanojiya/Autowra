import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Platform } from 'react-native';

export default function PartnerTabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.cardBorder,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        headerStyle: { backgroundColor: Colors.surface },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Specialist Duty Console',
          tabBarLabel: 'Duty & Jobs',
          tabBarIcon: (props) => (
            <Ionicons
              name="speedometer"
              size={props.size}
              color={typeof props.color === 'string' ? props.color : Colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings & Settlements',
          tabBarLabel: 'Earnings',
          tabBarIcon: (props) => (
            <Ionicons
              name="wallet"
              size={props.size}
              color={typeof props.color === 'string' ? props.color : Colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Specialist Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: (props) => (
            <Ionicons
              name="person"
              size={props.size}
              color={typeof props.color === 'string' ? props.color : Colors.accent}
            />
          ),
        }}
      />
    </Tabs>
  );
}

