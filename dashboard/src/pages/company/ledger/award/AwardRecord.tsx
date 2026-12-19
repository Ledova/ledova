import { RecordDownloadFailure } from '@pages/company/ledger/shared/RecordShell';
import { useId, useLayoutEffect, useState, type ReactNode } from 'react';
import {
  DESTINATIONS,
  RECORD_GROUP_CAP,
  REGISTER_AWARD_COPY as COPY,
  REGISTER_GRANT_COPY as GRANT_COPY,
  formatDateTime,
  moreLabel,
  remainingRegisterAwardVesting,
  type AwardRecordProps,
  type OwnCompanyAppointment,
  shareCount,
  formatDate,
  formatShortDate,
  STAGE_TONES,
  useAwardRecord,
} from '@ledova/shared';
import {
  LinkRow,
  MoreToggle,
  Row,
  Rows,
  Section,
  ShowMore,
  Status,
  LoadError,
  QueryLoadError,
  Loading,
} from '@components/Ledger';
import { Actions, FormActions, PageAction, PageLink } from '@components/Page';
import { AwardStatus } from '@components/AwardStatus';
import { AwardVestingForm } from './AwardVestingForm';
import { AwardAdjustmentForm } from './AwardAdjustmentForm';
import { BROWSER_FILES } from '@utils/saveFile';

type AwardEvidenceRowProps = {
  title: ReactNode;
  date: ReactNode;
  detail?: ReactNode;
  grouped?: boolean;
  children: ReactNode;
};

function AwardEvidenceRow({ title, date, detail, grouped, children }: AwardEvidenceRowProps) {
  return (
    <div className="flex flex-col gap-1 py-3 text-sm first:pt-0">
      <p className="flex items-baseline justify-between gap-3 font-medium text-text-primary">
        <span className="min-w-0 break-words">{title}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">{date}</span>
      </p>
      {detail !== undefined && <p className="break-words text-xs text-text-muted">{detail}</p>}
      {grouped ? <Actions>{children}</Actions> : <div className="flex justify-end">{children}</div>}
    </div>
  );
}

export function AwardRecord({
  owner,
  award,
  grants,
  appointment,
  guard,
  blocked,
  onSettled,
  visible,
  onHeldChange,
  onEditingChange,
}: AwardRecordProps) {
  const vestingsId = useId();
  const [adjusting, setAdjusting] = useState<{
    appointment: OwnCompanyAppointment;
    vesting?: string;
    vestingLabel?: string;
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [allVestings, setAllVestings] = useState(false);
  const [formAppointment, setFormAppointment] = useState<OwnCompanyAppointment | null>(null);
  const [formHeld, setFormHeld] = useState(false);
  const resetForm = () => {
    setFormHeld(false);
    onHeldChange(false);
    setEditing(false);
    setFormAppointment(null);
    setAdjusting(null);
  };
  const { events, ends, reversals, recordGuard, download, settle, eventReady } = useAwardRecord({
    owner,
    award,
    guard,
    blocked,
    visible,
    files: BROWSER_FILES,
    onSettled,
    onReset: resetForm,
  });
  const vestingName = (vesting: { shares: string; vestedOn: string }) =>
    `${shareCount(vesting.shares)} dated ${formatDate(vesting.vestedOn)}`;
  const originalVesting = (uuid: string) => {
    const vesting = events.data?.find((event) => event.uuid === uuid);
    return vesting ? vestingName(vesting) : 'an earlier vesting';
  };
  const correcting = events.data?.find((event) => event.uuid === adjusting?.vesting);
  const reversibleShares = correcting
    ? (remainingRegisterAwardVesting(correcting, reversals.data ?? []) ?? undefined)
    : undefined;
  const formOpen = editing || !!adjusting;
  const downloadFailure = (
    <RecordDownloadFailure>The retained document could not be downloaded. Refresh and try again.</RecordDownloadFailure>
  );
  const evidenceDownload = (kind: 'vesting' | 'end' | 'reversal', uuid: string, context: string) => (
    <PageAction
      label="Download"
      busy={download.isPending && download.variables?.kind === kind && download.variables.uuid === uuid}
      busyLabel="Downloading…"
      context={`evidence, ${context}`}
      disabled={blocked || download.isPending || !eventReady}
      onClick={() => download.mutate({ kind, uuid })}
    />
  );
  useLayoutEffect(() => {
    onEditingChange(formOpen);
  }, [onEditingChange, formOpen]);
  const vestings = events.data ?? [];
  const changes = (ends.data?.length ?? 0) + (reversals.data?.length ?? 0);
  const issuing = grants.filter((grant) => grant.stage !== 'applied' && grant.stage !== 'rejected');
  return (
    <>
      {(visible || formOpen) && (
        <Section title="Entitlement">
          {visible && <AwardStatus award={award} />}
          {visible && !formOpen && (
            <FormActions>
              {appointment && BigInt(award.unvestedRemainingShares) > 0n && (
                <PageAction
                  label="Record vesting"
                  disabled={blocked || !eventReady || formHeld}
                  onClick={() => {
                    setFormAppointment(appointment);
                    setEditing(true);
                  }}
                />
              )}
              {appointment && BigInt(award.remainingUnissuedShares) > 0n && (
                <PageAction
                  label={COPY.END}
                  disabled={blocked || !eventReady || formHeld}
                  onClick={() => {
                    recordGuard();
                    setAdjusting({ appointment });
                  }}
                />
              )}
              {appointment && !blocked && eventReady && !formHeld && BigInt(award.availableShares) > 0n && (
                <PageLink
                  label="Issue vested shares"
                  to={`${DESTINATIONS.companyRegister.path}?company=${award.company}#issue`}
                  state={{ registerCompany: award.company, registerToken: award.token, issueAward: award.uuid }}
                />
              )}
            </FormActions>
          )}
          <div hidden={!formOpen} className="space-y-3">
            {adjusting && (
              <AwardAdjustmentForm
                key={`${award.uuid}/${adjusting.appointment.uuid}/${adjusting.vesting ?? 'end'}`}
                award={award}
                appointment={adjusting.appointment}
                vesting={adjusting.vesting}
                reversibleShares={reversibleShares}
                vestingLabel={adjusting.vestingLabel}
                guard={recordGuard}
                blocked={blocked || !eventReady}
                visible={visible && eventReady}
                canPrepare={appointment?.uuid === adjusting.appointment.uuid}
                onHeldChange={(held) => {
                  setFormHeld(held);
                  onHeldChange(held);
                }}
                onRecorded={settle}
                onCancel={() => setAdjusting(null)}
              />
            )}
            {editing && formAppointment && (
              <AwardVestingForm
                key={`${award.uuid}/${formAppointment.uuid}`}
                award={award}
                appointment={formAppointment}
                guard={recordGuard}
                blocked={blocked || !eventReady}
                visible={visible && eventReady}
                canPrepare={appointment?.uuid === formAppointment.uuid}
                onHeldChange={(held) => {
                  setFormHeld(held);
                  onHeldChange(held);
                }}
                onRecorded={settle}
                onCancel={() => {
                  setEditing(false);
                  setFormAppointment(null);
                }}
              />
            )}
          </div>
        </Section>
      )}
      {visible && events.isError && <QueryLoadError query={events}>Vesting events could not be loaded.</QueryLoadError>}
      {visible && (ends.isError || reversals.isError) && (
        <LoadError
          retry={() => Promise.all([ends.refetch(), reversals.refetch()])}
          busy={ends.isFetching || reversals.isFetching}
        >
          Entitlement changes could not be loaded.
        </LoadError>
      )}
      {visible && (
        <Section title="Agreement">
          <p className="text-sm text-text-muted">Dated {formatShortDate(award.termsOn)}</p>
          <ShowMore show="Show terms and vesting schedule" hide="Hide terms and vesting schedule">
            <Rows>
              <Row label={COPY.TERMS}>{award.terms}</Row>
              <Row label={COPY.SCHEDULE}>{award.schedule}</Row>
            </Rows>
            <p className="text-xs text-text-muted">
              Recorded {formatDateTime(award.createdAt)}
              {award.preparedByName && ` by ${award.preparedByName}`}
            </p>
          </ShowMore>
          {download.isError && !download.variables && downloadFailure}
          <Actions>
            <PageAction
              label="Download"
              busy={download.isPending && !download.variables}
              busyLabel="Downloading…"
              context={`agreement, award for ${award.recipientName}`}
              disabled={blocked || download.isPending}
              onClick={() => download.mutate(undefined)}
            />
          </Actions>
        </Section>
      )}
      {visible && !formOpen && (
        <>
          {events.isPending || events.isFetching ? (
            <Loading>Loading vesting events…</Loading>
          ) : (
            events.isSuccess &&
            vestings.length > 0 && (
              <Section title="Vesting history">
                <div id={vestingsId} className="divide-y divide-border-subtle">
                  {(allVestings ? vestings : vestings.slice(0, RECORD_GROUP_CAP)).map((event) => {
                    const remaining = remainingRegisterAwardVesting(event, reversals.data ?? []);
                    const correctable =
                      appointment && BigInt(award.availableShares) > 0n && remaining !== null && BigInt(remaining) > 0n;
                    return (
                      <AwardEvidenceRow
                        key={event.uuid}
                        title={`${shareCount(event.shares)} vested`}
                        date={formatShortDate(event.vestedOn)}
                        grouped
                      >
                        {evidenceDownload('vesting', event.uuid, vestingName(event))}
                        {correctable && (
                          <PageAction
                            label="Correct"
                            context={vestingName(event)}
                            disabled={blocked || !eventReady || formHeld}
                            onClick={() => {
                              recordGuard();
                              setAdjusting({
                                appointment,
                                vesting: event.uuid,
                                vestingLabel: vestingName(event),
                              });
                            }}
                          />
                        )}
                      </AwardEvidenceRow>
                    );
                  })}
                </div>
                {vestings.length > RECORD_GROUP_CAP && (
                  <MoreToggle
                    open={allVestings}
                    controls={vestingsId}
                    onToggle={() => setAllVestings((value) => !value)}
                  >
                    {moreLabel(allVestings, vestings.length, 'vesting events')}
                  </MoreToggle>
                )}
                {download.isError && download.variables?.kind === 'vesting' && downloadFailure}
              </Section>
            )
          )}
          {ends.isPending || reversals.isPending || ends.isFetching || reversals.isFetching ? (
            <Loading>Loading entitlement changes…</Loading>
          ) : (
            ends.isSuccess &&
            reversals.isSuccess &&
            changes > 0 && (
              <Section title="Entitlement changes">
                <div className="divide-y divide-border-subtle">
                  {ends.data.map((event) => (
                    <AwardEvidenceRow
                      key={event.uuid}
                      title={`${shareCount(String(BigInt(event.unvestedShares) + BigInt(event.vestedShares)))} ended`}
                      date={formatShortDate(event.companyEventOn)}
                      detail={event.reason}
                    >
                      {evidenceDownload('end', event.uuid, `rights ended ${formatDate(event.companyEventOn)}`)}
                    </AwardEvidenceRow>
                  ))}
                  {reversals.data.map((event) => (
                    <AwardEvidenceRow
                      key={event.uuid}
                      title={`${shareCount(event.reversedShares)} reversed`}
                      date={formatShortDate(event.companyEventOn)}
                      detail={`From ${originalVesting(event.vesting)} · ${event.reason}`}
                    >
                      {evidenceDownload('reversal', event.uuid, `correction ${formatDate(event.companyEventOn)}`)}
                    </AwardEvidenceRow>
                  ))}
                </div>
                {download.isError &&
                  (download.variables?.kind === 'end' || download.variables?.kind === 'reversal') &&
                  downloadFailure}
              </Section>
            )
          )}
          {issuing.length > 0 && (
            <Section title="Non-paid issues from this award">
              <div className="divide-y divide-border-subtle">
                {issuing.map((grant) => (
                  <LinkRow
                    key={grant.uuid}
                    label={shareCount(grant.shares)}
                    context={`prepared ${formatShortDate(grant.createdAt)}, issue from the award for ${award.recipientName}`}
                    to={`${DESTINATIONS.companyRegister.path}?company=${award.company}#issue`}
                    state={{ registerCompany: award.company, registerToken: award.token, registerRecord: grant.uuid }}
                    figure={
                      <span className="max-w-[45%] shrink-0 self-start">
                        <Status tone={STAGE_TONES[grant.stage] ?? 'waiting'}>
                          {GRANT_COPY.STAGES[grant.stage] ?? grant.stage}
                        </Status>
                      </span>
                    }
                  >
                    <span className="block break-words text-xs text-text-muted">
                      Prepared {formatShortDate(grant.createdAt)}
                    </span>
                  </LinkRow>
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </>
  );
}
