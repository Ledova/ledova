import { STAGE_TONES } from '../constants/business/register';

export type RecordGroupKey = 'decide' | 'done' | 'rejected' | 'all';

type RecordEntry = { uuid: string; stage: string; companyEventOn: string | null; createdAt: string };

export type RecordRow<Node> = RecordEntry & {
  shown: boolean;
  held: boolean;
  render: (layout: { collapsed: boolean; ruled: boolean }) => Node;
};

type RecordRowEntry = { uuid: string; stage: string; createdAt: string } & (
  { companyEventOn: string | null } | { asAt: string }
);

export function recordRow<Node>(
  entry: RecordRowEntry,
  shown: boolean,
  held: boolean,
  render: RecordRow<Node>['render'],
): RecordRow<Node> {
  return {
    uuid: entry.uuid,
    stage: entry.stage,
    companyEventOn: 'companyEventOn' in entry ? entry.companyEventOn : entry.asAt,
    createdAt: entry.createdAt,
    shown,
    held,
    render,
  };
}

export type RecordGrouping = readonly {
  key: RecordGroupKey;
  title?: string;
  stages?: readonly string[];
  more?: { show: (count: number) => string; hide: string };
}[];

type RecordGroup<Entry extends RecordEntry> = {
  key: RecordGroupKey;
  heading?: string;
  entries: Entry[];
  more?: { show: string; hide: string };
};

export const RECORD_GROUP_CAP = 5;
export const ENTRY_CHANGES_CAP = 2;

export function moreLabel(open: boolean, count: number, noun: string) {
  return open ? `Show fewer ${noun}` : `Show all ${count} ${noun}`;
}

function decisionGroups(done: string, records: string): RecordGrouping {
  return [
    { key: 'decide', title: 'Needs a decision', stages: ['submitted', 'approved'] },
    {
      key: 'done',
      title: done,
      stages: ['applied'],
      more: { show: (count) => moreLabel(false, count, records), hide: moreLabel(true, 0, records) },
    },
    {
      key: 'rejected',
      title: 'Rejected',
      stages: ['rejected'],
      more: {
        show: (count) => moreLabel(false, count, `rejected ${records}`),
        hide: moreLabel(true, 0, `rejected ${records}`),
      },
    },
  ];
}

export const ISSUE_GROUPS = decisionGroups('Issued', 'issues');

export const TRANSFER_GROUPS = decisionGroups('Transferred', 'transfers');

export const PARTICULARS_GROUPS: RecordGrouping = [
  { key: 'all', more: { show: (count) => moreLabel(false, count, 'changes'), hide: moreLabel(true, 0, 'changes') } },
];

function recordGroup(grouping: RecordGrouping, stage: string): RecordGroupKey {
  return grouping.find(({ stages }) => !stages || stages.includes(stage))?.key ?? 'decide';
}

export function stageStatus<Stage extends string>(stage: Stage, stages: Partial<Record<Stage, string>>) {
  return {
    tone: STAGE_TONES[stage] ?? 'waiting',
    label: stages[stage] ?? stage,
  };
}

export function decisionStatus<Stage extends string>(
  stage: Stage,
  grouping: RecordGrouping,
  stages: Partial<Record<Stage, string>>,
  approvedLabel?: string,
) {
  if (recordGroup(grouping, stage) !== 'decide') return undefined;
  const status = stageStatus(stage, stages);
  return stage === 'approved' && approvedLabel ? { ...status, label: approvedLabel } : status;
}

function newestFirst(left: RecordEntry, right: RecordEntry) {
  if (left.companyEventOn !== right.companyEventOn) {
    if (!left.companyEventOn) return 1;
    if (!right.companyEventOn) return -1;
    return left.companyEventOn < right.companyEventOn ? 1 : -1;
  }
  return Date.parse(right.createdAt) - Date.parse(left.createdAt);
}

export function recordGroups<Entry extends RecordEntry>(
  grouping: RecordGrouping,
  entries: readonly Entry[],
): RecordGroup<Entry>[] {
  const sorted = [...entries].sort(newestFirst);
  return grouping.flatMap(({ key, title, more }) => {
    const rows = sorted.filter((entry) => recordGroup(grouping, entry.stage) === key);
    if (rows.length === 0) return [];
    const capped = !!more && rows.length > RECORD_GROUP_CAP;
    return [
      {
        key,
        ...(title ? { heading: `${title} · ${rows.length}` } : {}),
        entries: rows,
        ...(capped ? { more: { show: more.show(rows.length), hide: more.hide } } : {}),
      },
    ];
  });
}
