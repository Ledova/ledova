import { Keyboard, Text, View } from 'react-native';
import {
  FIELD_LIMITS,
  MEMBER_INVITATION_STATUS_LABELS,
  formatDateTime,
  formatShortDate,
  type MemberInvitation,
  type useErrorSummary,
  type useMemberAccessForm,
  type useMemberAccessView,
} from '@ledova/shared';
import { Action, Actions, FormActions, Loading, Rows, Section } from '../../components/Ledger';
import { Field } from '../../components/Field';
import { useShareholderStyles } from './useShareholderStyles';

type Access = ReturnType<typeof useMemberAccessForm>['access'];
type AccessView = ReturnType<typeof useMemberAccessView>;
type Checks = ReturnType<typeof useErrorSummary<'member' | 'email' | 'reason'>>;

export function MemberAccessLists({
  access,
  view,
  checks,
  memberName,
  reason,
  setReason,
  held,
  busy,
}: {
  access: Access;
  view: AccessView;
  checks: Checks;
  memberName: ReturnType<typeof useMemberAccessForm>['memberName'];
  reason: string;
  setReason: ReturnType<typeof useMemberAccessForm>['setReason'];
  held: boolean;
  busy: boolean;
}) {
  const look = useShareholderStyles();
  const invitations = access.access?.invitations ?? [];
  const associations = access.access?.associations ?? [];
  const deadline = (item: MemberInvitation) =>
    item.status === 'pending'
      ? `Accept before ${formatDateTime(item.acceptanceDeadline)}`
      : item.status === 'expired'
        ? `Deadline ${formatDateTime(item.acceptanceDeadline)}`
        : '';
  return (
    <>
      {!access.readFailed && (!access.access || associations.length === 0) && (
        <Section title="People">
          {!access.access ? (
            access.checked && !access.canAdminister ? (
              <Text style={look.muted}>A company administrator manages member access.</Text>
            ) : (
              <Loading>Loading member access…</Loading>
            )
          ) : (
            <Text style={look.muted}>No member access yet.</Text>
          )}
        </Section>
      )}
      {associations.length > 0 && (
        <Section title="People">
          <View accessibilityLabel="Member access records">
            <Rows>
              {associations.map((association) => {
                const name = memberName(association.member);
                return (
                  <View key={association.uuid} style={look.row}>
                    <View style={look.line}>
                      <Text style={[look.title, look.fill]}>{name}</Text>
                      <Text style={look.status}>{association.current ? 'Current access' : 'Revoked access'}</Text>
                    </View>
                    <Text style={look.small}>
                      {`${association.acceptedEmail} · linked ${formatShortDate(association.createdAt)}`}
                    </Text>
                    {association.current && view.revokeMember !== association.uuid && (
                      <Actions>
                        <Action
                          label="Revoke"
                          accessibilityLabel={`Revoke access (${name}, ${association.acceptedEmail})`}
                          disabled={busy}
                          onPress={() => {
                            checks.reset();
                            setReason('');
                            view.setRevokeMember(association.uuid);
                          }}
                        />
                      </Actions>
                    )}
                    {association.current && view.revokeMember === association.uuid && (
                      <View style={look.group}>
                        <Field
                          label="Company action reason"
                          value={reason}
                          maxLength={FIELD_LIMITS.REASON}
                          multiline
                          editable={!held}
                          error={checks.field('reason').error}
                          onChange={setReason}
                        />
                        <FormActions>
                          <Action
                            label="Cancel"
                            accessibilityLabel={`Cancel (revoke access for ${name})`}
                            disabled={held}
                            onPress={() => {
                              Keyboard.dismiss();
                              checks.reset();
                              view.setRevokeMember('');
                            }}
                          />
                          <Action
                            label="Revoke"
                            accessibilityLabel={`Revoke access for ${name}`}
                            disabled={held}
                            onPress={() => {
                              if (held || !checks.check(['reason'])) return;
                              Keyboard.dismiss();
                              view.setRevoking({ uuid: association.uuid, name });
                            }}
                          />
                        </FormActions>
                      </View>
                    )}
                  </View>
                );
              })}
            </Rows>
          </View>
        </Section>
      )}
      {!access.readFailed && access.access && invitations.length === 0 && (
        <Section title="Invitations">
          <Text style={look.muted}>No invitations yet.</Text>
        </Section>
      )}
      {invitations.length > 0 && (
        <Section title="Invitations">
          <View accessibilityLabel="Member invitations">
            <Rows>
              {invitations.map((item) => {
                const name = memberName(item.member);
                const deadlineText = deadline(item);
                return (
                  <View key={item.uuid} style={look.row}>
                    <View style={look.line}>
                      <Text style={[look.title, look.fill]}>{name}</Text>
                      <Text style={look.status}>{MEMBER_INVITATION_STATUS_LABELS[item.status]}</Text>
                    </View>
                    <Text style={look.small}>
                      {`${item.intendedEmail} · invited ${formatShortDate(item.createdAt)}`}
                    </Text>
                    {!!deadlineText && <Text style={look.small}>{deadlineText}</Text>}
                    {item.status !== 'accepted' && item.status !== 'revoked' && (
                      <Actions>
                        <Action
                          destructive
                          label="Delete"
                          accessibilityLabel={`Delete invitation (${name}, ${item.intendedEmail})`}
                          disabled={busy}
                          onPress={() => view.setWithdrawing({ uuid: item.uuid, name })}
                        />
                      </Actions>
                    )}
                  </View>
                );
              })}
            </Rows>
          </View>
        </Section>
      )}
    </>
  );
}
