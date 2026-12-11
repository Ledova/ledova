import { View, Text, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground } from '../../../components/GradientBackground';
import { PrimaryButton } from '../../../components/buttons';
import { AuthTopBar, ScreenHeader } from '../../../components/header';
import { AuthDivider } from '../../../components/auth/AuthDivider';
import { AuthSubmit } from '../../../components/auth/AuthSubmit';
import { AuthFooter, AuthFooterText, AuthLink } from '../../../components/auth/AuthFooter';
import { Field } from '../../../components/Field';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { UserIcon, WarningCircleIcon } from 'phosphor-react-native';
import { FIELD_LIMITS, useRole, useSignupUserProfile } from '@ledova/shared';
import { layout } from '../../../styles';
import { useAppTheme, useThemedStyles } from '../../../contexts';

export function UserProfileScreen() {
  const theme = useAppTheme();
  const { isCompany, isLoading: roleLoading } = useRole();
  const styles = useThemedStyles((theme) => ({
    container: {
      flex: 1,
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: layout.screenBottomPadding,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      marginTop: theme.spacing.md,
      fontSize: theme.fontSize.base,
      color: theme.colors.text.muted,
    },
    formContainer: {
      backgroundColor: theme.colors.surface.raised,
      borderRadius: theme.borderRadius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      padding: theme.spacing.md,
    },
    errorContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.error.default + '1A',
      borderWidth: 1,
      borderColor: theme.colors.form.borderError,
      borderRadius: theme.borderRadius.md,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.lg,
    },
    errorText: {
      color: theme.colors.form.error,
      fontSize: theme.fontSize.sm,
      marginLeft: theme.spacing.sm,
      flex: 1,
    },
    fieldContainer: {
      marginBottom: theme.spacing.lg,
    },
    errorStateContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xl,
    },
    errorStateTitle: {
      fontSize: theme.fontSize.xl,
      fontWeight: theme.fontWeight.semibold,
      color: theme.colors.text.primary,
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    errorStateMessage: {
      fontSize: theme.fontSize.base,
      color: theme.colors.text.muted,
      textAlign: 'center',
      marginBottom: theme.spacing.xl,
    },
  }));
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { form, errors, generalError, isLoading, isSubmitting, setFieldValue, handleSubmit, retryLoad } =
    useSignupUserProfile();

  const handleContinue = async () => {
    await handleSubmit(() => {
      navigation.navigate(isCompany ? 'CompanyRegistration' : 'Review');
    });
  };

  const handleBack = () => {
    navigation.navigate('AccountType');
  };

  if (isLoading || roleLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <AuthTopBar />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.interactive.active} />
          <Text style={styles.loadingText}>Loading profile data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (generalError && !form.fullName && !isSubmitting) {
    return (
      <SafeAreaView style={styles.container}>
        <AuthTopBar />
        <View style={styles.errorStateContainer}>
          <WarningCircleIcon
            size={theme.icon.sizes.md}
            color={theme.colors.status.error.text}
            weight={theme.icon.weights.regular}
          />
          <Text style={styles.errorStateTitle}>Unable to load profile</Text>
          <Text style={styles.errorStateMessage}>{generalError}</Text>
          <PrimaryButton onPress={retryLoad}>Try again</PrimaryButton>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar signOutDisabled={isSubmitting} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <ScreenHeader
              icon={
                <UserIcon
                  size={theme.icon.sizes.md}
                  color={theme.colors.text.muted}
                  weight={theme.icon.weights.regular}
                />
              }
              title="Personal details"
            />

            <View style={styles.formContainer}>
              {generalError && (
                <View style={styles.errorContainer}>
                  <WarningCircleIcon
                    size={theme.icon.sizes.md}
                    color={theme.colors.status.error.icon}
                    weight={theme.icon.weights.regular}
                  />
                  <Text style={styles.errorText}>{generalError}</Text>
                </View>
              )}

              <View style={styles.fieldContainer}>
                <Field
                  filled
                  label="Full name"
                  icon={
                    <UserIcon
                      size={theme.icon.sizes.md}
                      color={theme.colors.text.subtle}
                      weight={theme.icon.weights.regular}
                    />
                  }
                  placeholder="John Doe"
                  maxLength={FIELD_LIMITS.PROFILE_NAME}
                  value={form.fullName}
                  onChange={(text) => setFieldValue('fullName', text)}
                  editable={!isSubmitting}
                  error={errors.fullName?.join(' ')}
                />
              </View>

              <AuthSubmit busy={isSubmitting} busyLabel="Saving…" onPress={handleContinue}>
                Continue
              </AuthSubmit>
            </View>

            <AuthDivider />

            <AuthFooter>
              <AuthFooterText>
                <AuthLink disabled={isSubmitting} onPress={handleBack}>
                  Go back
                </AuthLink>
              </AuthFooterText>
            </AuthFooter>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}
