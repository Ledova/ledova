import { TouchableOpacity } from 'react-native';
import { MoonIcon, SunIcon } from 'phosphor-react-native';
import { useAppTheme, useThemeChoice } from '../../contexts';

export function AppearanceButton() {
  const theme = useAppTheme();
  const { mode, setMode } = useThemeChoice();
  const dark = mode === 'dark';
  const Icon = dark ? SunIcon : MoonIcon;
  return (
    <TouchableOpacity
      accessibilityRole="switch"
      accessibilityLabel="Dark theme"
      accessibilityState={{ checked: dark }}
      onPress={() => setMode(dark ? 'paper' : 'dark')}
      hitSlop={2}
      style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon size={theme.icon.sizes.md} color={theme.colors.text.muted} />
    </TouchableOpacity>
  );
}
