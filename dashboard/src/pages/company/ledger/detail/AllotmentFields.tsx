import { useLayoutEffect, useRef } from 'react';
import {
  FIELD_LIMITS,
  allotmentMoney,
  allotmentProblems,
  formatDate,
  formatShareCount,
  registerImportMoney,
  useAllotmentEditor,
  wholeShares,
  type AllotmentDraft,
} from '@ledova/shared';
import { Field, TextInput } from '@components/Field';
import { ErrorSummary } from '@components/ErrorSummary';
import { Actions, PageAction } from '@components/Page';

export function AllotmentFields({
  allotments,
  asAt,
  shareholder,
  validationAttempt,
  update,
}: {
  allotments: AllotmentDraft[];
  asAt: string;
  shareholder: number;
  validationAttempt: number;
  update: (allotments: AllotmentDraft[]) => void;
}) {
  const focus = useRef(false);
  const dates = useRef(new Map<string, HTMLInputElement>());
  const { active, check, edit, remove, add } = useAllotmentEditor(
    allotments,
    asAt,
    validationAttempt,
    update,
    undefined,
    () => {
      focus.current = true;
    },
  );
  useLayoutEffect(() => {
    if (focus.current && active) {
      focus.current = false;
      dates.current.get(active)?.focus();
    }
  }, [active]);
  return (
    <section aria-label="Allocation history" className="space-y-3 border-t border-border-subtle pt-4">
      <h4 className="text-sm font-medium text-text-primary">Allocation history</h4>
      {allotments.length > 0 && (
        <div className="divide-y divide-border-subtle">
          {allotments.map((allotment, at) => {
            const shown = active === allotment.id;
            const problems = allotmentProblems(allotment, asAt);
            const set = (patch: Partial<AllotmentDraft>) =>
              update(allotments.map((row) => (row.id === allotment.id ? { ...row, ...patch } : row)));
            return (
              <fieldset key={allotment.id} className="min-w-0 py-3 first:pt-0">
                <legend className="sr-only">Allocation {at + 1}</legend>
                {!shown && (
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <div className="mr-auto min-w-0 text-sm text-text-primary">
                      <p className="font-medium">
                        {formatDate(allotment.allottedOn, 'Date not entered')} ·{' '}
                        {wholeShares(allotment.shares.trim()) === null
                          ? 'Shares not entered'
                          : `${formatShareCount(allotment.shares.trim())} ${wholeShares(allotment.shares.trim()) === 1n ? 'share' : 'shares'}`}
                      </p>
                      <p className="mt-1 text-xs text-text-muted">
                        Paid {allotmentMoney(allotment.amountPaid)} · Unpaid {allotmentMoney(allotment.amountUnpaid)}
                      </p>
                      {problems.length > 0 && <p className="mt-1 text-xs text-error-light">Needs details</p>}
                    </div>
                    <Actions>
                      <PageAction label="Edit" context={`allocation ${at + 1}`} onClick={() => edit(allotment.id)} />
                      <PageAction
                        label="Remove"
                        context={`allocation ${at + 1}`}
                        onClick={() => remove(allotment.id)}
                      />
                    </Actions>
                  </div>
                )}
                <div hidden={!shown} className="space-y-3">
                  <ErrorSummary
                    attempt={check.id === allotment.id ? check.attempt : 0}
                    problems={check.id === allotment.id ? problems.map((message) => ({ message })) : []}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Date">
                      <TextInput
                        ref={(element) => {
                          if (element) dates.current.set(allotment.id, element);
                          else dates.current.delete(allotment.id);
                        }}
                        type="date"
                        max={asAt}
                        value={allotment.allottedOn}
                        onChange={(event) => set({ allottedOn: event.target.value })}
                      />
                    </Field>
                    <Field label="Shares">
                      <TextInput
                        maxLength={FIELD_LIMITS.REGISTER_SHARES}
                        inputMode="numeric"
                        value={allotment.shares}
                        onChange={(event) => set({ shares: event.target.value })}
                      />
                    </Field>
                    <Field label="Amount paid">
                      <TextInput
                        maxLength={FIELD_LIMITS.AMOUNT}
                        inputMode="decimal"
                        placeholder="0.00"
                        value={allotment.amountPaid}
                        onChange={(event) => set({ amountPaid: event.target.value })}
                        onBlur={() => {
                          if (!allotment.amountPaid.trim()) set({ amountPaid: '0.00' });
                        }}
                      />
                    </Field>
                    <Field label="Amount unpaid">
                      <TextInput
                        maxLength={FIELD_LIMITS.AMOUNT}
                        inputMode="decimal"
                        placeholder="0.00"
                        value={allotment.amountUnpaid}
                        onChange={(event) =>
                          set({
                            amountUnpaid: event.target.value,
                            fullyPaid: registerImportMoney(event.target.value.trim() || '0') === '0.00',
                          })
                        }
                        onBlur={() => {
                          if (!allotment.amountUnpaid.trim()) set({ amountUnpaid: '0.00', fullyPaid: true });
                        }}
                      />
                    </Field>
                  </div>
                  <div className="flex justify-end">
                    <PageAction label="Remove" context={`allocation ${at + 1}`} onClick={() => remove(allotment.id)} />
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>
      )}
      <Actions>
        <PageAction label="Add allocation" context={`shareholder ${shareholder}`} onClick={add} />
      </Actions>
    </section>
  );
}
