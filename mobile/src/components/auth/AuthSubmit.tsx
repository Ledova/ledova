import type { ReactNode } from 'react';
import { useThemedStyles } from '../../contexts';
import { PrimaryButton } from '../buttons';

export function AuthSubmit({
  busy,
  busyLabel,
  disabled = busy,
  onPress,
  accessibilityLabel,
  icon,
  children,
}: {
  busy: boolean;
  busyLabel: string;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const styles = useThemedStyles((theme) => ({
    glow: {
      shadowColor: theme.colors.interactive.active,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.mode === 'dark' ? 0 : 0.4,
      shadowRadius: 8,
      elevation: theme.mode === 'dark' ? 0 : 4,
    },
  }));
  return (
    <PrimaryButton
      onPress={onPress}
      disabled={disabled}
      loading={busy}
      busyLabel={busyLabel}
      accessibilityLabel={accessibilityLabel}
      icon={icon}
      fullWidth
      style={disabled || busy ? undefined : styles.glow}
    >
      {children}
    </PrimaryButton>
  );
}
