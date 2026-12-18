import { useState } from 'react';
import { allotmentProblems, blankAllotment, type AllotmentDraft } from '../utils/register-import-drafts';

export function useAllotmentEditor(
  allotments: AllotmentDraft[],
  asAt: string,
  validationAttempt: number,
  update: (allotments: AllotmentDraft[]) => void,
  newKey?: () => string,
  onEdit?: () => void,
) {
  const [editor, setEditor] = useState({
    selected: allotments[0]?.id,
    validationAttempt,
    check: { id: '', attempt: 0 },
  });
  const { selected, check } = editor;
  const active = allotments.some((row) => row.id === selected) ? selected : allotments[0]?.id;
  if (editor.validationAttempt !== validationAttempt) {
    const invalid = allotments.find((row) => allotmentProblems(row, asAt).length > 0);
    setEditor({
      selected: invalid?.id ?? selected,
      validationAttempt,
      check: { id: invalid?.id ?? '', attempt: 0 },
    });
  }
  const edit = (id: string) => {
    onEdit?.();
    setEditor((current) => ({ ...current, selected: id, check: { id: '', attempt: 0 } }));
  };
  const remove = (id: string) => {
    const remaining = allotments.filter((row) => row.id !== id);
    if (active === id && remaining[0]) edit(remaining[0].id);
    update(remaining);
  };
  const add = () => {
    const current = allotments.find((row) => row.id === active);
    if (current && allotmentProblems(current, asAt).length > 0) {
      setEditor((prior) => ({ ...prior, check: { id: current.id, attempt: prior.check.attempt + 1 } }));
      return;
    }
    const unfinished = allotments.find((row) => allotmentProblems(row, asAt).length > 0);
    if (unfinished) edit(unfinished.id);
    else {
      const next = blankAllotment(newKey);
      update([...allotments, next]);
      edit(next.id);
    }
  };
  return { active, check, edit, remove, add };
}
