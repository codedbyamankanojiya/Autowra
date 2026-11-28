import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../theme/colors';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'accent';
}

export function Badge({ label, variant = 'neutral' }: BadgeProps) {
  const getColors = () => {
    switch (variant) {
      case 'primary':
        return { bg: '#1E3A8A', text: '#93C5FD' };
      case 'success':
        return { bg: Colors.successLight, text: '#34D399' };
      case 'warning':
        return { bg: Colors.warningLight, text: '#FBBF24' };
      case 'danger':
        return { bg: Colors.dangerLight, text: '#F87171' };
      case 'accent':
        return { bg: '#0369A1', text: '#7DD3FC' };
      default:
        return { bg: '#1E293B', text: Colors.textSecondary };
    }
  };

  const { bg, text } = getColors();

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

