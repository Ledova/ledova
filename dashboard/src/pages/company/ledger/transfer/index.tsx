import { useRecordCompany } from '@pages/company/ledger/shared/useRecordCompany';
import { PreparationNotice } from '@pages/company/ledger/shared/PreparationShell';
import { AccountCheck } from '@components/AccountCheck';
import { useRegisterPreparationOwner } from '@pages/company/ledger/shared/useRegisterPreparationOwner';
import { useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  REGISTER_TRANSFER_COPY as COPY,
  appointmentForRegisterStep,
  type OrderSubmissionOwner,
  peopleFrom,
  useOwnAppointments,
  useRegisterClasses,
  usePeople,
  useRegisters,
} from '@ledova/shared';
import { Section, LoadError, Loading } from '@components/Ledger';
import { Page } from '@components/Page';
import { returnsInApp } from '@utils/destinations';
import { PageTitle } from '@components/PageTitle';
import { ownerGuard } from '@pages/company/shared/ownerGuard';
import { TransferForm } from './TransferForm';
import { registerPlace } from '@pages/company/ledger/shared/registerPlace';

export default function CompanyRegisterTransferPage() {
  const { uuid = '' } = useParams();
  const { owner, boundary, preferences } = useRegisterPreparationOwner();
  return (
    <PageTitle.Provider value="Transfer shares">
      {owner && !preferences.isError ? (
        <OwnTransfer
          key={`${owner.userUuid}/${owner.ownerAccountUuid}/${uuid}`}
          uuid={uuid}
          owner={owner}
          currentOwner={boundary.get}
        />
      ) : (
        <Page>
          <AccountCheck />
        </Page>
      )}
    </PageTitle.Provider>
  );
}

function OwnTransfer({
  uuid,
  owner,
  currentOwner,
}: {
  uuid: string;
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
}) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [held, setHeld] = useState(false);
  const guard = useMemo(() => ownerGuard(owner, currentOwner), [owner, currentOwner]);
  const classes = useRegisterClasses(owner, guard);
  const appointments = useOwnAppointments(owner, guard);
  const listed = classes.data?.find((item) => item.uuid === uuid);
  const companyMatches = useRecordCompany(listed?.companyUuid, guard);
  const appointment =
    companyMatches && listed && appointments.data
      ? appointmentForRegisterStep(appointments.data, listed.companyUuid, 'prepare')
      : undefined;
  const registers = useRegisters(owner, companyMatches && listed ? [uuid] : [], guard);
  const register = registers.data?.[0];
  const members = usePeople(owner, uuid, guard, !!appointment);
  const busy = classes.isFetching || appointments.isFetching || registers.isFetching || members.isFetching;
  const fromMember = typeof state?.fromMember === 'string' ? state.fromMember : '';
  const stale = classes.isError || appointments.isError || registers.isError || members.isError;
  const retry = () => {
    void classes.refetch();
    void appointments.refetch();
    void registers.refetch();
    void members.refetch();
  };
  let content: ReactNode;
  if (!classes.data || !appointments.data)
    content = stale ? (
      <LoadError retry={retry} busy={busy}>
        The register or your appointments could not be loaded.
      </LoadError>
    ) : (
      <Loading>Loading the register…</Loading>
    );
  else if (!listed || !companyMatches) content = <PreparationNotice />;
  else if (!appointment) content = <PreparationNotice>{COPY.READ_ONLY_NOTE}</PreparationNotice>;
  else if (!register || !members.data)
    content = stale ? (
      <LoadError retry={retry} busy={busy}>
        The register or your appointments could not be loaded.
      </LoadError>
    ) : (
      <Loading>Loading the register…</Loading>
    );
  else if (!register.initialized)
    content = <p className="text-sm text-text-muted">This transfer requires an opened register.</p>;
  else
    content = (
      <Section title="Non-paid transfer">
        {stale && (
          <LoadError retry={retry} busy={busy}>
            The register or your appointments could not be loaded.
          </LoadError>
        )}
        <TransferForm
          owner={owner}
          guard={guard}
          company={listed.companyUuid}
          token={uuid}
          classLabel={`${listed.name} (${listed.symbol})`}
          people={peopleFrom(members.data)}
          appointment={appointment}
          blocked={stale || busy}
          onRefused={retry}
          initialFrom={fromMember}
          initialTo={typeof state?.toMember === 'string' ? state.toMember : ''}
          onHeldChange={setHeld}
          onCancel={() => {
            if (returnsInApp()) return void navigate(-1);
            const place = registerPlace({ company: listed.companyUuid, token: uuid, task: 'transfer' });
            void navigate(place.to, { state: place.state, replace: true });
          }}
        />
      </Section>
    );
  return (
    <Page
      lede={companyMatches && listed && appointment ? `${listed.name} (${listed.symbol})` : undefined}
      back={
        held
          ? { to: undefined }
          : companyMatches
            ? registerPlace({ company: listed?.companyUuid, token: uuid, task: 'transfer' })
            : undefined
      }
    >
      {content}
    </Page>
  );
}
