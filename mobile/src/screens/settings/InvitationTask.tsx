import { useCallback, useState } from 'react';
import { useNavigation, usePreventRemove, type NavigationProp } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { USER_PREFERENCES_QUERY_KEY, ownAppointmentsKey, useUserPreferences } from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { OwnerScopedPage } from '../../components/OwnerScopedPage';
import { Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import type { OwnerProps } from '../../hooks/useOwnerGuard';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { AcceptInvitationForm } from './TeamForms';

export function InvitationTask({ fromAccount }: { fromAccount?: boolean }) {
  const navigation = useNavigation<NavigationProp<SignedInStackParamList, 'Team'>>();
  return (
    <OwnerScopedPage testID="team-scroll" title="Officer invitation">
      {({ key, ...owner }) => (
        <OwnInvitationTask
          key={key}
          {...owner}
          onClose={() => (fromAccount ? navigation.goBack() : navigation.setParams({ accept: false }))}
        />
      )}
    </OwnerScopedPage>
  );
}

function OwnInvitationTask({ owner, currentOwner, onClose }: OwnerProps & { onClose: () => void }) {
  const preferences = useUserPreferences();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  usePreventRemove(busy, () => {});
  const available = !preferences.isError && !preferences.isFetching;
  const guard = useCallback(() => {
    const current = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
    if (currentOwner() !== owner || current?.status !== 'success' || current.fetchStatus !== 'idle')
      throw new Error('Your signed-in account changed. Reopen company team.');
  }, [client, currentOwner, owner]);
  return (
    <Page
      testID="team-scroll"
      title="Officer invitation"
      held={busy}
      available={available}
      unavailable={<AccountCheck />}
    >
      <Section title="Accept a company invitation">
        <AcceptInvitationForm
          disabled={!available}
          guard={guard}
          onBusy={setBusy}
          onCancel={onClose}
          onRecorded={() => void client.invalidateQueries({ queryKey: ownAppointmentsKey(owner) })}
        />
      </Section>
    </Page>
  );
}
