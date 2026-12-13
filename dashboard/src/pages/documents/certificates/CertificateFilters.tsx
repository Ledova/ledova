import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FilterPopover } from '@components/FilterPopover';
import { Field, TextInput } from '@components/Field';
import { FormActions, PageAction } from '@components/Page';
import { SelectField } from '@components/SelectField';
import { CERTIFICATE_STATUSES, type CertificateFilterValues } from '@ledova/shared';

const UNFILTERED: CertificateFilterValues = { search: '', status: 'all' };

export function CertificateFilters({
  applied: current,
  disabled,
  available,
}: {
  applied: CertificateFilterValues;
  disabled: boolean;
  available: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const requested = new URLSearchParams(location.search).get('class');
  const version = JSON.stringify([requested, current.search, current.status]);
  const [seen, setSeen] = useState(version);
  const [draft, setDraft] = useState(current);
  const toggle = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  if (seen !== version) {
    setSeen(version);
    setDraft(current);
  }
  useEffect(() => {
    if (returning.current) {
      returning.current = false;
      toggle.current?.focus();
    }
  }, [version]);
  const update = (values: typeof draft, close: () => void) => {
    if (disabled || !CERTIFICATE_STATUSES.some(([value]) => value === values.status)) return;
    const query = new URLSearchParams(location.search);
    const search = values.search.trim();
    if (search) query.set('q', search);
    else query.delete('q');
    if (values.status !== 'all') query.set('certificate_status', values.status);
    else query.delete('certificate_status');
    query.delete('page');
    setDraft({ ...values, search });
    returning.current = version !== JSON.stringify([requested, search, values.status]);
    close();
    navigate({ search: query.toString(), hash: location.hash }, { state: location.state });
  };
  return (
    <FilterPopover
      ref={toggle}
      resetKey={`${version}/${available}`}
      active={!!current.search || current.status !== 'all'}
    >
      {(close) => (
        <>
          <Field label="Shareholder">
            <TextInput
              type="search"
              maxLength={100}
              value={draft.search}
              disabled={disabled}
              onChange={(event) => setDraft({ ...draft, search: event.target.value })}
            />
          </Field>
          <SelectField
            label="Certificate status"
            options={CERTIFICATE_STATUSES.map(([value, label]) => ({ value, label }))}
            value={draft.status}
            disabled={disabled}
            onChange={(status) => {
              const choice = CERTIFICATE_STATUSES.find(([value]) => value === status);
              if (choice) setDraft({ ...draft, status: choice[0] });
            }}
          />
          <FormActions>
            <PageAction
              label="Clear"
              context="certificate filters"
              disabled={disabled}
              onClick={() => update(UNFILTERED, close)}
            />
            <PageAction
              label="Apply"
              context="certificate filters"
              primary
              disabled={disabled || !CERTIFICATE_STATUSES.some(([value]) => value === draft.status)}
              onClick={() => update(draft, close)}
            />
          </FormActions>
        </>
      )}
    </FilterPopover>
  );
}
