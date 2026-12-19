import { FilterPopover } from '@components/FilterPopover';
import { PageActions } from '@components/Page';
import { SelectField } from '@components/SelectField';
import type { TokenHoldersResponse } from '@ledova/shared';
import type { LedgerTask } from '@utils/destinations';
import type { RegisterView } from './registerView';
import { classOption } from './shared/shareholders';

export function RegisterClassPicker({
  scope,
  missingClass,
  documents,
  selectedToken,
  classLocked,
  chooseClass,
  view,
  selectedTask,
}: {
  scope: { company: { uuid: string }; registers: TokenHoldersResponse[] };
  missingClass: boolean;
  documents: string | undefined;
  selectedToken: string | undefined;
  classLocked: boolean;
  chooseClass: (token: string) => void;
  view: RegisterView;
  selectedTask: LedgerTask | undefined;
}) {
  return documents === 'inspection-copies' ? (
    <SelectField
      label="Share class"
      options={[{ value: '', label: 'Choose a share class', disabled: true }, ...scope.registers.map(classOption)]}
      value={selectedToken ?? ''}
      disabled={classLocked}
      onChange={chooseClass}
    />
  ) : (view === 'register' && selectedTask) || view === 'awards' ? (
    <PageActions>
      <FilterPopover
        resetKey={`${scope.company.uuid}/${view === 'awards' ? 'awards' : selectedTask}`}
        active={view === 'awards' && !!selectedToken}
      >
        {(close) => (
          <SelectField
            label="Share class"
            options={[
              ...(missingClass
                ? [{ value: '', label: 'Choose a share class', disabled: true }]
                : view === 'awards'
                  ? [{ value: '', label: 'All share classes' }]
                  : []),
              ...scope.registers.map(classOption),
            ]}
            value={selectedToken ?? ''}
            disabled={classLocked}
            onChange={(token) => {
              close();
              chooseClass(token);
            }}
          />
        )}
      </FilterPopover>
    </PageActions>
  ) : null;
}
