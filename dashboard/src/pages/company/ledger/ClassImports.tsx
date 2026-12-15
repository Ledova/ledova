import { useCallback } from 'react';
import { generatePath } from 'react-router-dom';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import {
  DESTINATIONS,
  hasCurrentRegisterReadAuthority,
  REGISTER_IMPORT_COPY,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
  registerHoldersKey,
  useOwnAppointments,
  ownAppointmentsKey,
  registerSteps,
  entriesKey,
  importsKey,
  openingRecordsLink,
  useRegisterImports,
} from '@ledova/shared';
import { Actions, PageLink } from '@components/Page';
import { LoadError, Loading } from '@components/Ledger';

import type { Landed } from './shared/registerPlace';
import { ImportRecord } from './ImportRecord';

export function ClassImports({
  owner,
  guard,
  register,
  company,
  visible = true,
  landed,
  onHeldChange,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  register: TokenHoldersResponse;
  company: string;
  visible?: boolean;
  landed?: Landed;
  onHeldChange?: (token: string, uuid: string, held: boolean) => void;
}) {
  const token = register.token.uuid;
  const client = useQueryClient();
  const imports = useRegisterImports(owner, token, guard);
  const appointments = useOwnAppointments(owner, guard);
  const steps = appointments.isSuccess ? registerSteps(appointments.data, company) : null;
  const privateReady =
    visible &&
    imports.isSuccess &&
    imports.fetchStatus === 'idle' &&
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(appointments.data, company);
  const recordHeld = useCallback(
    (uuid: string, held: boolean) => onHeldChange?.(token, uuid, held),
    [onHeldChange, token],
  );
  const refresh = async (keys: QueryKey[]) => {
    try {
      guard();
    } catch {
      return;
    }
    await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
  };
  const changed = [importsKey(owner, token), registerHoldersKey(owner), entriesKey(owner, token)];
  const decided = () => refresh(changed);
  const refused = () => refresh([...changed, ownAppointmentsKey(owner)]);
  const link = imports.isSuccess ? openingRecordsLink(imports.data) : null;
  return (
    <div className="flex flex-col gap-3">
      {appointments.isError ? (
        <LoadError retry={() => appointments.refetch()} busy={appointments.isFetching}>
          Your appointments could not be loaded.
        </LoadError>
      ) : (
        steps &&
        !Object.values(steps).some(Boolean) && (
          <p className="text-sm text-text-muted">{REGISTER_IMPORT_COPY.READ_ONLY_NOTE}</p>
        )
      )}
      {imports.isPending ? (
        <Loading>Loading imports…</Loading>
      ) : imports.isError ? (
        <LoadError retry={() => imports.refetch()} busy={imports.isFetching}>
          Imports could not be loaded.
        </LoadError>
      ) : privateReady && imports.data.length === 0 ? (
        <p className="text-sm text-text-muted">{REGISTER_IMPORT_COPY.EMPTY}</p>
      ) : null}
      <ul className="divide-y divide-border-subtle">
        {(imports.data ?? []).map((proposal) => (
          <ImportRecord
            key={proposal.uuid}
            proposal={proposal}
            focusKey={landed?.record === proposal.uuid ? landed.key : undefined}
            visible={privateReady}
            onHeldChange={recordHeld}
            steps={steps ?? {}}
            guard={guard}
            onDecided={decided}
            onRefused={refused}
          />
        ))}
      </ul>
      {privateReady && steps?.prepare && link && (
        <Actions>
          <PageLink to={generatePath(DESTINATIONS.companyRegisterImport.path, { uuid: token })} label={link} />
        </Actions>
      )}
    </div>
  );
}
