import { useLocation } from 'react-router-dom';
import { BookOpenIcon } from '@phosphor-icons/react';
import { DESTINATIONS } from '@ledova/shared';
import { destinationAt, LEDGER_TASKS, ledgerTask, pageTitle } from '@utils/destinations';
import { useCompanyContext } from '@hooks/useCompanyContext';
import { useLedgerNavigation } from '@components/LedgerNavigation';
import { NavGroup } from './NavGroup';
import { classParamsAt, LEDGER_TASK_PARENTS } from './navigation';

export function LedgerGroup({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const companyContext = useCompanyContext();
  const location = useLocation();
  const { state } = useLedgerNavigation();
  const path = DESTINATIONS.companyRegister.path;
  const hashTask = location.pathname === path ? location.hash.slice(1) : '';
  const routedTask = ledgerTask(hashTask);
  const destination = destinationAt(location.pathname);
  const task =
    active && location.pathname === path
      ? state?.blocked && state.task
        ? state.task
        : (routedTask ?? state?.task)
      : destination && LEDGER_TASK_PARENTS[destination];
  const selectedTask = hashTask === 'activity' || !!task;
  const blocked = location.pathname === path && (!state || state.blocked);
  const blocks = (task?: string) => blocked && !(task && state?.task === task && !routedTask);
  const classParams = classParamsAt(location.pathname, destination);
  const context =
    location.pathname === path
      ? { registerCompany: state?.company ?? companyContext?.companyUuid, registerToken: state?.token }
      : classParams
        ? { registerCompany: classParams.company, registerToken: classParams.uuid }
        : companyContext?.companyUuid
          ? { registerCompany: companyContext.companyUuid }
          : undefined;

  return (
    <NavGroup
      icon={BookOpenIcon}
      label={pageTitle('companyRegister')}
      state={context}
      active={active}
      onNavigate={onNavigate}
      items={[
        {
          key: 'classes',
          label: 'Share classes',
          to: path,
          current: active && !selectedTask,
          blocked: blocks(),
        },
        {
          key: 'activity',
          label: pageTitle('companyRegister', 'activity'),
          to: `${path}#activity`,
          current: selectedTask && !state?.held,
          blocked: !!state?.held,
        },
        ...(state?.held && state.task
          ? [
              {
                key: state.task,
                label: LEDGER_TASKS[state.task],
                to: `${path}#${state.task}`,
                current: task === state.task,
                blocked: blocks(state.task),
              },
            ]
          : []),
      ]}
    />
  );
}
