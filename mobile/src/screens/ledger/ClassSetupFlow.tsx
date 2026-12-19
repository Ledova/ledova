import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  REGISTER_IMPORT_COPY as COPY,
  canOpenEmptyRegister,
  createUserFriendlyError,
  importRegisterKey,
  importsKey,
  ownAppointmentsKey,
  ownerGuard,
  peopleKey,
  registerClassesKey,
  registerSteps,
  useHeldChange,
  useImportRegister,
  useOwnAppointments,
  usePeople,
  useRegisterClasses,
  useRegisterImports,
  type RegisterSetupRetained,
} from '@ledova/shared';
import { LoadError, Loading, Section } from '../../components/Ledger';
import type { RetainedCompanyScopeProps } from '../../hooks/useRetainedCompanyScope';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { Cancel, useLinkStyle, type Flow } from './ClassSetupShared';
import { ImportForm } from './ImportForm';
import { useLedgerStyles } from './useLedgerStyles';

export function ClassSetup({
  owner,
  currentOwner,
  accountOwner,
  available,
  company,
  token,
  externalHeld,
  fromShareholders,
  openingMember,
  onHeldChange,
  onRecordsChanged,
  classFields,
  classActions,
  classHeld,
  classContent,
  rightsActions,
  classReview,
  classContentHeld,
  onCannotOpen,
  ...flow
}: Flow &
  RetainedCompanyScopeProps & {
    token: string;
    externalHeld: boolean;
    fromShareholders: boolean;
    onHeldChange: (held: boolean) => void;
    onRecordsChanged: () => void;
    classFields: (recordFields: ReactNode) => ReactNode;
    classActions: ReactNode;
    classHeld: boolean;
    classContent: ReactNode;
    rightsActions: ReactNode;
    classReview: ReactNode;
    classContentHeld: boolean;
    onCannotOpen?: () => void;
  }) {
  const look = useLedgerStyles();
  const link = useLinkStyle();
  const client = useQueryClient();
  const [held, setHeld] = useState(false);
  const [retained, setRetained] = useState<RegisterSetupRetained | null>(null);
  const retaining = held || classHeld || classContentHeld;
  useHeldChange(held, onHeldChange);
  const guard = useMemo(() => ownerGuard(owner, currentOwner), [owner, currentOwner]);
  const accountGuard = useMemo(() => ownerGuard(owner, accountOwner), [owner, accountOwner]);
  const classes = useRegisterClasses(owner, accountGuard, orderSubmissionSession, available);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const listed = classes.data?.find((item) => item.uuid === token);
  const companyMatches = !listed || listed.companyUuid === company;
  const steps =
    companyMatches && listed && appointments.data ? registerSteps(appointments.data, listed.companyUuid) : null;
  const readable = available && !!(steps?.prepare || steps?.approve || steps?.apply);
  const imports = useRegisterImports(owner, token, guard, readable, orderSubmissionSession);
  const previousImports = useRef(imports.data);
  useEffect(() => {
    if (previousImports.current && imports.data && previousImports.current !== imports.data) onRecordsChanged();
    previousImports.current = imports.data;
  }, [imports.data, onRecordsChanged]);
  const members = usePeople(owner, token, guard, readable, orderSubmissionSession);
  const register = useImportRegister(owner, token, readable, guard, orderSubmissionSession);
  const correction = imports.data?.find((proposal) => proposal.status === 'applied' && proposal.correctionAllowed);
  const resumed = retained ? (retained.saved?.uuid ?? null) : undefined;
  const saved = imports.data?.find((proposal) =>
    resumed !== undefined
      ? proposal.uuid === resumed
      : proposal.status === 'submitted' &&
        proposal.sourceConfirmed &&
        proposal.correctionOf === (correction?.uuid ?? null),
  );
  const fetching =
    classes.isFetching || appointments.isFetching || register.isFetching || imports.isFetching || members.isFetching;
  const stale = classes.isError || appointments.isError || register.isError || imports.isError || members.isError;
  const fresh =
    available && !fetching && !stale && !!listed && readable && !!register.data && !!imports.data && !!members.data;
  const correctable =
    !!register.data &&
    (!register.data.initialized ||
      !!correction ||
      (!fromShareholders && !imports.data?.some((proposal) => proposal.status === 'applied')));
  const canPrepare = !!steps?.prepare && correctable;
  const canOpen = canPrepare || (!!saved && saved.status !== 'rejected' && (!fromShareholders || correctable));
  const cannotOpen = !retaining && fresh && !!correctable && !canOpen;
  useEffect(() => {
    if (cannotOpen) onCannotOpen?.();
  }, [cannotOpen, onCannotOpen]);
  const showForm =
    available && companyMatches && !!retained && !stale && !!listed && readable && (retaining || (fresh && canOpen));
  if (
    !retaining &&
    fresh &&
    canOpen &&
    (retained?.listed !== listed ||
      retained?.register !== register.data ||
      retained?.correction !== correction ||
      retained?.saved !== saved ||
      retained?.members !== members.data ||
      retained?.steps.prepare?.uuid !== steps?.prepare?.uuid ||
      retained?.steps.approve?.uuid !== steps?.approve?.uuid ||
      retained?.steps.apply?.uuid !== steps?.apply?.uuid ||
      retained?.steps.reject?.uuid !== steps?.reject?.uuid)
  )
    setRetained({
      listed: listed!,
      register: register.data!,
      steps: steps!,
      correction,
      saved,
      members: members.data!,
    });
  const retry = () => {
    void classes.refetch();
    void appointments.refetch();
    void register.refetch();
    void imports.refetch();
    void members.refetch();
  };
  const checkNew = () => {
    guard();
    for (const key of [
      registerClassesKey(owner),
      ownAppointmentsKey(owner),
      importRegisterKey(owner, token),
      importsKey(owner, token),
      peopleKey(owner, token),
    ]) {
      const state = client.getQueryState(key);
      if (state?.status !== 'success' || state.fetchStatus !== 'idle')
        throw createUserFriendlyError('Refresh current company authority before continuing.');
    }
    if (
      !fresh ||
      !canOpen ||
      externalHeld ||
      classHeld ||
      classContentHeld ||
      retained?.listed.companyUuid !== listed?.companyUuid
    )
      throw createUserFriendlyError('Your company, authority or source records changed. Refresh before continuing.');
  };
  const notice = (children: string) => <Text style={look.muted}>{children}</Text>;
  let content: ReactNode;
  if (!companyMatches) content = notice('This share class is not in a register you can read.');
  else if (!retained || stale || !listed || !readable || (!retaining && (!fresh || !canOpen))) {
    if (stale)
      content = (
        <LoadError retry={retry} busy={fetching}>
          The register or your appointments could not be loaded.
        </LoadError>
      );
    else if (
      !classes.data ||
      !appointments.data ||
      fetching ||
      (readable && (!imports.data || !register.data || !members.data))
    )
      content = <Loading>Loading the register…</Loading>;
    else if (!listed) content = notice('This share class is not in a register you can read.');
    else if (!readable) content = notice(COPY.READ_ONLY_NOTE);
    else if (!correctable)
      content = (
        <Section title={`${listed.name} · ${listed.symbol}`}>
          <Text style={look.muted}>
            This opening cannot be replaced safely. A correction needs the original opening and no later share or linked
            member activity. Review the records in{' '}
            <Text accessibilityRole="link" style={link} onPress={() => flow.onOpen('Corrections')}>
              Corrections
            </Text>
            .
          </Text>
        </Section>
      );
    else if (!canOpen) content = notice(COPY.READ_ONLY_NOTE);
    else content = <Loading>Loading the register…</Loading>;
  }
  return (
    <View
      testID="class-setup"
      style={look.fields}
      accessibilityElementsHidden={!available}
      importantForAccessibility={available ? 'auto' : 'no-hide-descendants'}
    >
      {available && content}
      <View style={!showForm && look.hidden}>
        {retained && (
          <ImportForm
            key={`${token}/${retained!.correction?.uuid ?? 'new'}/${retained!.saved?.uuid ?? 'draft'}`}
            owner={owner}
            guard={guard}
            newEffectGuard={checkNew}
            company={retained!.listed.companyUuid}
            shareClass={{
              name: listed?.name ?? retained!.listed.name,
              symbol: listed?.symbol ?? retained!.listed.symbol,
              type: listed?.tokenTypeDisplay ?? retained!.listed.tokenTypeDisplay,
            }}
            register={retained!.register}
            companyMembers={(members.data ?? retained!.members).members}
            emptyOpeningAllowed={
              !!listed &&
              !!register.data &&
              !correction &&
              !imports.data?.some((proposal) => proposal.status === 'applied') &&
              canOpenEmptyRegister(register.data, listed)
            }
            classFields={classFields}
            classActions={classActions}
            classHeld={classHeld}
            classContent={classContent}
            rightsActions={rightsActions}
            classReview={classReview}
            classContentHeld={classContentHeld}
            appointment={canPrepare ? steps?.prepare : undefined}
            steps={steps ?? retained!.steps}
            correction={retained!.correction}
            saved={retained!.saved}
            fromShareholders={fromShareholders}
            openingMember={openingMember}
            blocked={!fresh || !canOpen || externalHeld || classHeld}
            visible={showForm}
            onConflict={retry}
            onHeldChange={setHeld}
            onCancelInitial={flow.onCancelInitial}
            onCancel={flow.onCancel}
            onFinished={flow.onFinished}
          />
        )}
      </View>
      {!!content && <Cancel onCancel={flow.onCancel} />}
    </View>
  );
}
