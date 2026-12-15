import { WorkspaceLinks } from '../../components/WorkspaceLinks';
import { useEffect, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Keyboard, RefreshControl, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  FIELD_LIMITS,
  formatDate,
  inspectionCopiesKey,
  useClassInspectionCopy,
  useClassRegister,
  useErrorSummary,
  useSubmissionOwner,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import {
  Action,
  Actions,
  Fact,
  FormActions,
  LoadError,
  Loading,
  Outcome,
  Rows,
  Section,
} from '../../components/Ledger';
import { Page } from '../../components/Page';
import { RegisterAccess } from '../../components/RegisterAccess';
import { useCompanyPageScope } from '../../hooks/useCompanyPageScope';
import { Field } from '../../components/Field';
import { DocumentClass } from './DocumentClass';
import { useAppTheme } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { SHARE_SHEET_FILES } from '../../services/documentCopies';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { InspectionCopyHistory } from './OutputHistory';

const TITLE = 'Inspection copies';
const LEDE = 'Prepare a copy of the register for someone who requests one.';

export function InspectionCopiesScreen() {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { scope, choosing, directory } = useCompanyPageScope(owner, boundary.get);
  if (owner && scope.scope)
    return (
      <CompanyInspectionCopies
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={boundary.get}
        company={scope.scope}
        available={scope.available}
      />
    );
  return (
    <Page testID="inspection-copies-scroll" title={TITLE} lede={LEDE}>
      {!owner ? (
        <AccountCheck />
      ) : directory.hasError ? (
        <LoadError retry={directory.retry} busy={directory.isRefreshing}>
          Your company access could not be confirmed.
        </LoadError>
      ) : choosing ? (
        <Loading>Loading the register…</Loading>
      ) : (
        <CompanyContextNotice />
      )}
    </Page>
  );
}

function CompanyInspectionCopies({
  owner,
  currentOwner,
  company,
  available,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  company: string;
  available: boolean;
}) {
  const theme = useAppTheme();
  const styles = useCompanyStyles();
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const source = useClassRegister(
    owner,
    currentOwner,
    company,
    chosen,
    'inspection',
    orderSubmissionSession,
    available,
  );
  if (!open && chosen && source.sourceReady && !source.options.some((item) => item.uuid === chosen)) setChosen(null);
  const [retained, setRetained] = useState<TokenHoldersResponse | undefined>();
  if (source.ready && source.register.data !== retained) setRetained(source.register.data);
  const register = source.ready ? source.register.data : retained?.token.uuid === source.token ? retained : undefined;
  const retry = () => source.retry().catch(() => undefined);
  return (
    <Page
      testID="inspection-copies-scroll"
      title={TITLE}
      lede={LEDE}
      links={!open && <WorkspaceLinks current="InspectionCopies" />}
      available={available}
      unavailable={<RegisterAccess owner={owner} />}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (!available || refreshing || open) return;
            setRefreshing(true);
            void retry().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <DocumentClass classes={source.options} selected={source.token} disabled={open} onChoose={setChosen} />
      {source.hasError ? (
        <LoadError retry={retry} busy={source.isRefreshing}>
          The register could not be loaded.
        </LoadError>
      ) : source.unauthorised ? (
        <Text style={styles.muted}>
          A current company register appointment is required to prepare inspection copies.
        </Text>
      ) : !source.sourceReady || (!register && source.token) ? (
        <Loading>Loading the register…</Loading>
      ) : source.options.length === 0 ? (
        <Text style={styles.muted}>No share classes yet.</Text>
      ) : null}
      {open && !source.ready && (
        <View>
          <Text style={styles.muted}>Current share-class access must be confirmed before continuing.</Text>
          <FormActions>
            <Action
              label="Cancel"
              accessibilityLabel="Cancel (inspection copy)"
              disabled={formBusy}
              onPress={() => setOpen(false)}
            />
          </FormActions>
        </View>
      )}
      {register && (
        <View
          style={[{ gap: theme.spacing.md }, !source.ready && { display: 'none' }]}
          accessibilityElementsHidden={!source.ready}
          importantForAccessibility={source.ready ? 'auto' : 'no-hide-descendants'}
        >
          {source.options.length === 1 && (
            <Text style={styles.muted}>
              {register.token.name} · {register.token.symbol}
            </Text>
          )}
          <ClassInspectionCopy
            key={register.token.uuid}
            owner={owner}
            register={register}
            guard={source.guard}
            sourceReady={source.ready}
            open={open}
            onBusyChange={setFormBusy}
            onOpenChange={(next) => {
              if (next) setChosen(register.token.uuid);
              setOpen(next);
            }}
          />
        </View>
      )}
    </Page>
  );
}

function ClassInspectionCopy({
  owner,
  register,
  guard,
  sourceReady,
  open,
  onBusyChange,
  onOpenChange,
}: {
  owner: OrderSubmissionOwner;
  register: TokenHoldersResponse;
  guard: () => void;
  sourceReady: boolean;
  open: boolean;
  onBusyChange: (busy: boolean) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const client = useQueryClient();
  return (
    <>
      <Section title="Prepared copies">
        <InspectionCopyHistory owner={owner} token={register.token.uuid} guard={guard} enabled={sourceReady} />
      </Section>
      {open ? (
        <InspectionForm
          register={register}
          guard={guard}
          sourceReady={sourceReady}
          onBusyChange={onBusyChange}
          close={() => onOpenChange(false)}
          onPrepared={() =>
            void client.invalidateQueries({ queryKey: inspectionCopiesKey(owner, register.token.uuid) })
          }
        />
      ) : (
        <Actions>
          <Action
            primary
            label="Prepare"
            accessibilityLabel="Prepare (inspection copy)"
            disabled={!sourceReady || !register.initialized}
            onPress={() => onOpenChange(true)}
          />
        </Actions>
      )}
    </>
  );
}

function InspectionForm({
  register,
  guard,
  sourceReady,
  onBusyChange,
  close,
  onPrepared,
}: {
  register: TokenHoldersResponse;
  guard: () => void;
  sourceReady: boolean;
  onBusyChange: (busy: boolean) => void;
  close: () => void;
  onPrepared: () => void;
}) {
  const styles = useCompanyStyles();
  const { draft, setDraft, target, setTarget, busy, error, downloaded, problems, blocked, preview, download } =
    useClassInspectionCopy({
      register,
      guard,
      sourceReady,
      onDownloaded: onPrepared,
      files: SHARE_SHEET_FILES,
      session: orderSubmissionSession,
    });
  useEffect(() => {
    onBusyChange(!!busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
  usePreventRemove(!!busy, () => {});
  const checks = useErrorSummary(problems);
  return (
    <Section title="New inspection copy">
      <Text style={styles.muted}>
        Prepare an inspection CSV under your current company appointment. It includes residential addresses. The
        company&apos;s request and output provenance are retained.
      </Text>
      {target ? (
        <Rows>
          <Fact label="Share class">{register.token.name}</Fact>
          <Fact label="Instruction">{target.request.instruction}</Fact>
          <Fact label="Recipient">{target.request.recipient}</Fact>
          <Fact label="Request date">{formatDate(target.request.requestedOn)}</Fact>
        </Rows>
      ) : (
        <>
          <Field
            label="Written instruction reference"
            value={draft.instruction}
            maxLength={FIELD_LIMITS.REFERENCE}
            editable={!blocked}
            error={checks.field('instruction').error}
            onChange={(instruction) => setDraft({ ...draft, instruction })}
          />
          <Field
            label="Recipient"
            value={draft.recipient}
            maxLength={FIELD_LIMITS.NAME}
            editable={!blocked}
            error={checks.field('recipient').error}
            onChange={(recipient) => setDraft({ ...draft, recipient })}
          />
          <Field
            label="Date of request (Sydney)"
            value={draft.requestedOn}
            date
            editable={!blocked}
            error={checks.field('requestedOn').error}
            onChange={(requestedOn) => setDraft({ ...draft, requestedOn })}
          />
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {downloaded && <Outcome>The inspection copy was downloaded.</Outcome>}
      <FormActions>
        <Action
          label="Cancel"
          accessibilityLabel="Cancel (inspection copy)"
          disabled={!!busy}
          onPress={() => {
            Keyboard.dismiss();
            close();
          }}
        />
        {target && (
          <Action label="Edit" accessibilityLabel="Edit (request)" disabled={blocked} onPress={() => setTarget(null)} />
        )}
        {target ? (
          <Action
            key="download"
            primary
            label={busy === 'download' ? 'Downloading…' : 'Download'}
            accessibilityLabel={`${busy === 'download' ? 'Downloading…' : 'Download'} (inspection copy)`}
            disabled={blocked}
            onPress={() => void download()}
          />
        ) : (
          <Action
            key="preview"
            primary
            label={busy === 'preview' ? 'Preparing preview…' : 'Preview'}
            accessibilityLabel={`${busy === 'preview' ? 'Preparing preview…' : 'Preview'} (inspection copy)`}
            disabled={blocked}
            onPress={() => {
              if (!checks.check()) return;
              Keyboard.dismiss();
              void preview();
            }}
          />
        )}
      </FormActions>
    </Section>
  );
}
