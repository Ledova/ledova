import {
  DESTINATIONS,
  REGISTER_COPY,
  appointmentForRegisterStep,
  type OrderSubmissionOwner,
  useOwnAppointments,
} from '@ledova/shared';
import { Section, LoadError, Loading } from '@components/Ledger';
import { Actions, PageLink } from '@components/Page';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { CompanyContextNotice } from '@components/CompanyContextNotice';

export function RegisterSetup({ owner, guard }: { owner: OrderSubmissionOwner; guard: () => void }) {
  const appointments = useOwnAppointments(owner, guard);
  const context = useCompanyContext();
  if (appointments.isError)
    return (
      <LoadError retry={() => appointments.refetch()} busy={appointments.isFetching}>
        Your appointments could not be loaded.
      </LoadError>
    );
  if (appointments.isPending || appointments.isFetching) return <Loading>Loading your appointments…</Loading>;
  const companies = new Set(
    appointments.data
      .filter(
        (appointment) =>
          !appointment.revokedAt && appointmentForRegisterStep([appointment], appointment.company, 'prepare'),
      )
      .map((appointment) => appointment.company),
  );
  if (companies.size === 0) return <p className="py-3 text-sm text-text-muted">{REGISTER_COPY.NO_REGISTER}</p>;
  const company = context ? context.companyUuid : companies.size === 1 ? [...companies][0] : undefined;
  if (!company || !companies.has(company)) return <CompanyContextNotice />;
  return (
    <>
      <Section title="Share classes">
        <p className="text-sm text-text-muted">No share classes yet.</p>
      </Section>
      <Actions>
        <PageLink
          primary
          to={`${DESTINATIONS.companyRegisterSetup.path}?company=${company}`}
          label={DESTINATIONS.companyRegisterSetup.title}
        />
      </Actions>
    </>
  );
}
