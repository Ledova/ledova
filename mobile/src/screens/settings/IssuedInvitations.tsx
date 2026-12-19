import { Text, View } from 'react-native';
import { issuedInvitationDates, scopeFacts, scopeLabels, type useCompanyTeam } from '@ledova/shared';
import { Action, Actions, Loading, QueryLoadError, Rows, Section } from '../../components/Ledger';
import type { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { useTeamStyles } from './Appointments';

export function IssuedInvitations({
  invitations,
  styles,
  look,
  canDeleteInvitation,
  disabled,
  onDelete,
}: {
  invitations: ReturnType<typeof useCompanyTeam>['invitations'];
  styles: ReturnType<typeof useCompanyStyles>;
  look: ReturnType<typeof useTeamStyles>;
  canDeleteInvitation: (target: string) => boolean;
  disabled: boolean;
  onDelete: (uuid: string) => void;
}) {
  return (
    <Section title="Invitations you issued">
      {invitations.isPending ? (
        <Loading>Loading your invitations…</Loading>
      ) : invitations.isError ? (
        <QueryLoadError query={invitations}>Your invitations could not be loaded.</QueryLoadError>
      ) : (invitations.data ?? []).length === 0 ? (
        <Text style={styles.muted}>No invitations yet.</Text>
      ) : (
        <Rows>
          {(invitations.data ?? []).map((item) => (
            <View key={item.uuid} style={look.row}>
              <Text style={look.title}>{item.companyName}</Text>
              <Text style={look.small}>{scopeFacts(item.capabilities, item.delegatableCapabilities)}</Text>
              <Text style={look.small}>{issuedInvitationDates(item)}</Text>
              {!item.acceptedAt && canDeleteInvitation(item.company) && (
                <Actions>
                  <Action
                    destructive
                    label="Delete"
                    accessibilityLabel={`Delete invitation (${item.companyName} · ${scopeLabels(item.capabilities)} · ${issuedInvitationDates(item)})`}
                    disabled={disabled}
                    onPress={() => onDelete(item.uuid)}
                  />
                </Actions>
              )}
            </View>
          ))}
        </Rows>
      )}
    </Section>
  );
}
