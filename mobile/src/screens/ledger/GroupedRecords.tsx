import { Fragment, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { RECORD_GROUP_CAP, useGroupedRecords, type RecordGrouping, type RecordRow } from '@ledova/shared';
import { MoreToggle } from '../../components/Ledger';
import { useLedgerStyles } from './useLedgerStyles';

export function GroupedRecords({
  grouping,
  rows,
  requested,
  browsing,
}: {
  grouping: RecordGrouping;
  rows: RecordRow<ReactNode>[];
  requested?: { key: string; record: string };
  browsing: boolean;
}) {
  const look = useLedgerStyles();
  const { groups, expanded, hidden, toggle } = useGroupedRecords(grouping, rows, requested);
  return (
    <View style={groups.length === 0 && look.hidden}>
      {[
        ...groups.flatMap((group, at) => [
          ...(group.heading
            ? [
                <Text
                  key={group.key}
                  accessibilityRole="header"
                  style={[look.groupTitle, at > 0 && look.groupRule, !browsing && look.hidden]}
                >
                  {group.heading}
                </Text>,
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
                <View key={`${group.key}/more`} style={[look.more, !browsing && look.hidden]}>
                  <MoreToggle open={!!expanded[group.key]} onToggle={() => toggle(group.key)}>
                    {expanded[group.key] ? group.more.hide : group.more.show}
                  </MoreToggle>
                </View>,
              ]
            : []),
        ]),
        ...hidden.map((row) => <Fragment key={row.uuid}>{row.render({ collapsed: false, ruled: false })}</Fragment>),
      ]}
    </View>
  );
}
