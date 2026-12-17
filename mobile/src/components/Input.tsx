import type { ReactNode } from 'react';
import { TextInput, TouchableOpacity, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { EyeIcon, EyeSlashIcon } from 'phosphor-react-native';
import { useAppTheme, useThemedStyles } from '../contexts';

export function useControlFrame() {
  return useThemedStyles((theme) => ({
    frame: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.sm,
      minHeight: 48,
      paddingHorizontal: theme.spacing.smd,
      borderWidth: 1,
      borderRadius: theme.borderRadius.md,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.raised,
    },
    filled: { minHeight: 50, backgroundColor: theme.colors.surface.tertiary },
    open: { borderColor: theme.colors.brand.mid },
    disabled: { opacity: 0.5 },
    value: { flex: 1 },
    options: {
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: theme.borderRadius.md,
      overflow: 'hidden' as const,
    },
    chosen: { backgroundColor: theme.colors.surface.tertiary },
    invalid: { borderColor: theme.colors.status.error.text, backgroundColor: theme.colors.error.subtle },
    text: { fontFamily: theme.fontFamily.regular, fontSize: theme.fontSize.base, color: theme.colors.text.primary },
    placeholder: { color: theme.colors.form.placeholder },
  }));
}

export type InputProps = Omit<TextInputProps, 'style'> & {
  filled?: boolean;
  invalid?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  rows?: number;
  style?: StyleProp<ViewStyle>;
};

const LINE = 22;

export function Input({
  filled = false,
  invalid = false,
  leading,
  trailing,
  rows = 2,
  style,
  multiline,
  editable = true,
  accessibilityState,
  placeholderTextColor,
  ...props
}: InputProps) {
  const theme = useAppTheme();
  const frame = useControlFrame();
  const own = useThemedStyles((theme) => ({
    text: { flex: 1, alignSelf: 'stretch' as const, paddingHorizontal: 0, paddingVertical: theme.spacing.smd },
    lines: { minHeight: rows * LINE + 2 * theme.spacing.smd, textAlignVertical: 'top' as const },
    top: { alignItems: 'flex-start' as const },
    slot: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing.sm },
    slotTop: { paddingTop: theme.spacing.smd },
  }));
  const slot = (content: ReactNode) => content && <View style={[own.slot, multiline && own.slotTop]}>{content}</View>;
  return (
    <View
      style={[frame.frame, filled && frame.filled, filled && invalid && frame.invalid, multiline && own.top, style]}
    >
      {slot(leading)}
      <TextInput
        {...props}
        multiline={multiline}
        editable={editable}
        accessibilityState={{ ...accessibilityState, disabled: !editable }}
        placeholderTextColor={placeholderTextColor ?? theme.colors.form.placeholder}
        style={[frame.text, own.text, multiline && own.lines]}
      />
      {trailing}
    </View>
  );
}

export function PasswordToggle({
  shown,
  field = 'password',
  disabled,
  onPress,
}: {
  shown: boolean;
  field?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useAppTheme();
  const Icon = shown ? EyeSlashIcon : EyeIcon;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${shown ? 'Hide' : 'Show'} ${field}`}
      onPress={onPress}
      disabled={disabled}
      style={{ padding: theme.spacing.smd, marginRight: -theme.spacing.smd }}
    >
      <Icon size={theme.icon.sizes.md} color={theme.colors.text.subtle} weight={theme.icon.weights.regular} />
    </TouchableOpacity>
  );
}
