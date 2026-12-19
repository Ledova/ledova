import { View } from 'react-native';
import {
  FIELD_LIMITS,
  RIGHTS_GROUPS,
  preferenceMeasure,
  rightsGroupEditor,
  visibleRightsFields,
  type StructuredRightsFieldsProps,
} from '@ledova/shared';
import { Checkbox, Field } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { useLedgerStyles } from './useLedgerStyles';

export function StructuredRightsFields({ attributes, onChange, disabled, field }: StructuredRightsFieldsProps) {
  const look = useLedgerStyles();
  return (
    <View style={look.groups}>
      {RIGHTS_GROUPS.map((group) => {
        const { values, change, setType, setMeasure, select } = rightsGroupEditor(attributes, group.key, onChange);
        return (
          <View key={group.key} accessibilityLabel={`${group.label} rights`} style={look.summary}>
            <SelectField
              label={group.label}
              options={group.options}
              value={String(values.type ?? 'not_recorded')}
              disabled={disabled}
              onChange={setType}
            />
            {group.measure && values.type === 'preferential' && (
              <SelectField
                label={group.measure.label}
                options={group.measure.options}
                value={preferenceMeasure(group, values)}
                disabled={disabled}
                onChange={setMeasure}
              />
            )}
            {visibleRightsFields(group, values).map((definition) => {
              const check = field(`${group.key}.${definition.key}`);
              const value = values[definition.key];
              if (definition.kind === 'checkbox')
                return (
                  <Checkbox
                    key={definition.key}
                    label={definition.label}
                    checked={value === true}
                    disabled={disabled}
                    error={check.error}
                    onChange={(checked) => change(definition.key, checked ? true : undefined)}
                  />
                );
              if (definition.kind === 'select')
                return (
                  <SelectField
                    key={definition.key}
                    label={definition.label}
                    options={definition.options!}
                    value={String(value ?? 'not_recorded')}
                    disabled={disabled}
                    error={check.error}
                    onChange={(selected) => select(definition.key, selected)}
                  />
                );
              return (
                <Field
                  key={definition.key}
                  label={definition.label}
                  hint={definition.hint}
                  value={String(value ?? '')}
                  keyboardType={definition.kind === 'decimal' ? 'decimal-pad' : undefined}
                  maxLength={
                    definition.key === 'currency'
                      ? 3
                      : definition.kind === 'decimal'
                        ? FIELD_LIMITS.CLASS_RIGHTS_DECIMAL
                        : FIELD_LIMITS.NAME
                  }
                  editable={!disabled}
                  error={check.error}
                  onChange={(text) => change(definition.key, definition.key === 'currency' ? text.toUpperCase() : text)}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
