import { WorkspaceLinks } from '../../components/WorkspaceLinks';
import { RefreshControl } from 'react-native';
import { Page, useRefreshControl } from '../../components/Page';
import { useUserProfile } from '../../hooks/useUserProfile';
import { AccountData } from './AccountData';
import { AccountSettings } from './AccountSettings';
import { CompanyProfile } from './CompanyProfile';
import { PersonalProfile } from './PersonalProfile';

export function SettingsScreen() {
  const profile = useUserProfile();
  const refreshControl = useRefreshControl(false, () => profile.profile.refetch());

  return (
    <Page
      testID="profile-scroll"
      title="Profile"
      links={<WorkspaceLinks current="Settings" />}
      refreshControl={<RefreshControl testID="profile-refresh" {...refreshControl} />}
    >
      <CompanyProfile />
      <PersonalProfile profile={profile} />
    </Page>
  );
}

export function AccountScreen() {
  return (
    <Page testID="account-scroll" title="Account" links={<WorkspaceLinks current="Account" />}>
      <AccountSettings />
    </Page>
  );
}

export function DataPrivacyScreen() {
  return (
    <Page testID="data-privacy-scroll" title="Data and privacy">
      <AccountData />
    </Page>
  );
}
