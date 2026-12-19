import { FIELD_LIMITS } from '../constants/business/field-limits';
import type { ClassRightsAttributes, ClassRightsDocument, ClassRightsRevision, RegisterDocumentFile } from '../types';
import { RIGHTS_GROUPS, UNKNOWN, type RightsGroup } from './class-rights-metadata';

export { RIGHTS_GROUPS };

function rightsGroupValues(attributes: ClassRightsAttributes, key: keyof ClassRightsAttributes) {
  return (attributes[key] ?? {}) as Record<string, unknown>;
}

export function rightsGroupEditor(
  attributes: ClassRightsAttributes,
  group: keyof ClassRightsAttributes,
  onChange: (attributes: ClassRightsAttributes) => void,
) {
  const values = rightsGroupValues(attributes, group);
  const update = (next: Record<string, unknown>) => onChange({ ...attributes, [group]: next });
  return {
    values,
    change: (key: string, value: string | boolean | undefined) => update({ ...values, [key]: value }),
    setType(type: string) {
      if (type !== UNKNOWN.value) return update({ type });
      const next = { ...attributes };
      delete next[group];
      onChange(next);
    },
    setMeasure(measure: string) {
      const next = { ...values };
      for (const key of ['rate', 'multiple', 'amount', 'basis', 'currency']) delete next[key];
      if (measure !== UNKNOWN.value) next[measure] = '';
      update(next);
    },
    select(key: string, value: string) {
      const next = { ...values, [key]: value };
      if (value === UNKNOWN.value) delete next[key];
      if (key === 'participation' && value !== 'capped') delete next.cap;
      update(next);
    },
  };
}

export function preferenceMeasure(group: RightsGroup, values: Record<string, unknown>) {
  return group.measure?.options.find((option) => option.value in values)?.value ?? 'not_recorded';
}

function allowedRightsFields(group: RightsGroup, values: Record<string, unknown>) {
  if (!values.type || values.type === 'not_recorded') return [];
  return group.fields.filter((field) => !field.types || field.types.includes(String(values.type)));
}

export function visibleRightsFields(group: RightsGroup, values: Record<string, unknown>) {
  return allowedRightsFields(group, values).filter((field) => {
    if (field.kind === 'conditions') return false;
    if (group.measure && ['rate', 'multiple', 'amount'].includes(field.key))
      return field.key === preferenceMeasure(group, values);
    if (field.key === 'basis') return preferenceMeasure(group, values) !== 'not_recorded';
    if (field.key === 'currency') return preferenceMeasure(group, values) === 'amount';
    if (field.key === 'cap') return values.participation === 'capped';
    return true;
  });
}

const DECIMAL = /^(?:0|[1-9][0-9]{0,15})(?:\.[0-9]{1,8})?$/;

export function rightsAttributeProblems(attributes: ClassRightsAttributes) {
  const problems: Record<string, string | false> = {};
  for (const group of RIGHTS_GROUPS) {
    const values = rightsGroupValues(attributes, group.key);
    for (const field of visibleRightsFields(group, values)) {
      const value = values[field.key];
      const text = typeof value === 'string' ? value.trim() : '';
      const key = `${group.key}.${field.key}`;
      if (group.measure && field.key === preferenceMeasure(group, values) && !text)
        problems[key] = 'Enter a value for the selected preference measure.';
      if (field.kind === 'decimal' && text)
        problems[key] =
          (!DECIMAL.test(text) || (!!field.positive && !/[1-9]/.test(text))) &&
          `Enter ${field.label.toLowerCase()} as ${field.positive ? 'a positive' : 'a non-negative'} number with up to 16 whole digits and 8 decimal places.`;
      if (!field.kind) {
        if (text.length > FIELD_LIMITS.NAME)
          problems[key] = `Keep ${field.label.toLowerCase()} within ${FIELD_LIMITS.NAME} characters.`;
      }
      if (field.key === 'currency' && text && !/^[A-Z]{3}$/.test(text))
        problems[key] = 'Use a three-letter currency code, such as AUD.';
      if (field.key === 'basis' && !text && ['rate', 'amount', 'multiple'].some((key) => values[key]))
        problems[key] = 'Record what the preference applies to.';
      if (field.key === 'currency' && !text && values.amount) problems[key] = 'Record the currency for this amount.';
      if (field.key === 'cap' && !text) problems[key] = 'Record the participation cap.';
      if (field.key === 'targetClass' && !text && values.ratio)
        problems[key] = 'Record the class these shares convert into.';
    }
  }
  return problems;
}

export function classRightsTerms(attributes: ClassRightsAttributes, summary: string) {
  const conditions = RIGHTS_GROUPS.flatMap((group) => {
    const text = attributes[group.key]?.conditions;
    return text?.trim() ? [`${group.label}: ${text}`] : [];
  });
  return [...conditions, summary].filter((text) => text.trim()).join('\n\n');
}

export function rightsDetailsRecorded(draft: {
  attributes: ClassRightsAttributes;
  summary: string;
  effectiveDate: string;
  documents: readonly { file: unknown; snapshot?: unknown }[];
}) {
  return (
    Object.keys(draft.attributes).length > 0 ||
    !!draft.summary.trim() ||
    !!draft.effectiveDate ||
    draft.documents.some((row) => row.file || row.snapshot)
  );
}

export type ClassRightsDraft = {
  appointment: string;
  previousRevision: number;
  attributes: ClassRightsAttributes;
  effectiveDate: string;
  summary: string;
  documents: { id: string; file: RegisterDocumentFile | null; snapshot?: ClassRightsDocument }[];
};

export function classRightsOpeningDraft(
  revision: ClassRightsRevision | null | undefined,
  appointment: string,
): ClassRightsDraft {
  return {
    appointment,
    previousRevision: revision?.revision ?? 0,
    attributes: Object.fromEntries(
      Object.entries(revision?.attributes ?? {}).map(([key, value]) => {
        const fields = { ...value };
        delete fields.conditions;
        return [key, fields];
      }),
    ) as ClassRightsAttributes,
    effectiveDate: revision?.effectiveDate ?? '',
    summary: classRightsTerms(revision?.attributes ?? {}, revision?.summary ?? ''),
    documents: (revision?.documents ?? []).map((snapshot) => ({ id: snapshot.evidence, file: null, snapshot })),
  };
}

export function cleanRightsAttributes(attributes: ClassRightsAttributes): ClassRightsAttributes {
  return Object.fromEntries(
    RIGHTS_GROUPS.flatMap((group) => {
      const values = rightsGroupValues(attributes, group.key);
      if (!values.type) return [];
      const allowed = new Set(['type', ...allowedRightsFields(group, values).map((field) => field.key)]);
      return [
        [
          group.key,
          Object.fromEntries(
            Object.entries(values).flatMap(([key, value]) => {
              if (!allowed.has(key) || value === undefined) return [];
              if (typeof value === 'string') return value.trim() ? [[key, value.trim()]] : [];
              return [[key, value]];
            }),
          ),
        ],
      ];
    }),
  ) as ClassRightsAttributes;
}

export function sameRightsAttributes(left: ClassRightsAttributes, right: ClassRightsAttributes) {
  const ordered = (value: ClassRightsAttributes) =>
    JSON.stringify(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, group]) => [key, Object.entries(group).sort(([left], [right]) => left.localeCompare(right))]),
    );
  return ordered(left) === ordered(right);
}

export function isRightsAttributes(value: unknown): value is ClassRightsAttributes {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([key, raw]) => {
    const group = RIGHTS_GROUPS.find((group) => group.key === key);
    if (!group || !raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    const values = raw as Record<string, unknown>;
    if (!group.options.some((option) => option.value === values.type)) return false;
    const fields = Object.entries(values).every(([key, value]) => {
      if (key === 'type') return true;
      const field = allowedRightsFields(group, values).find((field) => field.key === key);
      if (!field) return false;
      if (field.kind === 'checkbox') return typeof value === 'boolean';
      if (typeof value !== 'string') return false;
      if (field.kind === 'select')
        return (
          (field.key !== 'trigger' || value !== 'not_recorded') &&
          field.options!.some((option) => option.value === value)
        );
      if (field.kind === 'decimal') return DECIMAL.test(value) && (!field.positive || /[1-9]/.test(value));
      if (field.key === 'currency' && !/^[A-Z]{3}$/.test(value)) return false;
      return field.kind === 'conditions'
        ? Array.from(value).length <= FIELD_LIMITS.CLASS_RIGHTS_CONDITIONS
        : value.length <= FIELD_LIMITS.NAME;
    });
    if (!fields) return false;
    const has = (key: string) => Object.prototype.hasOwnProperty.call(values, key);
    const recorded = (key: string) => typeof values[key] === 'string' && !!values[key].trim();
    if (has('ratio') && !recorded('targetClass')) return false;
    const measure = ['rate', 'amount', 'multiple'].some(has);
    if (measure && !recorded('basis')) return false;
    if (has('basis') && !measure) return false;
    if (has('amount') !== has('currency')) return false;
    if ((has('rate') || has('multiple')) && has('amount')) return false;
    if (values.participation === 'capped' && !recorded('cap')) return false;
    if (has('cap') && values.participation !== 'capped') return false;
    return true;
  });
}

export function structuredRightsRows(attributes: ClassRightsAttributes) {
  return RIGHTS_GROUPS.map((group) => {
    const values = rightsGroupValues(attributes, group.key);
    const parts = [group.options.find((option) => option.value === values.type)?.label ?? 'Not recorded'];
    if (group.key === 'voting' && ['general', 'conditional'].includes(String(values.type)) && !values.votesPerShare)
      parts.push('Poll weight not recorded');
    for (const field of group.fields) {
      if (field.kind === 'conditions') continue;
      const value = values[field.key];
      if (value === undefined || value === '' || value === 'not_recorded') continue;
      if (field.kind === 'checkbox') {
        if (value) parts.push(`${field.label} required`);
      } else if (field.kind === 'select') {
        parts.push(
          `${field.label}: ${field.options!.find((option) => option.value === value)?.label ?? 'Not recorded'}`,
        );
      } else {
        parts.push(`${field.label}: ${String(value)}`);
      }
    }
    return { label: group.label, value: parts.join(' · ') };
  });
}
