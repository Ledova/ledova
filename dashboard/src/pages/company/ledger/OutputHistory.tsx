import type { ReactNode } from 'react';
import {
  companyPackFacts,
  inspectionCopyFacts,
  useCompanyPackHistory,
  useInspectionCopyHistory,
  type OrderSubmissionOwner,
  type OutputHistoryState,
} from '@ledova/shared';
import { LoadError, Loading } from '@components/Ledger';

function History<Row>({ history, render }: { history: OutputHistoryState<Row>; render: (row: Row) => ReactNode }) {
  return history.state === 'loading' ? (
    <Loading>Loading {history.noun}…</Loading>
  ) : history.state === 'error' ? (
    <LoadError retry={history.retry} busy={history.isRefreshing}>
      The {history.noun} could not be loaded.
    </LoadError>
  ) : history.state === 'list' ? (
    <ul aria-label={history.title} className="divide-y divide-border-subtle">
      {history.rows.map(render)}
    </ul>
  ) : (
    <p className="text-sm text-text-muted">{history.empty}</p>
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
  const history = useInspectionCopyHistory(owner, token, guard, enabled);
  return (
    <History
      history={history}
      render={(copy) => (
        <li key={copy.uuid} className="flex flex-col gap-1 py-3 text-sm">
          <p className="break-words font-medium text-text-primary">For {copy.recipient}</p>
          <p className="text-xs text-text-muted">{inspectionCopyFacts(copy)}</p>
          <p className="break-words text-xs text-text-muted">Instruction: {copy.instruction}</p>
        </li>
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
  const history = useCompanyPackHistory(owner, company, guard, enabled);
  return (
    <History
      history={history}
      render={(pack) => (
        <li key={pack.digest} className="flex flex-col gap-1 py-3 text-sm">
          <p className="break-words font-medium text-text-primary">For {pack.recipient}</p>
          <p className="text-xs text-text-muted">{companyPackFacts(pack)}</p>
          <p className="break-words text-xs text-text-muted">Instruction: {pack.instruction}</p>
        </li>
      )}
    />
  );
}
