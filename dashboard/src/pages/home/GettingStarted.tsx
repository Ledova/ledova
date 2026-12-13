import { DESTINATIONS, REGISTER_IMPORT_COPY } from '@ledova/shared';
import { Section } from '@components/Ledger';
import { Actions, PageLink } from '@components/Page';
import { useCompanyContext } from '@hooks/useCompanyContext';

export function GettingStarted({ hasClasses }: { hasClasses: boolean }) {
  const context = useCompanyContext();
  const path = DESTINATIONS.companyRegister.path;
  return (
    <Section title="Getting started">
      <p className="text-sm text-text-muted">
        {hasClasses ? REGISTER_IMPORT_COPY.RESUME_NOTE : REGISTER_IMPORT_COPY.SETUP_NOTE}
      </p>
      <Actions>
        <PageLink
          primary
          to={context?.companyPath(path) ?? path}
          label={hasClasses ? REGISTER_IMPORT_COPY.RESUME : REGISTER_IMPORT_COPY.START}
        />
      </Actions>
    </Section>
  );
}
