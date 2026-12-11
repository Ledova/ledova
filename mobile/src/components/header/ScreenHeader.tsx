import React from 'react';
import { View, Text } from 'react-native';
import { useThemedStyles } from '../../contexts';

interface ScreenHeaderProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  review?: boolean;
}

export function ScreenHeader({ icon, title, subtitle, review = false }: ScreenHeaderProps) {
  const styles = useThemedStyles((theme) => ({
    header: {
      alignItems: 'center',
      marginBottom: review ? theme.spacing.xl : theme.spacing.lg,
    },
    iconContainer: {
      padding: review ? theme.spacing.smd : theme.spacing.sm,
      marginBottom: review ? theme.spacing.md : theme.spacing.smd,
      borderRadius: theme.borderRadius.full,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.raised,
    },
    title: {
      fontSize: theme.fontSize.xxxl,
      lineHeight: 36,
      fontFamily: theme.fontFamily.display,
      letterSpacing: -0.3,
      color: theme.colors.text.primary,
      textAlign: 'center',
    },
    subtitle: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.text.muted,
      textAlign: 'center',
      marginTop: theme.spacing.sm,
    },
  }));
  return (
    <View style={styles.header}>
      {icon && <View style={styles.iconContainer}>{icon}</View>}
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}
