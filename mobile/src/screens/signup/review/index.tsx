import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GradientBackground } from '../../../components/GradientBackground';
import { PrimaryButton } from '../../../components/buttons';
import { AuthTopBar, ScreenHeader } from '../../../components/header';
import { AuthDivider } from '../../../components/auth/AuthDivider';
import { AuthSubmit } from '../../../components/auth/AuthSubmit';
import { AuthFooter, AuthFooterText, AuthLink } from '../../../components/auth/AuthFooter';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { ClipboardTextIcon } from 'phosphor-react-native';
import { layout } from '../../../styles';
import { useAppTheme, useThemedStyles } from '../../../contexts';
import { useReview } from './useReview';
import { COMPANY_TYPES } from '@ledova/shared';
import { PUBLIC_LINKS } from '../../../config/publicLinks';
import { Fact, Rows, Section, useCardStyles } from '../../../components/Ledger';

export function ReviewScreen() {
  const theme = useAppTheme();
  const card = useCardStyles(false);
  const styles = useThemedStyles((theme) => ({
    container: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.xs,
      paddingBottom: layout.screenBottomPadding,
    },
    sections: {
      gap: theme.spacing.md,
    },
    termsCard: {
      gap: theme.spacing.md,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: theme.spacing.md,
    },
    loadingText: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      color: theme.colors.text.muted,
    },
    errorContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.xl,
    },
    errorTitle: {
      fontFamily: theme.fontFamily.medium,
      fontSize: theme.fontSize.lg,
      color: theme.colors.form.error,
      marginBottom: theme.spacing.sm,
    },
    errorMessage: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.base,
      color: theme.colors.status.error.icon,
      textAlign: 'center',
    },
    infoList: {
      gap: theme.spacing.md,
    },
    errorText: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 20,
      color: theme.colors.status.error.icon,
    },
    termsText: {
      fontFamily: theme.fontFamily.regular,
      fontSize: theme.fontSize.sm,
      lineHeight: 22.75,
      color: theme.colors.text.body,
    },
    linkText: {
      color: theme.colors.interactive.active,
      textDecorationLine: 'underline',
    },
    backLink: {
      fontFamily: theme.fontFamily.semibold,
      fontSize: theme.fontSize.sm,
      color: theme.colors.interactive.active,
    },
  }));
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const {
    data,
    company,
    isCompany,
    isLoading,
    error,
    completionError,
    completeSignup,
    isSubmitting,
    canCompleteSignup,
    retryLoad,
    authorityRequest,
    authorityError,
    resetAuthorityRequest,
    isResettingAuthority,
  } = useReview();
  const busy = isSubmitting || isResettingAuthority;
  const finish = async () => {
    if (!canCompleteSignup || busy) return;
    try {
      await completeSignup();
    } catch {
      return;
    }
  };

  const handleBack = () => {
    if (!busy) navigation.navigate(isCompany ? 'CompanyRegistration' : 'UserProfile');
  };

  const handleOpenTerms = async () => {
    try {
      const supported = await Linking.canOpenURL(PUBLIC_LINKS.termsOfService);
      if (supported) {
        await Linking.openURL(PUBLIC_LINKS.termsOfService);
      } else {
        Alert.alert('Error', `Unable to open URL: ${PUBLIC_LINKS.termsOfService}`);
      }
    } catch {
      Alert.alert('Error', 'Failed to open Terms of Service');
    }
  };

  const handleOpenPrivacyPolicy = async () => {
    try {
      const supported = await Linking.canOpenURL(PUBLIC_LINKS.privacyPolicy);
      if (supported) {
        await Linking.openURL(PUBLIC_LINKS.privacyPolicy);
      } else {
        Alert.alert('Error', `Unable to open URL: ${PUBLIC_LINKS.privacyPolicy}`);
      }
    } catch {
      Alert.alert('Error', 'Failed to open Privacy Policy');
    }
  };

  if (isLoading) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.container}>
          <AuthTopBar />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.interactive.active} />
            <Text style={styles.loadingText}>Loading review data...</Text>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  if (error) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.container}>
          <AuthTopBar />
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>Error loading data</Text>
            <Text style={styles.errorMessage}>{error}</Text>
            <PrimaryButton onPress={retryLoad}>Try again</PrimaryButton>
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  const { userProfile } = data;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.container}>
        <AuthTopBar signOutDisabled={busy} />
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ScreenHeader
            icon={
              <ClipboardTextIcon
                size={theme.icon.sizes.lg}
                color={theme.colors.text.muted}
                weight={theme.icon.weights.regular}
              />
            }
            title={isCompany ? 'Complete company setup' : 'Review & confirm'}
            subtitle={
              isCompany
                ? 'Review your saved details. Documents and team setup can wait until your dashboard.'
                : 'Please review your information before completing signup'
            }
            review
          />

          <View style={styles.sections}>
            <Section title="Personal information" inFrame={false}>
              {userProfile ? (
                <Rows>
                  <Fact label="Full name" inline>
                    {userProfile.fullName ?? ''}
                  </Fact>
                  {userProfile.residentialAddress ? (
                    <Fact label="Address" inline>
                      {userProfile.residentialAddress}
                    </Fact>
                  ) : null}
                </Rows>
              ) : (
                <Text style={styles.errorText}>No personal information found.</Text>
              )}
            </Section>

            {isCompany ? (
              <Section title="Company information" inFrame={false}>
                {company ? (
                  <Rows>
                    <Fact label="Company name" inline>
                      {company.name}
                    </Fact>
                    <Fact label="ACN" inline>
                      {company.acn}
                    </Fact>
                    {company.abn ? (
                      <Fact label="ABN" inline>
                        {company.abn}
                      </Fact>
                    ) : null}
                    <Fact label="Type" inline>
                      {COMPANY_TYPES.find((type) => type.value === company.companyType)?.label ??
                        company.companyType ??
                        ''}
                    </Fact>
                  </Rows>
                ) : (
                  <Text style={styles.errorText}>No company information found.</Text>
                )}
              </Section>
            ) : null}

            <View style={[card.card, styles.termsCard]}>
              {isCompany && company ? (
                <View style={styles.infoList}>
                  <Text style={styles.termsText}>
                    By completing setup, you confirm that you are authorised to act for {company.name}, including
                    administering its workspace and users, and accept the{' '}
                    <Text style={styles.linkText} onPress={handleOpenTerms}>
                      Terms of Service
                    </Text>{' '}
                    on its behalf. The company stays responsible for its records, decisions and legal obligations;
                    Ledova does not review or approve them.
                  </Text>
                  {authorityError ? (
                    <View style={styles.infoList}>
                      <Text accessibilityRole="alert" style={styles.errorText}>
                        {authorityError}
                      </Text>
                      {authorityRequest?.status === 'pending' ? (
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={busy}
                          onPress={() => void resetAuthorityRequest().catch(() => undefined)}
                        >
                          <Text style={styles.backLink}>Update saved setup</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={() => void retryLoad().catch(() => undefined)}
                      >
                        <Text style={styles.backLink}>Try again</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.termsText}>
                  By completing signup, you accept the{' '}
                  <Text style={styles.linkText} onPress={handleOpenTerms}>
                    Terms of Service
                  </Text>{' '}
                  and{' '}
                  <Text style={styles.linkText} onPress={handleOpenPrivacyPolicy}>
                    Privacy Policy
                  </Text>
                  .
                </Text>
              )}
              {!canCompleteSignup && (
                <Text style={styles.errorText}>Please ensure all information is complete to proceed.</Text>
              )}
              {completionError && (
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {completionError}
                </Text>
              )}
              <AuthSubmit
                busy={busy}
                busyLabel="Completing…"
                disabled={!canCompleteSignup || busy}
                onPress={() => void finish()}
              >
                {isCompany ? 'Complete company setup' : 'Complete signup'}
              </AuthSubmit>
            </View>
          </View>

          <AuthDivider />

          <AuthFooter>
            <AuthFooterText>
              <AuthLink disabled={busy} onPress={handleBack}>
                Go back
              </AuthLink>
            </AuthFooterText>
          </AuthFooter>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}
