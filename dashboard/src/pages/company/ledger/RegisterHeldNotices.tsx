import { DESTINATIONS } from '@ledova/shared';
import { Actions, PageLink } from '@components/Page';
import type { HeldShareholderView, RegisterView } from './registerView';

export function RegisterHeldNotices({
  scope,
  personHeld,
  memberHeld,
  view,
  heldShareholderView,
}: {
  scope: { company: { uuid: string } } | null;
  personHeld: boolean;
  memberHeld: boolean;
  view: RegisterView;
  heldShareholderView: HeldShareholderView;
}) {
  return (
    <>
      {scope && personHeld && view !== 'shareholders' && (
        <div className="space-y-3">
          <p role="status" className="text-sm text-text-muted">
            A person save is unfinished. Return to its original form to finish it.
          </p>
          <Actions>
            <PageLink
              to={`${DESTINATIONS.companyRegister.path}?company=${scope.company.uuid}#shareholders`}
              state={{ registerCompany: scope.company.uuid }}
              label="Return to person form"
            />
          </Actions>
        </div>
      )}
      {scope && memberHeld && view !== heldShareholderView && (
        <div className="space-y-3">
          <p role="status" className="text-sm text-text-muted">
            A member action is unfinished. Return to its original form to finish it.
          </p>
          <Actions>
            <PageLink
              to={`${DESTINATIONS.companyRegister.path}?company=${scope.company.uuid}#${heldShareholderView}`}
              state={{ registerCompany: scope.company.uuid }}
              label="Return to member action"
            />
          </Actions>
        </div>
      )}
    </>
  );
}
