import { Keyboard, Text } from 'react-native';
import { FIELD_LIMITS, INVITATION_FIELDS, type useErrorSummary, type useMemberAccessForm } from '@ledova/shared';
import { Action, ErrorText, FormActions, Loading, QueryLoadError, Section } from '../../components/Ledger';
import { Field } from '../../components/Field';
import { PersonSelect } from '../../components/PersonSelect';
import { useShareholderStyles } from './useShareholderStyles';

type Form = ReturnType<typeof useMemberAccessForm>;
type Checks = ReturnType<typeof useErrorSummary<'member' | 'email' | 'reason'>>;

export function MemberInviteForm({
  company,
  access,
  awards,
  candidates,
  recipientsError,
  recipientsReady,
  member,
  email,
  setInvitation,
  checks,
  held,
  onClose,
}: {
  company: string;
  access: Form['access'];
  awards: Form['awards'];
  candidates: Form['candidates'];
  recipientsError: string;
  recipientsReady: boolean;
  member: Form['member'];
  email: string;
  setInvitation: Form['setInvitation'];
  checks: Checks;
  held: boolean;
  onClose: () => void;
}) {
  const look = useShareholderStyles();
  const candidateOf = new Map(candidates.map((candidate) => [candidate.uuid, candidate]));
  return (
    <Section title="Invite a member">
      <PersonSelect
        label="Member or award recipient"
        people={candidates.map((candidate) => ({
          member: candidate.uuid,
          name: candidate.name,
          residentialAddress: '',
          particularsRetained: true,
          currentShares: '0',
          lastCeasedOn: null,
          awardOnly: candidate.sources.length === 1 && candidate.sources[0] === 'Award recipient',
        }))}
        value={member?.uuid ?? ''}
        onChange={(value) => setInvitation({ company, member: value, email })}
        disabled={held || !recipientsReady}
        error={checks.field('member').error}
        context={(person) => {
          const candidate = candidateOf.get(person.member);
          return candidate
            ? [candidate.classes.join(', '), ...(person.awardOnly ? [] : [candidate.sources.join(', ')])].join(' · ')
            : '';
        }}
      />
      <Field
        label="Intended recipient email"
        value={email}
        maxLength={FIELD_LIMITS.EMAIL}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!held}
        error={checks.field('email').error}
        onChange={(value) => setInvitation({ company, member: member?.uuid ?? '', email: value })}
      />
      {awards.isPending && <Loading>Loading company recipients…</Loading>}
      {awards.isError ? (
        <QueryLoadError query={awards}>The company recipients could not be loaded.</QueryLoadError>
      ) : (
        !!recipientsError && <ErrorText>{recipientsError}</ErrorText>
      )}
      {recipientsReady && candidates.length === 0 && (
        <Text style={look.muted}>Record a member or employee award before inviting its recipient.</Text>
      )}
      <Text style={look.muted}>
        Emails this person a link to accept access to their own shares and employee awards.
      </Text>
      <FormActions>
        <Action label="Cancel" disabled={held} onPress={onClose} />
        <Action
          label={access.busy ? 'Sending…' : 'Send'}
          accessibilityLabel={`${access.busy ? 'Sending…' : 'Send'} (invitation)`}
          primary
          disabled={held || !recipientsReady}
          onPress={() => {
            if (held || !recipientsReady || !checks.check(INVITATION_FIELDS) || !member) return;
            Keyboard.dismiss();
            void access.invite(member.uuid, email.trim());
          }}
        />
      </FormActions>
    </Section>
  );
}
