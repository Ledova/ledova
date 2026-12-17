import { useEffect, useRef, type ReactNode } from 'react';
import { REGISTER_COPY, STAGE_TONES, apiErrorSentence } from '@ledova/shared';
import { Outcome, Row, Status, Failure } from '@components/Ledger';
import { Actions, PageAction } from '@components/Page';
import type { Landed } from '@pages/company/ledger/shared/registerPlace';

export function RecordShell({
  children,
  hidden,
  ruled = false,
  focusKey,
  landed,
}: {
  children: ReactNode;
  hidden?: boolean;
  ruled?: boolean;
  focusKey?: string;
  landed?: Landed;
}) {
  const key = focusKey ?? landed?.key;
  const item = useRef<HTMLLIElement>(null);
  const focused = useRef('');
  useEffect(() => {
    if (!key || hidden || focused.current === key) return;
    focused.current = key;
    item.current?.focus({ preventScroll: true });
    item.current?.scrollIntoView?.({ block: 'start' });
  }, [key, hidden]);
  return (
    <li
      ref={item}
      hidden={hidden}
      tabIndex={key ? -1 : undefined}
      className={`flex flex-col gap-3 py-4${ruled ? ' border-t border-border-subtle' : ''}`}
    >
      {landed?.outcome && <Outcome>{landed.outcome}</Outcome>}
      {children}
    </li>
  );
}

export function RecordStage({ stage, children }: { stage: string; children: ReactNode }) {
  return (
    <Row label="Stage">
      <Status tone={STAGE_TONES[stage] ?? 'waiting'}>{children}</Status>
    </Row>
  );
}

export function RecordDownloadFailure({ error, children }: { error?: unknown; children?: ReactNode }) {
  return (
    <Failure>
      {children ?? apiErrorSentence(error, REGISTER_COPY.DOWNLOAD_FAILED, REGISTER_COPY.DOWNLOAD_FAILED)}
    </Failure>
  );
}

export function RecordDocumentActions<Kind extends string>({
  documents,
  context,
  download,
}: {
  documents: readonly Kind[];
  context: string;
  download: {
    isPending: boolean;
    variables?: Kind;
    isError: boolean;
    error: unknown;
    mutate: (kind: Kind) => void;
  };
}) {
  return (
    <>
      <Actions>
        {documents.map((kind) => (
          <PageAction
            key={kind}
            label={`Download ${kind}`}
            busy={download.isPending && download.variables === kind}
            busyLabel="Downloading…"
            context={context}
            disabled={download.isPending}
            onClick={() => download.mutate(kind)}
          />
        ))}
      </Actions>
      {download.isError && <RecordDownloadFailure error={download.error} />}
    </>
  );
}
