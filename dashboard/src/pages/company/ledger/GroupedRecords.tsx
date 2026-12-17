import { Fragment, useId, type ReactNode } from 'react';
import { RECORD_GROUP_CAP, useGroupedRecords, type RecordGrouping, type RecordRow } from '@ledova/shared';
import { MoreToggle } from '@components/Ledger';

export function GroupedRecords({
  grouping,
  rows,
  requested,
}: {
  grouping: RecordGrouping;
  rows: RecordRow<ReactNode>[];
  requested?: { key: string; record: string };
}) {
  const { groups, expanded, hidden, toggle } = useGroupedRecords(grouping, rows, requested);
  const list = useId();
  return (
    <ul id={list} hidden={groups.length === 0}>
      {[
        ...groups.flatMap((group, at) => [
          ...(group.heading
            ? [
                <li key={group.key} className={at > 0 ? 'border-t border-border pt-4' : undefined}>
                  <h3 className="text-xs font-semibold text-text-muted">{group.heading}</h3>
                </li>,
              ]
            : []),
          ...group.entries.map((row, index) => (
            <Fragment key={row.uuid}>
              {row.render({
                collapsed: !!group.more && !expanded[group.key] && index >= RECORD_GROUP_CAP,
                ruled: index > 0,
              })}
            </Fragment>
          )),
          ...(group.more
            ? [
                <li key={`${group.key}/more`} className="pb-4">
                  <MoreToggle open={!!expanded[group.key]} controls={list} onToggle={() => toggle(group.key)}>
                    {expanded[group.key] ? group.more.hide : group.more.show}
                  </MoreToggle>
                </li>,
              ]
            : []),
        ]),
        ...hidden.map((row) => <Fragment key={row.uuid}>{row.render({ collapsed: false, ruled: false })}</Fragment>),
      ]}
    </ul>
  );
}
