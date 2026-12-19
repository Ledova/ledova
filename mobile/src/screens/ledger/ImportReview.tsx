import { type ReactNode } from 'react';
import { Text, View } from 'react-native';
import {
  REGISTER_IMPORT_COPY as COPY,
  REGISTER_IMPORT_DECISIONS,
  formatDate,
  formatShareCount,
  formatShortDate,
  hasSupportingRecords,
  importSourceRecord,
  refusalSentences,
  registerImportTotals,
  shareCount,
  type RegisterImport,
  type RegisterImportDecisionPreview,
  type RegisterSteps,
} from '@ledova/shared';
import { Fact, Rows, ShowMore, Status } from '../../components/Ledger';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { MemberRecords, MemberRow } from './ImportRecord';
import { useLedgerStyles } from './useLedgerStyles';

export function ImportReview({
  proposal,
  shareClass,
  classReview,
  steps,
  kind,
  canPrepare,
  editing,
  preview,
}: {
  proposal: RegisterImport;
  shareClass: { name: string; symbol: string; type?: string };
  classReview: ReactNode;
  steps: RegisterSteps;
  kind: 'apply' | 'approve';
  canPrepare: boolean;
  editing: boolean;
  preview?: RegisterImportDecisionPreview;
}) {
  const look = useLedgerStyles();
  const styles = useCompanyStyles();
  const total = formatShareCount(registerImportTotals(proposal.members).total);
  const source = importSourceRecord(proposal);
  return (
    <View accessibilityLabel={proposal.status === 'applied' ? 'Recorded ledger' : 'Review ledger'} style={look.fields}>
      {proposal.status === 'applied' && <Status tone="done">Recorded</Status>}
      <Rows>
        <Fact label="Class name" inline>
          {shareClass.name}
        </Fact>
        <Fact label="Class code" inline>
          {shareClass.symbol}
        </Fact>
        <Fact label="Class type" inline>
          {shareClass.type || 'Not recorded'}
        </Fact>
        <Fact label="Record date" inline>
          {formatShortDate(proposal.asAt)}
        </Fact>
        <Fact label="Shares held" inline>
          {total}
        </Fact>
        <Fact label="Shareholders" inline>
          {String(proposal.members.length)}
        </Fact>
      </Rows>
      {!!proposal.correctionOf && <Text style={look.muted}>Correction: {proposal.reason}</Text>}
      {classReview}
      {hasSupportingRecords(proposal) && (
        <ShowMore show="Show supporting records" hide="Hide supporting records">
          <Rows>
            {!!source && (
              <Fact label="Source record" inline>
                {source}
              </Fact>
            )}
            {proposal.asicIssuedTotal !== null && (
              <Fact label="ASIC issued shares cross-check" inline>
                {formatShareCount(proposal.asicIssuedTotal)}
              </Fact>
            )}
            {proposal.asicMemberCount !== null && (
              <Fact label="Shareholders listed by ASIC" inline>
                {String(proposal.asicMemberCount)}
              </Fact>
            )}
            {!!proposal.registerEvidence && (
              <Fact label="Source copy" inline>
                Retained company-provided register copy
              </Fact>
            )}
            {!!proposal.asicEvidence && (
              <Fact label="ASIC copy" inline>
                Retained company-provided extract
              </Fact>
            )}
          </Rows>
        </ShowMore>
      )}
      <MemberRecords members={proposal.members} />
      {proposal.formerMembers.length > 0 && (
        <Rows>
          {proposal.formerMembers.map((member, index) => (
            <View key={index} style={look.row}>
              <MemberRow
                name={member.name}
                shares={shareCount(member.shares)}
                address={member.residentialAddress}
                facts={`Former shareholder · Ceased ${formatShortDate(member.ceasedOn)}`}
              />
            </View>
          ))}
        </Rows>
      )}
      {proposal.status === 'submitted' && canPrepare && !!steps.reject && (
        <Text style={look.small}>{COPY.EDIT_NOTE}</Text>
      )}
      {editing && (
        <Text accessibilityLiveRegion="polite" style={look.muted}>
          {COPY.REOPENING}
        </Text>
      )}
      {proposal.status === 'submitted' && !steps[kind] && (
        <Text style={look.muted}>
          {kind === 'apply'
            ? 'These records are reviewed. A company appointee with confirmation access must confirm the mirror before ownership is recorded.'
            : 'These records are saved. A company appointee with review access must review them before confirmation.'}
        </Text>
      )}
      {proposal.status === 'submitted' && !!proposal.correctionOf && !!preview && (
        <View accessibilityLabel="Correction compared with the current mirror" style={look.fields}>
          <Text style={look.muted}>Correction compared with the current mirror</Text>
          <Rows>
            {preview.comparison.map((row) => (
              <View key={row.member} style={look.summary}>
                <Text style={look.title}>{row.name ?? 'Earlier shareholder'}</Text>
                <Fact label="Before">
                  {`${row.stored === null ? 'Not held' : formatShareCount(row.stored)} · ${formatDate(row.enteredOn, 'Not recorded')}`}
                </Fact>
                <Fact label="After">
                  {`${row.imported === null ? 'Not held' : formatShareCount(row.imported)} · ${formatDate(row.importedEnteredOn, 'Not recorded')}`}
                </Fact>
              </View>
            ))}
          </Rows>
        </View>
      )}
      {proposal.status === 'submitted' && !!preview?.unmetRequirements.length && (
        <View accessibilityRole="alert" style={look.terms}>
          {refusalSentences(preview.unmetRequirements, REGISTER_IMPORT_DECISIONS.unmet).map((sentence) => (
            <Text key={sentence} style={styles.error}>
              {sentence}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
