import {
  classRightsTerms,
  formatDate,
  formatDateTime,
  structuredRightsRows,
  type ClassRightsRevision,
  type useClassRights,
} from '@ledova/shared';
import { Row, Rows } from '@components/Ledger';
import { PageAction } from '@components/Page';

export function RightsSummary({
  revision,
  rights,
}: {
  revision: ClassRightsRevision;
  rights?: Pick<ReturnType<typeof useClassRights>, 'downloading' | 'busy' | 'download'>;
}) {
  const structured = Object.keys(revision.attributes).length > 0;
  const terms = classRightsTerms(revision.attributes, revision.summary);
  return (
    <div className="space-y-3">
      {structured && (
        <Rows>
          {structuredRightsRows(revision.attributes).map((row) => (
            <Row key={row.label} label={row.label} inline>
              <span className="whitespace-pre-wrap">{row.value}</span>
            </Row>
          ))}
        </Rows>
      )}
      {terms && (
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-text-primary">Additional terms</h3>
          <p className="whitespace-pre-wrap break-words text-sm text-text-primary">{terms}</p>
        </div>
      )}
      {!structured && !terms && <p className="text-sm text-text-muted">No rights recorded.</p>}
      {revision.effectiveDate && (
        <Rows>
          <Row label="Effective date" inline>
            {formatDate(revision.effectiveDate)}
          </Row>
        </Rows>
      )}
      {revision.documentReference && (
        <Rows>
          <Row label="Earlier source note">
            <span className="whitespace-pre-wrap break-words">{revision.documentReference}</span>
          </Row>
        </Rows>
      )}
      {revision.documents.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-text-primary">Documents</h3>
          <ul className="divide-y divide-border-subtle">
            {revision.documents.map((document) => (
              <li key={document.evidence} className="flex flex-wrap items-center justify-end gap-3 py-3">
                <p className="mr-auto min-w-0 break-words text-sm text-text-primary">{document.name}</p>
                {rights && (
                  <PageAction
                    label="Download"
                    context={document.name}
                    busy={rights.downloading === `${revision.uuid}/${document.evidence}`}
                    busyLabel="Downloading…"
                    disabled={rights.busy}
                    onClick={() => void rights.download(revision, document)}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-text-muted">
        Recorded by {revision.recordedByName || 'Company administrator'} · {formatDateTime(revision.createdAt)}
      </p>
    </div>
  );
}
