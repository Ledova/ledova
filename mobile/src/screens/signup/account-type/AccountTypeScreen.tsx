import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { UserIcon, BuildingsIcon } from 'phosphor-react-native';
import { COMPANY_APPROVAL_NOTICE, SIGNUP_ACCOUNT_TYPES, useSignupAccountType } from '@ledova/shared';
import { GradientBackground } from '../../../components/GradientBackground';
import { AuthTopBar, ScreenHeader } from '../../../components/header';
import { AuthDivider } from '../../../components/auth/AuthDivider';
import { AuthFooter, AuthFooterText, AuthLink } from '../../../components/auth/AuthFooter';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { useAppTheme, useThemedStyles } from '../../../contexts';
import { AuthError } from '../../../components/auth/AuthError';

const ACCOUNT_ICONS = { investor: UserIcon, company: BuildingsIcon } as const;

export function AccountTypeScreen() {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    container: {
      flex: 1,
    },
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.md,
      justifyContent: 'center',
    },
    choices: {
      gap: theme.spacing.smd,
    },
    choice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: theme.borderRadius.lg,
      backgroundColor: theme.colors.surface.raised,
    },
    choiceIcon: {
      padding: theme.spacing.sm,
      borderRadius: theme.borderRadius.full,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      backgroundColor: theme.colors.surface.tertiary,
    },
    choiceContent: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    choiceTitle: {
      fontFamily: theme.fontFamily.display,
      fontSize: theme.fontSize.xl,
      lineHeight: 28,
      letterSpacing: -0.2,
      color: theme.colors.text.primary,
    },
    choiceDescription: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.text.muted,
    },
    disabled: {
      opacity: 0.5,
    },
  }));
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { account, awaitsApproval, isSubmitting, error, chooseRole } = useSignupAccountType();

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar signOutDisabled={isSubmitting} />
        <View style={styles.content}>
          <ScreenHeader title="Choose account type" subtitle="How will you be using Ledova?" />

          {error ? <AuthError message={error} errorMargin="md" /> : null}

          <View style={styles.choices}>
            {SIGNUP_ACCOUNT_TYPES.map((option) => {
              const Icon = ACCOUNT_ICONS[option.role];
              const disabled = isSubmitting || !account || awaitsApproval(option.role);
              return (
                <Pressable
                  key={option.role}
                  accessibilityRole="button"
                  accessibilityLabel={option.title}
                  disabled={disabled}
                  style={[styles.choice, disabled ? styles.disabled : null]}
                  onPress={() => void chooseRole(option.role, () => navigation.navigate('UserProfile'))}
                >
                  <View style={styles.choiceIcon}>
                    <Icon size={theme.icon.sizes.lg} color={theme.colors.text.muted} />
                  </View>
                  <View style={styles.choiceContent}>
                    <Text style={styles.choiceTitle}>{option.title}</Text>
                    <Text style={styles.choiceDescription}>{option.description}</Text>
                  </View>
                </Pressable>
              );
            })}
            {awaitsApproval('company') ? <Text style={styles.choiceDescription}>{COMPANY_APPROVAL_NOTICE}</Text> : null}
          </View>

          <AuthDivider />

          <AuthFooter>
            <AuthFooterText>
              <AuthLink disabled={isSubmitting} onPress={() => navigation.navigate('SignUp')}>
                Go back
              </AuthLink>
            </AuthFooterText>
          </AuthFooter>
        </View>
      </SafeAreaView>
    </GradientBackground>
  );
}
