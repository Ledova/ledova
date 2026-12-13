import { useEffect, useRef, useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { DESTINATIONS, shareChanges, type ShareChangeOptions } from '@ledova/shared';
import { LinkRow, Section } from '@components/Ledger';
import { PageAction } from '@components/Page';
import { registerPlace } from './registerPlace';
import { classOption } from './shareholders';

export function AddShareholder(props: ShareChangeOptions & { hasRecipient: boolean; onPerson?: () => void }) {
  const { company, member, registers, hasRecipient, onPerson } = props;
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [choice, setChoice] = useState('');
  const changes = shareChanges(props);
  const active = changes.find(({ id }) => id === choice);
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
    } else if (!hasRecipient && onPerson) onPerson();
    else
      navigate(generatePath(DESTINATIONS.companyRegisterTransfer.path, { uuid: token }) + search, {
        state: { ...origin, toMember: member },
      });
  };
  return (
    <Section title={active?.label ?? 'Where do the shares come from?'} headingRef={heading}>
      {active ? (
        <>
          <p className="text-sm text-text-muted">Choose a share class.</p>
          <div className="divide-y divide-border-subtle">
            {active.registers.map((register) => (
              <LinkRow
                key={register.token.uuid}
                label={classOption(register).label}
                onClick={() => open(active, register.token.uuid)}
              />
            ))}
          </div>
          <PageAction label="Back" onClick={() => setChoice('')} />
        </>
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
            const only = change.registers.length === 1 ? change.registers[0] : undefined;
            return (
              <LinkRow
                key={change.id}
                label={change.label}
                onClick={() => (only ? open(change, only.token.uuid) : setChoice(change.id))}
              >
                <p>
                  {change.id === 'transfer' && !hasRecipient
                    ? 'Save the recipient first, then choose the shares to transfer.'
                    : change.detail}
                </p>
                {only && <p>{classOption(only).label}</p>}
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
    </Section>
  );
}
