import type { ReactElement } from 'react';
import { Text, View } from 'react-native';
import {
  companyPackFacts,
  inspectionCopyFacts,
  useCompanyPackHistory,
  useInspectionCopyHistory,
  type OrderSubmissionOwner,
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

export function InspectionCopyHistory({
  owner,
  token,
  guard,
  enabled,
}: {
  owner: OrderSubmissionOwner;
  token: string;
  guard: () => void;
  enabled: boolean;
}) {
  const look = useDocumentStyles();
  const history = useInspectionCopyHistory(owner, token, guard, enabled, orderSubmissionSession);
  return (
    <History
      history={history}
      render={(copy) => (
        <View key={copy.uuid} style={look.row}>
          <Text style={look.title}>For {copy.recipient}</Text>
          <Text style={look.small}>{inspectionCopyFacts(copy)}</Text>
          <Text style={look.small}>Instruction: {copy.instruction}</Text>
        </View>
      )}
    />
  );
}

export function CompanyPackHistory({
  owner,
  company,
  guard,
  enabled,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  guard: () => void;
  enabled: boolean;
}) {
  const look = useDocumentStyles();
  const history = useCompanyPackHistory(owner, company, guard, enabled, orderSubmissionSession);
  return (
    <History
      history={history}
      render={(pack) => (
        <View key={pack.digest} style={look.row}>
          <Text style={look.title}>For {pack.recipient}</Text>
          <Text style={look.small}>{companyPackFacts(pack)}</Text>
          <Text style={look.small}>Instruction: {pack.instruction}</Text>
        </View>
      )}
    />
  );
}
