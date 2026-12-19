import { LoadError } from '@components/Ledger';

export function CompanyReadNotice({
  read,
}: {
  read: { error: unknown; isRefreshing: boolean; refetch: () => unknown };
}) {
  if (read.error)
    return (
      <LoadError retry={read.refetch} busy={read.isRefreshing}>
        Company information could not be loaded.
      </LoadError>
    );
  return read.isRefreshing ? (
    <p role="status" className="text-sm text-text-muted">
      Refreshing company information…
    </p>
  ) : null;
}
