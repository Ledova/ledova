import { useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_GRANT_COPY as GRANT_COPY,
  REGISTER_GRANT_STEPS as GRANT_STEPS,
  formatDate,
  shareCount,
  useGrantPreparation,
  type GrantDocumentKind,
  type GrantPreparationOptions,
} from '@ledova/shared';
import { Action, Fact, FormActions, MoreToggle, Rows } from '../../components/Ledger';
import { PersonSelect } from '../../components/PersonSelect';
import { Checkbox, Field, FileField } from '../../components/Field';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { FormNote, FormSteps, useStepFields } from './FormSteps';
import { useLedgerStyles } from './useLedgerStyles';

const GRANT_DOCUMENTS: Record<GrantDocumentKind, string> = {
  authority: GRANT_COPY.AUTHORITY_DOCUMENT,
  terms: GRANT_COPY.TERMS_DOCUMENT,
  acceptance: GRANT_COPY.ACCEPTANCE_DOCUMENT,
};

export function GrantForm({
  classLabel,
  onMemberChange,
  onEdit,
  onCancel,
  visible,
  ...options
}: Omit<GrantPreparationOptions, 'newKey' | 'session' | 'visible'> & {
  onCancel: () => void;
  visible: boolean;
  classLabel: string;
  onMemberChange: (member: string) => void;
  onEdit: () => void;
}) {
  const look = useLedgerStyles();
  const { award, people, blocked, canPrepare = true } = options;
  const model = useGrantPreparation({ ...options, newKey: randomUUID, session: orderSubmissionSession })!;
  const change = (update: (value: string) => void) => (value: string) => {
    onEdit();
    update(value);
  };
  const { checks, step } = model;
  const validation = useStepFields(checks);
  const [awardDetails, setAwardDetails] = useState(false);
  const locked = model.busy || blocked || model.held || !canPrepare;
  usePreventRemove(model.busy || model.held, () => {});
  const detailsError = !!checks.field('termsOn').error || !!checks.field('terms').error;
  const detailsOpen = awardDetails || detailsError;
  const document = (kind: GrantDocumentKind) => (
    <FileField
      label={GRANT_DOCUMENTS[kind]}
      value={model.files[kind]}
      disabled={locked}
      {...validation(`${kind}Document`)}
      onFile={(file) => model.setFiles((current) => ({ ...current, [kind]: file ?? undefined }))}
    />
  );
  return (
    <View style={[look.form, !visible && look.hidden]}>
      <FormSteps label="Non-paid issue steps" steps={GRANT_STEPS} current={step} />
      <View style={[look.fields, step !== 'person' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Person and shares
        </Text>
        {award ? (
          <View style={look.terms}>
            <Text style={look.name}>{model.recipientName}</Text>
            <Text style={look.muted}>{shareCount(award.availableShares, 'vested')} available to issue</Text>
          </View>
        ) : (
          <PersonSelect
            label="Issue to"
            people={people.filter((row) => row.particularsRetained)}
            value={model.member}
            {...validation('member')}
            onChange={onMemberChange}
            allowNew
            disabled={locked}
          />
        )}
        {!award && model.member === 'new' && (
          <>
            <Field
              label="Name"
              value={model.name}
              maxLength={FIELD_LIMITS.NAME}
              editable={!locked}
              {...validation('name')}
              onChange={change(model.setName)}
            />
            <Field
              label="Residential address"
              value={model.address}
              maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
              multiline
              editable={!locked}
              {...validation('address')}
              onChange={change(model.setAddress)}
            />
          </>
        )}
        <Field
          label={GRANT_COPY.SHARES}
          value={model.shares}
          keyboardType="number-pad"
          maxLength={FIELD_LIMITS.REGISTER_SHARES}
          editable={!locked}
          {...validation('shares')}
          onChange={change((shares) => model.setShares(shares.trim()))}
        />
        <Field
          label={GRANT_COPY.COMPANY_EVENT_ON}
          value={model.companyEventOn}
          date
          editable={!locked}
          {...validation('companyEventOn')}
          onChange={change(model.setCompanyEventOn)}
        />
      </View>
      <View style={[look.fields, step !== 'terms' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Terms and acceptance
        </Text>
        {award ? (
          <>
            <MoreToggle
              open={detailsOpen}
              onToggle={() => {
                if (!detailsError) setAwardDetails((current) => !current);
              }}
            >
              {detailsOpen ? 'Hide award record details' : 'Show award record details'}
            </MoreToggle>
            <View style={[look.fields, !detailsOpen && look.hidden]}>
              <Text style={look.muted}>{model.recipientAddress}</Text>
              <Field
                label={GRANT_COPY.TERMS_ON}
                value={model.retainedDate}
                editable={false}
                {...validation('termsOn')}
                onChange={() => undefined}
              />
              <Field
                label={GRANT_COPY.TERMS}
                value={model.retainedSummary}
                multiline
                rows={3}
                editable={false}
                {...validation('terms')}
                onChange={() => undefined}
              />
            </View>
          </>
        ) : (
          <>
            <Field
              label={GRANT_COPY.TERMS_ON}
              value={model.retainedDate}
              date
              editable={!locked}
              {...validation('termsOn')}
              onChange={model.setTermsOn}
            />
            <Field
              label={GRANT_COPY.TERMS}
              value={model.terms}
              multiline
              rows={3}
              maxLength={FIELD_LIMITS.TERMS}
              editable={!locked}
              {...validation('terms')}
              onChange={model.setTerms}
            />
            {document('terms')}
          </>
        )}
        <Checkbox
          label={GRANT_COPY.ACCEPTANCE_REQUIRED}
          checked={model.acceptanceRequired}
          disabled={locked}
          error={null}
          onChange={model.setAcceptanceRequired}
        />
        {model.documentKinds.includes('acceptance') && document('acceptance')}
      </View>
      <View style={[look.fields, step !== 'review' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Issue summary
        </Text>
        <Rows>
          <Fact inline label="Issue to">
            {model.recipientName ?? ''}
          </Fact>
          <Fact inline label="Share class">
            {classLabel}
          </Fact>
          <Fact inline label="Shares">
            {shareCount(model.shares)}
          </Fact>
          <Fact inline label={GRANT_COPY.COMPANY_EVENT_ON}>
            {formatDate(model.companyEventOn)}
          </Fact>
          <Fact inline label={GRANT_COPY.TERMS_ON}>
            {formatDate(model.retainedDate)}
          </Fact>
          <Fact inline label="Agreement">
            {award ? 'Retained award agreement' : (model.files.terms?.name ?? '')}
          </Fact>
          {model.acceptanceRequired && (
            <Fact inline label="Acceptance">
              {model.files.acceptance?.name ?? ''}
            </Fact>
          )}
        </Rows>
        <Text accessibilityRole="header" style={look.heading}>
          Company authority
        </Text>
        <Field
          label={GRANT_COPY.DIRECTOR}
          value={model.approvingDirector}
          maxLength={FIELD_LIMITS.DIRECTOR}
          editable={!locked}
          {...validation('director')}
          onChange={model.setApprovingDirector}
        />
        <Field
          label={GRANT_COPY.AUTHORITY_REFERENCE}
          value={model.authorityReference}
          maxLength={FIELD_LIMITS.REFERENCE}
          editable={!locked}
          {...validation('reference')}
          onChange={model.setAuthorityReference}
        />
        <Field
          label={GRANT_COPY.REASON}
          value={model.reason}
          multiline
          rows={3}
          maxLength={FIELD_LIMITS.REASON}
          editable={!locked}
          {...validation('reason')}
          onChange={model.setReason}
        />
        {document('authority')}
      </View>
      <FormNote
        error={model.error}
        note={
          model.held
            ? 'Recover the original preparation before starting another. Preparation creates no issued shares.'
            : undefined
        }
      />
      <FormActions>
        {step !== 'person' && (
          <Action
            label="Back"
            disabled={locked}
            onPress={() => {
              Keyboard.dismiss();
              model.back();
            }}
          />
        )}
        <Action
          label="Cancel"
          accessibilityLabel="Cancel (non-paid issue)"
          disabled={model.busy || model.held}
          onPress={() => {
            Keyboard.dismiss();
            onCancel();
          }}
        />
        <Action
          primary
          label={
            model.busy
              ? 'Preparing grant…'
              : model.held
                ? 'Recover preparation'
                : step !== 'review'
                  ? 'Continue'
                  : award
                    ? 'Prepare issue'
                    : GRANT_COPY.SUBMIT
          }
          accessibilityLabel={!model.busy && model.held ? 'Recover preparation (original grant)' : undefined}
          disabled={blocked || (!model.held && !canPrepare)}
          onPress={() => {
            Keyboard.dismiss();
            model.advance();
          }}
        />
      </FormActions>
    </View>
  );
}
