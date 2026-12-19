import { useState, type ComponentProps, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useThemedStyles } from '../../contexts';
import { PasswordToggle } from '../../components/Input';
import { Field } from '../../components/Field';

function useAccountStyles() {
  return useThemedStyles((theme) => ({
    setting: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 16,
      paddingVertical: theme.spacing.smd,
    },
    text: { flex: 1, gap: theme.spacing.xs },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: theme.colors.text.primary },
    value: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 21, color: theme.colors.text.muted },
  }));
}

export function SettingRow({
  label,
  detail,
  value,
  action,
}: {
  label?: string;
  detail?: ReactNode;
  value?: string;
  action?: ReactNode;
}) {
  const look = useAccountStyles();
  const spoken = value ? `${label}: ${value}` : undefined;
  return (
    <View style={look.setting}>
      <View accessible={!!spoken} accessibilityLabel={spoken} style={look.text}>
        {!!label && <Text style={look.label}>{label}</Text>}
        {detail}
      </View>
      {!!value && (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={look.value}>{value}</Text>
        </View>
      )}
      {!!action && <View>{action}</View>}
    </View>
  );
}

export function PasswordField({ label, editable, ...props }: ComponentProps<typeof Field>) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      label={label}
      editable={editable}
      secureTextEntry={!shown}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      trailing={
        <PasswordToggle
          field={label.toLowerCase()}
          shown={shown}
          disabled={!editable}
          onPress={() => setShown(!shown)}
        />
      }
    />
  );
}
