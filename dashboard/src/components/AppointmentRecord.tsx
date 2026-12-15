import { useId, useState } from 'react';
import {
  formatDate,
  type CompanyTeamAppointment,
  type OwnCompanyAppointment,
  appointmentDates,
  appointmentStatus,
  scopeFacts,
  scopeLabels,
} from '@ledova/shared';
import { MoreToggle } from '@components/Ledger';
import { Actions, PageAction } from '@components/Page';

export function AppointmentRecord({
  appointment,
  companyName,
  disabled,
  onRevoke,
  teamRecord = false,
}: {
  appointment: OwnCompanyAppointment | CompanyTeamAppointment;
  companyName: string;
  disabled: boolean;
  onRevoke: () => void;
  teamRecord?: boolean;
}) {
  const declarationId = useId();
  const reasonId = useId();
  const [declarationShown, setDeclarationShown] = useState(false);
  const person = teamRecord && 'email' in appointment ? appointment : null;
  const title = person ? person.name || person.email : companyName;
  const declaration =
    !teamRecord && appointment.source !== 'legacy_owner' && 'declarationText' in appointment
      ? appointment.declarationText
      : '';
  const revocable = appointment.status !== 'revoked';
  const blockedReason = revocable ? appointment.revocationBlockedReason : null;
  return (
    <li className="flex min-w-0 flex-col gap-1 py-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words font-medium text-text-primary">{title}</p>
        <p className="shrink-0 text-text-muted">{appointmentStatus(appointment)}</p>
      </div>
      <p className="break-words text-xs text-text-muted">
        {[person?.name && person.email, scopeFacts(appointment.capabilities, appointment.delegatableCapabilities)]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="break-words text-xs text-text-muted">{appointmentDates(appointment)}</p>
      {declaration && (
        <>
          <MoreToggle
            open={declarationShown}
            controls={declarationId}
            onToggle={() => setDeclarationShown((value) => !value)}
          >
            {declarationShown ? 'Hide the declaration' : 'Show the declaration'}
            <span className="sr-only"> for {title}</span>
          </MoreToggle>
          <p id={declarationId} hidden={!declarationShown} className="text-text-muted">
            {declaration}
          </p>
        </>
      )}
      {blockedReason && (
        <p id={reasonId} className="text-text-muted">
          {blockedReason}
        </p>
      )}
      {revocable && (
        <Actions>
          {' '}
          <PageAction
            label="Revoke"
            context={`appointment for ${title} · ${scopeLabels(appointment.capabilities)} · appointed ${formatDate(appointment.createdAt)}`}
            describedBy={blockedReason ? reasonId : undefined}
            disabled={disabled || !!blockedReason}
            onClick={onRevoke}
          />
        </Actions>
      )}
    </li>
  );
}
