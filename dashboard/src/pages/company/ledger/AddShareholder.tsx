import { useEffect, useRef } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { DESTINATIONS, type TokenHoldersResponse } from '@ledova/shared';
import { LinkRow, Section, ShowMore } from '@components/Ledger';
import { SelectField } from '@components/SelectField';
import { registerPlace } from './shared/registerPlace';
import { classOption } from './shared/shareholders';

export function AddShareholder({
  company,
  registers,
  selected,
  onSelect,
  transferable,
  hasRecipient,
  onPerson,
}: {
  company: string;
  registers: TokenHoldersResponse[];
  selected: string;
  onSelect: (token: string) => void;
  transferable: boolean;
  hasRecipient: boolean;
  onPerson: () => void;
}) {
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const register = registers.find(({ token }) => token.uuid === selected);
  const origin = { fromShareholders: company };
  const search = `?${new URLSearchParams({ company })}`;
  const canTransfer = transferable && !!register?.holders.length;
  const issue = () => {
    const place = registerPlace({ company, token: selected, task: 'issue' });
    navigate(place.to, { state: place.state });
  };
  const transfer = () => {
    const to = generatePath(DESTINATIONS.companyRegisterTransfer.path, { uuid: selected }) + search;
    navigate(to, { state: origin });
  };
  return (
    <Section title="Add shareholder" headingRef={heading}>
      {registers.length === 1 && register ? (
        <p className="break-words text-sm text-text-muted">{classOption(register).label}</p>
      ) : registers.length > 0 ? (
        <SelectField
          label="Share class"
          options={[{ value: '', label: 'Choose a class', disabled: true }, ...registers.map(classOption)]}
          value={register?.token.uuid ?? ''}
          onChange={onSelect}
        />
      ) : null}
      <div className="divide-y divide-border-subtle text-text-muted">
        {!registers.length && (
          <LinkRow label="Add share class" to={DESTINATIONS.companyRegisterSetup.path + search} state={origin}>
            <p>Set up a class and record its first shareholders.</p>
          </LinkRow>
        )}
        {register && (
          <LinkRow
            label="Record existing holdings"
            to={generatePath(DESTINATIONS.companyRegisterImport.path, { uuid: selected }) + search}
            state={origin}
          >
            <p>
              {register.initialized
                ? 'Check whether you can add someone missed when this ledger opened.'
                : 'Enter who already holds shares in this class and how many.'}
            </p>
          </LinkRow>
        )}
        <LinkRow label="Add person without shares" onClick={onPerson}>
          <p>Save a name and address for later.</p>
        </LinkRow>
      </div>
      {register?.initialized && (
        <ShowMore key={selected} show="Other actions" hide="Hide other actions">
          <div className="divide-y divide-border-subtle text-text-muted">
            <LinkRow label="Issue new shares" onClick={issue}>
              <p>Record a new company-approved issue that increases the class total.</p>
            </LinkRow>
            {canTransfer && (
              <LinkRow label="Transfer existing shares" onClick={hasRecipient ? transfer : onPerson}>
                <p>
                  {hasRecipient
                    ? 'Move shares between people without changing the total.'
                    : 'Save the recipient first, then choose the shares to transfer.'}
                </p>
              </LinkRow>
            )}
          </div>
        </ShowMore>
      )}
    </Section>
  );
}
