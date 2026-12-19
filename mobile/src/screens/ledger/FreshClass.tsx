import { Fragment, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_CLASS_TYPES,
  useNewShareClass,
  useNewClassRights,
  useStartedClasses,
  type Company,
  type CompanyShareTokenListItem,
  type OrderSubmissionOwner,
  type RegisterSteps,
  type RegisterTransferMember,
} from '@ledova/shared';
import { Choices, Field } from '../../components/Field';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { RightsSummary } from './ClassRightsSummary';
import { useLinkStyle, type Flow } from './ClassSetupShared';
import { ImportForm } from './ImportForm';
import { NewClassRights, NewClassRightsAction } from './NewClassRights';
import { useLedgerStyles } from './useLedgerStyles';

export function FreshClass({
  owner,
  guard,
  checkCurrent,
  company,
  classes,
  companyMembers,
  steps,
  ready,
  visible,
  onHeldChange,
  onRightsHeldChange,
  onConflict,
  onContinue,
  openingMember,
  onCancel,
  onFinished,
  administrator,
}: Flow & {
  owner: OrderSubmissionOwner;
  guard: () => void;
  checkCurrent: () => void;
  company: Pick<Company, 'uuid' | 'name'>;
  classes: CompanyShareTokenListItem[];
  companyMembers: RegisterTransferMember[];
  steps: RegisterSteps;
  ready: boolean;
  visible: boolean;
  onHeldChange: (held: boolean) => void;
  onRightsHeldChange: (held: boolean) => void;
  onConflict: () => void;
  onContinue: (token: string) => void;
  administrator?: string;
}) {
  const look = useLedgerStyles();
  const link = useLinkStyle();
  const started = useStartedClasses(owner, guard, company.uuid, classes, ready, orderSubmissionSession);
  const fresh = useNewShareClass({
    guard,
    checkCurrent,
    company,
    classes,
    started,
    ready,
    session: orderSubmissionSession,
  });
  const [openingHeld, setOpeningHeld] = useState(false);
  const rights = useNewClassRights({
    owner,
    company: company.uuid,
    check: fresh.check,
    resolveRegister: fresh.resolveRegister,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const rightsHeld = !!rights.editor || rights.pending || rights.busy;
  usePreventRemove(rights.busy || rights.pending, () => {});
  useEffect(() => {
    onHeldChange(openingHeld || rightsHeld);
    onRightsHeldChange(rightsHeld);
    return () => {
      onHeldChange(false);
      onRightsHeldChange(false);
    };
  }, [openingHeld, rightsHeld, onHeldChange, onRightsHeldChange]);
  return (
    <ImportForm
      openingMember={openingMember}
      fromShareholders={!!openingMember}
      owner={owner}
      guard={guard}
      newEffectGuard={fresh.check}
      company={company.uuid}
      shareClass={{
        name: fresh.name,
        symbol: fresh.symbol,
        type: REGISTER_CLASS_TYPES.find(([type]) => type === fresh.tokenType)?.[1],
      }}
      companyMembers={companyMembers}
      appointment={steps.prepare!}
      steps={steps}
      blocked={!ready || rightsHeld}
      visible={visible}
      onConflict={onConflict}
      onHeldChange={setOpeningHeld}
      resolveRegister={fresh.resolveRegister}
      emptyOpeningAllowed
      classProblems={fresh.problems}
      classContent={<NewClassRights rights={rights} problems={fresh.problems} classLocked={fresh.classLocked} />}
      rightsActions={<NewClassRightsAction rights={rights} administrator={administrator} blocked={openingHeld} />}
      classContentHeld={rightsHeld}
      classReview={
        <View style={look.summary}>
          <Text accessibilityRole="header" style={look.title}>
            Class rights
          </Text>
          {rights.saved ? (
            <RightsSummary revision={rights.saved} />
          ) : (
            <Text style={look.muted}>No rights recorded.</Text>
          )}
        </View>
      }
      onCancel={onCancel}
      onFinished={onFinished}
      classFields={
        <View style={look.fields}>
          {started.length > 0 && !fresh.classLocked && (
            <Text style={look.muted}>
              Continue a class you started:{' '}
              {started.map((token, index) => (
                <Fragment key={token.uuid}>
                  {index > 0 && ', '}
                  <Text accessibilityRole="link" style={link} onPress={() => onContinue(token.uuid)}>
                    {token.name} · {token.symbol}
                  </Text>
                </Fragment>
              ))}
              .
            </Text>
          )}
          <Choices
            legend="Start with"
            options={fresh.choices}
            value={fresh.choice}
            disabled={fresh.classLocked || !ready}
            onChange={fresh.choose}
          />
          {fresh.choice === 'custom' && (
            <>
              <Field
                label="Class name"
                value={fresh.name}
                maxLength={FIELD_LIMITS.CLASS_NAME}
                editable={!fresh.classLocked && ready}
                onChange={fresh.setName}
              />
              <Field
                label="Class code"
                value={fresh.symbol}
                maxLength={FIELD_LIMITS.CLASS_CODE}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!fresh.classLocked && ready}
                onChange={(symbol) => fresh.setSymbol(symbol.toUpperCase())}
              />
              <Choices
                legend="Class type"
                options={REGISTER_CLASS_TYPES}
                value={fresh.tokenType}
                disabled={fresh.classLocked || !ready}
                onChange={fresh.setTokenType}
              />
            </>
          )}
        </View>
      }
    />
  );
}
