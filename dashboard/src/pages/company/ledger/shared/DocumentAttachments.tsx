import { FileField } from '@components/Field';
import { SelectField } from '@components/SelectField';
import { Actions, PageAction } from '@components/Page';
import {
  REGISTER_MEMBER_DOCUMENT_CATEGORIES,
  type DocumentDraft,
  type RegisterMemberDocumentCategory,
} from '@ledova/shared';

import { useNewDocument } from './useNewDocument';

export function DocumentAttachments({
  documents,
  update,
  heading = true,
}: {
  documents: DocumentDraft[];
  update: (documents: DocumentDraft[]) => void;
  heading?: boolean;
}) {
  const added = useNewDocument();
  const add = (
    <PageAction label="Add document" onClick={() => update([...documents, { ...added.create(), category: 'other' }])} />
  );
  return (
    <fieldset className={heading ? 'space-y-3 border-t border-border-subtle pt-4' : 'space-y-3'}>
      <legend className="sr-only">Documents</legend>
      {heading && <h3 className="text-sm font-medium text-text-primary">Documents</h3>}
      {documents.length > 0 && (
        <div className="divide-y divide-border-subtle">
          {documents.map((document, index) => (
            <fieldset
              key={document.id}
              ref={(row) => added.focus(row, document.id)}
              className="min-w-0 space-y-3 py-3 first:pt-0"
            >
              <legend className="sr-only">Document {index + 1}</legend>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  label="Category"
                  options={Object.entries(REGISTER_MEMBER_DOCUMENT_CATEGORIES).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  value={document.category}
                  disabled={!!document.evidence}
                  onChange={(value) =>
                    update(
                      documents.map((row) =>
                        row.id === document.id ? { ...row, category: value as RegisterMemberDocumentCategory } : row,
                      ),
                    )
                  }
                />
                {(heading && document.file) || document.evidence ? (
                  <p className="break-words text-sm text-text-primary">
                    {document.file?.name || document.snapshot?.name || 'Retained supporting document'}
                  </p>
                ) : (
                  <FileField
                    file={document.file}
                    showUploadHint
                    label="File"
                    onFile={(file) => update(documents.map((row) => (row.id === document.id ? { ...row, file } : row)))}
                  />
                )}
              </div>
              <Actions>
                {(heading || documents.length > 1 || document.file || document.evidence) && (
                  <PageAction
                    label="Remove"
                    context={`document ${index + 1}`}
                    onClick={() => update(documents.filter((row) => row.id !== document.id))}
                  />
                )}
                {!heading && index === documents.length - 1 && add}
              </Actions>
            </fieldset>
          ))}
        </div>
      )}
      {heading && <Actions>{add}</Actions>}
    </fieldset>
  );
}
