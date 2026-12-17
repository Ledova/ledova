import { useState } from 'react';
import {
  RECORD_GROUP_CAP,
  recordGroups,
  type RecordGroupKey,
  type RecordGrouping,
  type RecordRow,
} from '../utils/record-groups';

export function useGroupedRecords<Node>(
  grouping: RecordGrouping,
  rows: readonly RecordRow<Node>[],
  requested?: { key: string; record: string },
) {
  const [expanded, setExpanded] = useState<Partial<Record<RecordGroupKey, boolean>>>({});
  const [revealed, setRevealed] = useState('');
  const groups = recordGroups(
    grouping,
    rows.filter((row) => row.shown),
  );
  const asked = requested && revealed !== requested.key ? requested : undefined;
  if (asked && groups.some((group) => group.entries.some((row) => row.uuid === asked.record))) setRevealed(asked.key);
  const opening = groups.find(
    (group) =>
      group.more &&
      !expanded[group.key] &&
      group.entries.some((row, index) => index >= RECORD_GROUP_CAP && (row.held || row.uuid === asked?.record)),
  );
  if (opening) setExpanded((current) => ({ ...current, [opening.key]: true }));
  return {
    groups,
    expanded,
    hidden: rows.filter((row) => !row.shown),
    toggle: (key: RecordGroupKey) => setExpanded((current) => ({ ...current, [key]: !current[key] })),
  };
}
