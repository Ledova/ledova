import type { ReactElement } from 'react';
import { Text, View } from 'react-native';
import {
  companyPackFacts,
  inspectionCopyFacts,
  useCompanyPackHistory,
  useInspectionCopyHistory,
  type CompanyPackHistoryProps,
  type InspectionCopyHistoryProps,
  type OutputHistoryState,
} from '@ledova/shared';
import { LoadError, Loading, Rows } from '../../components/Ledger';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useDocumentStyles } from './useDocumentStyles';

function History<Row>({ history, render }: { history: OutputHistoryState<Row>; render: (row: Row) => ReactElement }) {
  const look = useDocumentStyles();
  return history.state === 'loading' ? (
    <Loading>{`Loading ${history.noun}…`}</Loading>
  ) : history.state === 'error' ? (
    <LoadError retry={history.retry} busy={history.isRefreshing}>
      {`The ${history.noun} could not be loaded.`}
    </LoadError>
  ) : history.state === 'list' ? (
    <View accessibilityLabel={history.title}>
      <Rows>{history.rows.map(render)}</Rows>
    </View>
  ) : (
    <Text style={look.muted}>{history.empty}</Text>
  );
}

function HistoryRow({
  look,
  recipient,
  facts,
  instruction,
}: {
  look: ReturnType<typeof useDocumentStyles>;
  recipient: string;
  facts: string;
  instruction: string;
}) {
  return (
    <View style={look.row}>
      <Text style={look.title}>For {recipient}</Text>
      <Text style={look.small}>{facts}</Text>
      <Text style={look.small}>Instruction: {instruction}</Text>
    </View>
  );
}

export function InspectionCopyHistory({ owner, token, guard, enabled }: InspectionCopyHistoryProps) {
  const look = useDocumentStyles();
  const history = useInspectionCopyHistory(owner, token, guard, enabled, orderSubmissionSession);
  return (
    <History
      history={history}
      render={(copy) => (
        <HistoryRow
          key={copy.uuid}
          look={look}
          recipient={copy.recipient}
          facts={inspectionCopyFacts(copy)}
          instruction={copy.instruction}
        />
      )}
    />
  );
}

export function CompanyPackHistory({ owner, company, guard, enabled }: CompanyPackHistoryProps) {
  const look = useDocumentStyles();
  const history = useCompanyPackHistory(owner, company, guard, enabled, orderSubmissionSession);
  return (
    <History
      history={history}
      render={(pack) => (
        <HistoryRow
          key={pack.digest}
          look={look}
          recipient={pack.recipient}
          facts={companyPackFacts(pack)}
          instruction={pack.instruction}
        />
      )}
    />
  );
}
