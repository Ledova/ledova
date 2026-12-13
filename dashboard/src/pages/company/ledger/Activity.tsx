import { useState } from 'react';
import {
  DESTINATIONS,
  pageOf,
  useRegisterActivity,
  type CompanyShareTokenListItem,
  type OrderSubmissionOwner,
  type RegisterActivity,
} from '@ledova/shared';
import { FilterPopover } from '@components/FilterPopover';
import { LinkRow, LoadError, Loading, Section } from '@components/Ledger';
import { Pager } from '@components/List';
import { Actions, PageAction, PageActions, PageLink } from '@components/Page';
import { SelectField } from '@components/SelectField';
import { useListParams } from '@hooks/useListParams';
import { registerPlace } from './shared/registerPlace';

export function Activity({
  owner,
  guard,
  company,
  classes,
  available,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  company: string;
  classes: CompanyShareTokenListItem[];
  available: boolean;
}) {
  const [choosing, setChoosing] = useState<RegisterActivity['task']>();
  const list = useListParams(['class', 'attention']);
  const attention = list.filters.attention === 'mine';
  const activity = useRegisterActivity(owner, company, classes, guard, available, attention);
  const token = classes.find((row) => row.uuid === list.filters.class)?.uuid;
  const records = activity.rows.filter((row) => !token || row.token === token);
  const { start, end } = pageOf(records.length, list.page);
  const tasks = DESTINATIONS.companyRegister.tasks;
  const selected = token ?? (classes.length === 1 ? classes[0]?.uuid : undefined);
  if (activity.readable && choosing)
    return (
      <Section title={tasks[choosing]}>
        <p className="text-sm text-text-muted">Choose a share class.</p>
        <div className="divide-y divide-border-subtle">
          {classes.map((item) => (
            <LinkRow
              key={item.uuid}
              label={item.name}
              context={item.symbol}
              {...registerPlace({ company, token: item.uuid, task: choosing })}
            >
              <p className="mt-1 text-xs text-text-muted">{item.symbol}</p>
            </LinkRow>
          ))}
        </div>
        <Actions>
          <PageAction label="Cancel" onClick={() => setChoosing(undefined)} />
        </Actions>
      </Section>
    );
  return (
    <>
      {activity.readable && (
        <>
          <PageActions>
            <FilterPopover resetKey={company} active={!!token || attention}>
              {(close) => (
                <>
                  <SelectField
                    label="Share class"
                    value={token ?? ''}
                    options={[
                      { value: '', label: 'All classes' },
                      ...classes.map((item) => ({
                        value: item.uuid,
                        label: `${item.name} · ${item.symbol}`,
                      })),
                    ]}
                    onChange={(value) => {
                      close();
                      list.setFilter('class', value);
                    }}
                  />
                  {(activity.canDecide || attention) && (
                    <SelectField
                      label="Show"
                      value={attention ? 'mine' : ''}
                      options={[
                        { value: '', label: 'All activity' },
                        { value: 'mine', label: 'Needs attention' },
                      ]}
                      onChange={(value) => {
                        close();
                        list.setFilter('attention', value);
                      }}
                    />
                  )}
                </>
              )}
            </FilterPopover>
          </PageActions>
          {classes.length > 0 && (
            <Actions>
              {(['issue', 'transfer', 'corrections'] as const).map((task) =>
                selected ? (
                  <PageLink key={task} label={tasks[task]} {...registerPlace({ company, token: selected, task })} />
                ) : (
                  <PageAction key={task} label={tasks[task]} onClick={() => setChoosing(task)} />
                ),
              )}
            </Actions>
          )}
        </>
      )}
      <Section title={attention ? 'Needs attention' : 'Register activity'}>
        {activity.hasError ? (
          <LoadError retry={activity.retry} busy={activity.isRefreshing}>
            Activity could not be loaded.
          </LoadError>
        ) : activity.denied ? (
          <p className="text-sm text-text-muted">A current company register appointment is required.</p>
        ) : activity.isLoading ? (
          <Loading>Loading activity…</Loading>
        ) : records.length === 0 ? (
          <p className="text-sm text-text-muted">
            {attention ? 'No decisions waiting for you.' : 'No activity to show.'}
          </p>
        ) : (
          <>
            <div className="divide-y divide-border-subtle">
              {records.slice(start, end).map((row) => (
                <LinkRow
                  key={row.record}
                  label={row.label}
                  figure={row.figure}
                  context={row.detail}
                  onNavigate={() => activity.refreshRecord(row)}
                  {...registerPlace({ company, token: row.token, task: row.task, record: row.record })}
                >
                  <p className="mt-1 text-xs text-text-muted">{row.detail}</p>
                </LinkRow>
              ))}
            </div>
            <Pager
              label="Activity pages"
              page={list.page}
              count={records.length}
              noun={['record', 'records']}
              onPage={list.setPage}
            />
          </>
        )}
      </Section>
    </>
  );
}
