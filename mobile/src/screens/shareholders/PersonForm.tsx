import { Keyboard } from 'react-native';
import { FIELD_LIMITS, useErrorSummary, usePersonRegistration } from '@ledova/shared';
import { Action, ErrorText, FormActions, Section } from '../../components/Ledger';
import { Field } from '../../components/Field';

export function PersonForm({ person }: { person: ReturnType<typeof usePersonRegistration> }) {
  const checks = useErrorSummary(person.problems);
  const locked = person.busy || person.held || !person.canPrepare;
  return (
    <Section title="Add person" subtitle="Save their details first. You can issue or transfer shares separately.">
      <Field
        label="Name"
        value={person.name}
        maxLength={FIELD_LIMITS.NAME}
        editable={!locked}
        autoFocus
        error={checks.field('name').error}
        onChange={person.setName}
      />
      <Field
        label="Residential address"
        value={person.address}
        maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
        multiline
        editable={!locked}
        error={checks.field('address').error}
        onChange={person.setAddress}
      />
      {!!person.error && <ErrorText>{person.error}</ErrorText>}
      <FormActions>
        <Action
          label="Cancel"
          disabled={person.busy || person.held}
          onPress={() => {
            Keyboard.dismiss();
            person.close();
          }}
        />
        <Action
          primary
          label={person.busy ? 'Saving…' : person.held ? 'Retry original save' : 'Add'}
          accessibilityLabel={person.busy || person.held ? undefined : 'Add person'}
          disabled={person.busy || (!person.held && (!person.canPrepare || !person.peopleReady))}
          onPress={() => {
            if (!person.held && !checks.check()) return;
            Keyboard.dismiss();
            void person.save();
          }}
        />
      </FormActions>
    </Section>
  );
}
