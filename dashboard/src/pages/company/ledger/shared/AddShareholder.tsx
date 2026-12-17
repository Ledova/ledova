import { useEffect, useRef, useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { DESTINATIONS, shareChanges, type ShareChangeOptions } from '@ledova/shared';
import { LinkRow, Section } from '@components/Ledger';
import { FormActions, PageAction } from '@components/Page';
import { registerPlace } from './registerPlace';
import { classOption } from './shareholders';

export function AddShareholder(
  props: ShareChangeOptions & { title?: string; onPerson?: () => void; onClose: () => void },
) {
  const { company, member, registers, hasRecipient, onPerson, onClose } = props;
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [choice, setChoice] = useState('');
  const { changes, commonClass } = shareChanges(props);
  const active = changes.find(({ id }) => id === choice);
  const subtitle = active ? 'Choose a share class.' : commonClass && classOption(commonClass).label;
  useEffect(() => {
    heading.current?.focus();
  }, [choice]);
  const search = `?${new URLSearchParams({ company })}`;
  const origin = { fromShareholders: company };
  const open = (change: (typeof changes)[number], token: string) => {
    if (change.id === 'issue') {
      const place = registerPlace({ company, token, task: 'issue' });
      navigate(place.to, { state: { ...place.state, issueMember: member ?? 'new' } });
    } else if (change.id === 'opening') {
      navigate(generatePath(DESTINATIONS.companyRegisterImport.path, { uuid: token }) + search, {
        state: { ...origin, openingMember: member },
      });
    } else
      navigate(generatePath(DESTINATIONS.companyRegisterTransfer.path, { uuid: token }) + search, {
        state: change.id === 'outgoing' ? { fromMember: member } : { toMember: member },
      });
  };
  return (
    <Section title={active?.label ?? props.title ?? (member ? 'Add shares' : 'Source of shares')} headingRef={heading}>
      {subtitle && <p className="text-sm text-text-muted">{subtitle}</p>}
      {active ? (
        <div className="divide-y divide-border-subtle">
          {active.registers.map((register) => (
            <LinkRow
              key={register.token.uuid}
              label={classOption(register).label}
              onClick={() => open(active, register.token.uuid)}
            />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle text-text-muted">
          {!registers.length && (
            <LinkRow
              label="Add share class"
              to={DESTINATIONS.companyRegisterSetup.path + search}
              state={member ? { ...origin, openingMember: member } : origin}
            >
              <p>Set up a class and record its first shareholders.</p>
            </LinkRow>
          )}
          {changes.map((change) => {
            const { only } = change;
            return (
              <LinkRow
                key={change.id}
                label={change.label}
                onClick={
                  change.id === 'transfer' && !hasRecipient && onPerson
                    ? onPerson
                    : () => (only ? open(change, only.token.uuid) : setChoice(change.id))
                }
              >
                <p>{change.detail}</p>
                {only && !commonClass && <p>{classOption(only).label}</p>}
              </LinkRow>
            );
          })}
          {onPerson && (
            <LinkRow label="Add person without shares" onClick={onPerson}>
              <p>Save a name and address for later.</p>
            </LinkRow>
          )}
        </div>
      )}
      <FormActions>
        <PageAction
          label={active || !member ? 'Back' : 'Cancel'}
          context={active || member ? undefined : 'to shareholders'}
          onClick={active ? () => setChoice('') : onClose}
        />
      </FormActions>
    </Section>
  );
}
