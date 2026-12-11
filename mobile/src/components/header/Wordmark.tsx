import { Text, View } from 'react-native';
import { useAppTheme } from '../../contexts';
import { LogoMark } from '../LogoMark';

export function Wordmark() {
  const theme = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LogoMark width={28} />
      <Text
        allowFontScaling={false}
        style={{
          fontFamily: theme.fontFamily.display,
          fontSize: 26,
          letterSpacing: -0.26,
          color: theme.colors.text.primary,
          transform: [{ translateY: 3 }],
        }}
      >
        Ledova
      </Text>
    </View>
  );
}
