import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PartnerAuthProvider } from '../lib/auth-context';
import { StatusBar } from 'expo-status-bar';
import { Colors } from '../theme/colors';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PartnerAuthProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: Colors.surface },
              headerTintColor: '#FFFFFF',
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: Colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
            <Stack.Screen
              name="onboarding/kyc"
              options={{ title: 'Specialist Verification & KYC' }}
            />
            <Stack.Screen
              name="job/[id]"
              options={{ title: 'Job Execution Console' }}
            />
          </Stack>
        </PartnerAuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

