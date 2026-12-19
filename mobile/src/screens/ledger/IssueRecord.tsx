import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, Text, View, type ViewInstance } from 'react-native';
import { CaretDownIcon, CaretUpIcon } from 'phosphor-react-native';
import type { UseMutationResult } from '@tanstack/react-query';
import {
  REGISTER_COPY,
  STAGE_TONES,
  decisionTrailRows,
  apiErrorSentence,
  formatDateTime,
  type RecordSummaryProps,
  type RegisterAllotment,
  type RegisterDecisionKind,
  type RegisterGrant,
  type RegisterProposal,
  type RegisterTransfer,
} from '@ledova/shared';
import { Action, Actions, Fact, Rows, Status, ErrorText } from '../../components/Ledger';
import { useAppTheme } from '../../contexts';
import { useLedgerStyles } from './useLedgerStyles';

export function RecordSummary({ name, figure, facts, amount, status, children }: RecordSummaryProps) {
  const theme = useAppTheme();
  const look = useLedgerStyles();
  const [open, setOpen] = useState(false);
  const Caret = open ? CaretUpIcon : CaretDownIcon;
  return (
    <>
      <View style={look.list}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}${figure ? `, ${figure}` : ''}. ${open ? 'Hide' : 'Show'} details and documents`}
          accessibilityHint={amount ? `${facts}, ${amount}` : facts}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((shown) => !shown)}
          style={look.disclosure}
        >
          <View style={[look.fill, look.terms]}>
            <View style={look.split}>
              <Text style={[look.title, look.fill]}>{name}</Text>
              {!!figure && <Text style={[look.title, look.tabular]}>{figure}</Text>}
            </View>
            <View style={look.split}>
              <Text style={[look.small, look.fill]}>{facts}</Text>
              {!!amount && <Text style={[look.small, look.tabular]}>{amount}</Text>}
            </View>
          </View>
          <Caret size={theme.icon.sizes.sm} color={theme.colors.text.muted} />
        </Pressable>
        {!!status && (
          <View accessible accessibilityLabel={`Status: ${status.label}`}>
            <Status tone={status.tone}>{status.label}</Status>
          </View>
        )}
      </View>
      <View style={[look.summary, !open && look.hidden]}>{children}</View>
    </>
  );
}

export function RecordShell({
  hidden,
  ruled,
  focusKey,
  onFocus,
  children,
}: {
  hidden: boolean;
  ruled: boolean;
  focusKey?: string;
  onFocus?: (record: ViewInstance) => void;
  children: ReactNode;
}) {
  const look = useLedgerStyles();
  const item = useRef<ViewInstance>(null);
  const focused = useRef('');
  useEffect(() => {
    if (!focusKey || hidden || focused.current === focusKey || !item.current) return;
    focused.current = focusKey;
    onFocus?.(item.current);
  }, [focusKey, hidden, onFocus]);
  return (
    <View ref={item} style={[look.record, ruled && look.ruled, hidden && look.hidden]}>
      {children}
    </View>
  );
}

export function decisionTrail(
  proposal: RegisterProposal,
  labels: Record<RegisterDecisionKind, string>,
): ReactElement[] {
  return decisionTrailRows(proposal, labels).map((row) => (
    <Fact key={row.key} label={row.label}>
      {row.text}
    </Fact>
  ));
}

export function ProposalMeta(
  proposal: RegisterAllotment | RegisterGrant | RegisterTransfer,
  copy: { STAGES: Record<string, string>; AUTHORITY_REFERENCE: string; REASON: string },
  labels: Record<RegisterDecisionKind, string>,
) {
  return (
    <Rows>
      <Fact label="Stage">
        <Status tone={STAGE_TONES[proposal.stage] ?? 'waiting'}>{copy.STAGES[proposal.stage] ?? proposal.stage}</Status>
      </Fact>
      <Fact label="Prepared by">{proposal.preparedByName || 'Name not recorded'}</Fact>
      <Fact label="Prepared on">{formatDateTime(proposal.createdAt)}</Fact>
      <Fact label={copy.AUTHORITY_REFERENCE}>{proposal.authorityReference}</Fact>
      <Fact label={copy.REASON}>{proposal.reason}</Fact>
      {decisionTrail(proposal, labels)}
    </Rows>
  );
}

export function DocumentActions<Kind extends string>({
  kinds,
  labels,
  context,
  download,
}: {
  kinds: readonly Kind[];
  labels?: Partial<Record<Kind, string>>;
  context: string;
  download: UseMutationResult<void, Error, Kind>;
}) {
  return (
    <>
      {!!kinds.length && (
        <Actions>
          {kinds.map((kind) => {
            const text = labels?.[kind] ?? `Download ${kind}`;
            const label = download.isPending && download.variables === kind ? 'Downloading…' : text;
            return (
              <Action
                key={kind}
                label={label}
                accessibilityLabel={`${label} (${context})`}
                disabled={download.isPending}
                onPress={() => download.mutate(kind)}
              />
            );
          })}
        </Actions>
      )}
      {download.isError && (
        <ErrorText>
          {apiErrorSentence(download.error, REGISTER_COPY.DOWNLOAD_FAILED, REGISTER_COPY.DOWNLOAD_FAILED)}
        </ErrorText>
      )}
    </>
  );
}
