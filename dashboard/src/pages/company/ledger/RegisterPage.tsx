import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { DESTINATIONS, REGISTER_INTRO } from '@ledova/shared';
import { Page } from '@components/Page';
import { PageTitle } from '@components/PageTitle';
import { WorkspaceLinks } from '@components/WorkspaceLinks';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { documentView, ledgerTask, pageTitle, type LedgerTask } from '@utils/destinations';

export function RegisterPage({
  sections,
  task,
  hideLinks,
  held,
  children,
}: {
  sections?: ReactNode;
  hideLinks?: boolean;
  held?: boolean;
  task?: LedgerTask;
  children: ReactNode;
}) {
  const { hash } = useLocation();
  const context = useCompanyContext();
  const hashTask = hash.slice(1);
  const documents = documentView(hashTask);
  const shownTask = task ?? ledgerTask(hashTask);
  const title = pageTitle('companyRegister', shownTask ?? hashTask);
  const activity = `${DESTINATIONS.companyRegister.path}#activity`;
  return (
    <PageTitle.Provider value={title}>
      <Page
        back={
          shownTask && !held
            ? {
                to: context?.companyPath(activity) ?? activity,
                label: 'Back to Activity',
                state: { workspaceSwitch: true },
              }
            : undefined
        }
        links={
          hideLinks ? undefined : documents === 'inspection-copies' ? (
            <WorkspaceLinks current="InspectionCopies" />
          ) : documents === 'company-pack' ? (
            <WorkspaceLinks current="CompanyPack" />
          ) : hash === '#member-access' ? (
            <WorkspaceLinks current="MemberAccess" />
          ) : undefined
        }
        lede={
          shownTask
            ? REGISTER_INTRO[shownTask]
            : hash === '#activity'
              ? REGISTER_INTRO.activity
              : hash === '#awards'
                ? REGISTER_INTRO.awards
                : documents === 'inspection-copies'
                  ? 'Prepare a copy of the register for someone who requests one.'
                  : documents === 'company-pack'
                    ? 'Prepare a package of the company’s records.'
                    : hash === '#shareholders'
                      ? 'Who holds shares and what they hold in each class.'
                      : hash === '#member-access'
                        ? 'Invite people to their records and manage their access.'
                        : 'Share classes and current ownership.'
        }
      >
        {children}
        {sections}
      </Page>
    </PageTitle.Provider>
  );
}
