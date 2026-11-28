import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../lib/auth-context';
import { StatusBar } from 'expo-status-bar';
import { Colors } from '../theme/colors';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: '#FFFFFF' },
              headerTintColor: Colors.secondary,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: Colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
            <Stack.Screen name="booking/service-select" options={{ title: 'Select Service' }} />
            <Stack.Screen name="booking/addons" options={{ title: 'Customize Add-ons' }} />
            <Stack.Screen name="booking/slot-picker" options={{ title: 'Address & Time Slot' }} />
            <Stack.Screen name="booking/review" options={{ title: 'Review & Pay' }} />
            <Stack.Screen name="booking/payment" options={{ title: 'Complete Payment' }} />
            <Stack.Screen name="booking/success" options={{ headerShown: false }} />
            <Stack.Screen name="track/[id]" options={{ title: 'Live Service Tracking' }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
