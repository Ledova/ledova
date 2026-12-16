import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator, type NativeStackHeaderProps } from '@react-navigation/native-stack';
import type { NavigationProp } from '@react-navigation/native';
import { useNotifications } from '@ledova/shared';
import type { Anchor } from '../components/AnchoredPanel';
import { InSignedInFrame, type FrameOptions } from '../components/InSignedInFrame';
import { NotificationsPanel, useFollowPush } from '../components/notifications';
import { MemberRecordsProvider, useAppTheme } from '../contexts';
import { CertificatesScreen } from '../screens/documents/CertificatesScreen';
import { CompanyPackScreen } from '../screens/documents/CompanyPackScreen';
import { InspectionCopiesScreen } from '../screens/documents/InspectionCopiesScreen';
import { DashboardScreen } from '../screens/holdings/DashboardScreen';
import { InvitationScreen } from '../screens/holdings/InvitationScreen';
import { ActivityScreen } from '../screens/ledger/ActivityScreen';
import { CorrectionsScreen } from '../screens/ledger/CorrectionsScreen';
import { IssueSharesScreen } from '../screens/ledger/IssueSharesScreen';
import { LedgerScreen } from '../screens/ledger/LedgerScreen';
import { ShareClassScreen } from '../screens/ledger/ShareClassScreen';
import { TransferPreparationScreen } from '../screens/ledger/TransferPreparationScreen';
import { TransferSharesScreen } from '../screens/ledger/TransferSharesScreen';
import { AccountScreen, DataPrivacyScreen, SettingsScreen } from '../screens/settings';
import { AuthorityRequestScreen } from '../screens/settings/AuthorityRequestScreen';
import { AuthorityScreen } from '../screens/settings/AuthorityScreen';
import { TeamScreen } from '../screens/settings/TeamScreen';
import { EmployeeAwardScreen } from '../screens/shareholders/EmployeeAwardScreen';
import { EmployeeSchemeScreen } from '../screens/shareholders/EmployeeSchemeScreen';
import { MemberAccessScreen } from '../screens/shareholders/MemberAccessScreen';
import { ParticularsScreen } from '../screens/shareholders/ParticularsScreen';
import { ShareholderScreen } from '../screens/shareholders/ShareholderScreen';
import { ShareholdersScreen } from '../screens/shareholders/ShareholdersScreen';
import type { MenuRoute, Section } from './AppMenu';
import { TopBar } from './headers';

export type ClassOrigin = 'IssueShares' | 'TransferShares' | 'Corrections' | 'Shareholders';

export type SignedInStackParamList = {
  Dashboard: { record?: string; award?: string } | undefined;
  Ledger: { outcome?: string } | undefined;
  ShareClass: {
    company: string;
    token: string;
    from?: ClassOrigin;
  };
  Activity: { company: string; attention?: boolean } | undefined;
  IssueShares: { company: string; token: string; member?: string; award?: string; record?: string } | undefined;
  TransferShares: { company: string; token: string; record?: string; outcome?: string } | undefined;
  TransferPreparation: { company: string; token: string; fromMember?: string; toMember?: string };
  Corrections: { company: string; token: string; record?: string } | undefined;
  RegisterSetup: {
    company: string;
    openingMember?: string;
    token?: string;
    from?: ClassOrigin;
  };
  Shareholders: undefined;
  Shareholder: { company: string; member: string; outcome?: string };
  ShareholderParticulars: { company: string; member: string };
  EmployeeScheme: undefined;
  EmployeeAward: { company: string; token: string; award: string };
  MemberAccess: { company?: string; inviteMember?: string } | undefined;
  Certificates: { record?: string; token?: string; fromDashboard?: true } | undefined;
  InspectionCopies: undefined;
  CompanyPack: undefined;
  Settings: undefined;
  Account: undefined;
  DataPrivacy: undefined;
  Team: { accept?: boolean; fromAccount?: true } | undefined;
  Authority: undefined;
  AuthorityRequest: { uuid: string };
  Invitation: undefined;
};

const Stack = createNativeStackNavigator<SignedInStackParamList>();

export function SignedInNavigator() {
  const theme = useAppTheme();
  const [notificationsAnchor, setNotificationsAnchor] = useState<Anchor | null>(null);
  const { unreadCount } = useNotifications();
  const closeNotifications = useCallback(() => setNotificationsAnchor(null), []);
  useFollowPush(closeNotifications);
  const topBar = (
    current: Section,
    back?: { route: keyof SignedInStackParamList; label: string; keepParams?: boolean },
  ) => ({
    headerShown: true,
    header: ({ navigation, route, options }: NativeStackHeaderProps) => (
      <TopBar
        navigation={navigation as NavigationProp<Record<MenuRoute, undefined>>}
        route={route.name}
        title={options.title}
        action={(options as FrameOptions).action}
        current={current}
        back={
          back && !(options as FrameOptions).held
            ? { ...back, params: back.keepParams ? route.params : undefined }
            : undefined
        }
        onNotifications={setNotificationsAnchor}
        notificationsOpen={!!notificationsAnchor}
        unreadCount={unreadCount}
      />
    ),
  });
  return (
    <MemberRecordsProvider>
      <InSignedInFrame.Provider value>
        <View style={{ flex: 1 }}>
          <Stack.Navigator
            initialRouteName="Dashboard"
            screenOptions={{ contentStyle: { backgroundColor: theme.colors.surface.base } }}
          >
            <Stack.Screen name="Dashboard" component={DashboardScreen} options={topBar('Dashboard')} />
            <Stack.Screen name="Ledger" component={LedgerScreen} options={topBar('Ledger')} />
            <Stack.Screen
              name="ShareClass"
              component={ShareClassScreen}
              options={topBar('Ledger', { route: 'Ledger', label: 'Back to Ledger' })}
            />
            <Stack.Screen name="Activity" component={ActivityScreen} options={topBar('Ledger')} />
            <Stack.Screen
              name="IssueShares"
              component={IssueSharesScreen}
              options={topBar('Ledger', { route: 'Activity', label: 'Back to Activity' })}
            />
            <Stack.Screen
              name="TransferShares"
              component={TransferSharesScreen}
              options={topBar('Ledger', { route: 'Activity', label: 'Back to Activity' })}
            />
            <Stack.Screen
              name="TransferPreparation"
              component={TransferPreparationScreen}
              options={topBar('Ledger', {
                route: 'TransferShares',
                label: 'Back to Transfer shares',
                keepParams: true,
              })}
            />
            <Stack.Screen
              name="Corrections"
              component={CorrectionsScreen}
              options={topBar('Ledger', { route: 'Activity', label: 'Back to Activity' })}
            />
            <Stack.Screen
              name="RegisterSetup"
              component={ShareClassScreen}
              options={topBar('Ledger', { route: 'Ledger', label: 'Back to Ledger' })}
            />
            <Stack.Screen name="Shareholders" component={ShareholdersScreen} options={topBar('Shareholders')} />
            <Stack.Screen
              name="Shareholder"
              component={ShareholderScreen}
              options={topBar('Shareholders', { route: 'Shareholders', label: 'Back to Shareholders' })}
            />
            <Stack.Screen
              name="ShareholderParticulars"
              component={ParticularsScreen}
              options={topBar('Shareholders', { route: 'Shareholder', label: 'Back to shareholder', keepParams: true })}
            />
            <Stack.Screen name="EmployeeScheme" component={EmployeeSchemeScreen} options={topBar('Shareholders')} />
            <Stack.Screen
              name="EmployeeAward"
              component={EmployeeAwardScreen}
              options={topBar('Shareholders', { route: 'EmployeeScheme', label: 'Back to Employee share scheme' })}
            />
            <Stack.Screen name="MemberAccess" component={MemberAccessScreen} options={topBar('Settings')} />
            <Stack.Screen
              name="Certificates"
              component={CertificatesScreen}
              options={({ route }) =>
                topBar(
                  'Documents',
                  route.params?.fromDashboard ? { route: 'Dashboard', label: 'Back to Dashboard' } : undefined,
                )
              }
            />
            <Stack.Screen name="InspectionCopies" component={InspectionCopiesScreen} options={topBar('Documents')} />
            <Stack.Screen name="CompanyPack" component={CompanyPackScreen} options={topBar('Documents')} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={topBar('Settings')} />
            <Stack.Screen name="Account" component={AccountScreen} options={topBar('Settings')} />
            <Stack.Screen name="DataPrivacy" component={DataPrivacyScreen} options={topBar('Settings')} />
            <Stack.Screen name="Team" component={TeamScreen} options={topBar('Settings')} />
            <Stack.Screen
              name="Authority"
              component={AuthorityScreen}
              options={topBar('Settings', { route: 'Account', label: 'Back to Account' })}
            />
            <Stack.Screen
              name="AuthorityRequest"
              component={AuthorityRequestScreen}
              options={topBar('Settings', { route: 'Authority', label: 'Back to Representative authority' })}
            />
            <Stack.Screen name="Invitation" component={InvitationScreen} options={topBar('Dashboard')} />
          </Stack.Navigator>
          <NotificationsPanel anchor={notificationsAnchor} onClose={closeNotifications} />
        </View>
      </InSignedInFrame.Provider>
    </MemberRecordsProvider>
  );
}
