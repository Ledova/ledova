import { useContext, useEffect, useRef, useState } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  classFacts,
  ownershipColorIndex,
  shareCount,
  useClassDeletion,
  type CompanyShareTokenListItem,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { Checkbox } from '../../components/Field';
import { Action, Actions, Outcome, Rows, Section } from '../../components/Ledger';
import { PageScroll } from '../../components/Page';
import { CustomModal } from '../../components/modal';
import { ShareClassRow } from '../../components/ShareClassRow';
import { useAppTheme } from '../../contexts';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useLedgerStyles } from './useLedgerStyles';

export function ShareClasses({
  owner,
  company,
  classes,
  registers,
  guard,
  available,
  ready,
  canAdd,
  notice,
  onNoticeClear,
  onHeldChange,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  classes: CompanyShareTokenListItem[];
  registers: TokenHoldersResponse[];
  guard: () => void;
  available: boolean;
  ready: boolean;
  canAdd: boolean;
  notice?: string;
  onNoticeClear: () => void;
  onHeldChange: (held: boolean) => void;
}) {
  const look = useLedgerStyles();
  const reveal = useContext(PageScroll);
  const top = useRef<ViewInstance>(null);
  const theme = useAppTheme();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const listed = classes.filter((row) => row.companyUuid === company);
  const hasControls = listed.some((row) => row.canDelete);
  const selecting = hasControls && selected !== null;
  const chosen = selected ? listed.filter(({ uuid }) => selected.has(uuid)) : [];
  const deletableCount = chosen.filter((row) => row.canDelete).length;
  const deletion = useClassDeletion({
    owner,
    company,
    classes,
    guard,
    available,
    onHeldChange,
    session: orderSubmissionSession,
  });
  const operation = deletion.removal;
  const { dismiss } = deletion;
  const focused = useIsFocused();
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (wasFocused.current && !focused) {
      dismiss();
      setSelected(null);
      onNoticeClear();
    }
    wasFocused.current = focused;
  }, [focused, dismiss, onNoticeClear]);
  const outcome = deletion.outcome || notice;
  const locked = !!operation || !available || !ready;
  const close = async () => {
    if ((await deletion.close()) && operation?.finished) setSelected(null);
  };
  return (
    <>
      <View ref={top} style={[look.stack, !ready && look.hidden]}>
        <Section title="Share classes">
          {!!outcome && <Outcome>{outcome}</Outcome>}
          {registers.length === 0 ? (
            <Text style={look.muted}>No share classes yet.</Text>
          ) : (
            <Rows>
              {selecting && listed.length > 1 && (
                <Checkbox
                  label={`Select all, ${chosen.length} selected`}
                  checked={chosen.length === listed.length}
                  indeterminate={chosen.length > 0 && chosen.length < listed.length}
                  disabled={locked}
                  error={null}
                  hitSlop={0}
                  onChange={(checked) => setSelected(new Set(checked ? listed.map(({ uuid }) => uuid) : []))}
                >
                  <View style={[look.line, look.fill]}>
                    <Text style={look.text}>Select all</Text>
                    <Text accessibilityLiveRegion="polite" style={look.small}>
                      {chosen.length} selected
                    </Text>
                  </View>
                </Checkbox>
              )}
              {registers.map((register) => {
                const { uuid, name } = register.token;
                const reason = listed.find((row) => row.uuid === uuid)?.deletionBlockedReason;
                const issued =
                  register.issuedSupply === null
                    ? 'issued shares not recorded'
                    : shareCount(register.issuedSupply, 'issued');
                const facts = classFacts(register, canAdd);
                return (
                  <ShareClassRow
                    key={uuid}
                    name={name}
                    shares={register.issuedSupply}
                    detail={[facts, reason].filter(Boolean).join('\n')}
                    color={theme.colors.chart[ownershipColorIndex(listed, uuid)]}
                    accessibilityLabel={[selecting ? `Select ${name}` : name, issued, facts, reason]
                      .filter(Boolean)
                      .join(', ')}
                    checked={selecting ? selected.has(uuid) : undefined}
                    disabled={locked}
                    onPress={() => {
                      if (!selecting) return navigation.navigate('ShareClass', { company, token: uuid });
                      setSelected((current) => {
                        const next = new Set(current);
                        if (next.has(uuid)) next.delete(uuid);
                        else next.add(uuid);
                        return next;
                      });
                    }}
                  />
                );
              })}
            </Rows>
          )}
        </Section>
        {(hasControls || canAdd) && (
          <Actions>
            {hasControls && (
              <Action
                label={selecting ? 'Cancel' : 'Select'}
                accessibilityLabel={selecting ? 'Cancel selection' : 'Select share classes'}
                disabled={locked}
                onPress={() => {
                  if (!selecting) reveal(top.current);
                  setSelected(selecting ? null : new Set());
                }}
              />
            )}
            {selecting && deletableCount > 0 && (
              <Action
                label={`Review deletion (${deletableCount})`}
                disabled={locked}
                onPress={() => {
                  onNoticeClear();
                  deletion.open(selected);
                }}
              />
            )}
            {!selecting && canAdd && (
              <Action
                primary
                label="Add"
                accessibilityLabel="Add share class"
                disabled={locked}
                onPress={() => navigation.navigate('RegisterSetup', { company })}
              />
            )}
          </Actions>
        )}
      </View>
      {!operation && !!deletion.error && (
        <Text accessibilityRole="alert" style={look.smallError}>
          {deletion.error}
        </Text>
      )}
      <CustomModal
        visible={!!operation}
        title={`Delete ${operation?.targets.length ?? 0} ${operation?.targets.length === 1 ? 'share class' : 'share classes'}?`}
        onClose={() => void close()}
        busy={deletion.busy || !!operation?.pending}
        cancelLabel={operation?.finished ? 'Close' : 'Cancel'}
        actions={
          operation && !operation.finished ? (
            <Action
              label={
                deletion.busy
                  ? operation.pending
                    ? 'Checking…'
                    : 'Deleting…'
                  : operation.pending
                    ? operation.retry
                      ? 'Retry original deletion'
                      : 'Check original deletion'
                    : 'Delete'
              }
              destructive
              disabled={!available || deletion.busy}
              onPress={() => void (operation.pending ? deletion.recover() : deletion.execute())}
            />
          ) : null
        }
      >
        {operation && (
          <>
            <Text style={look.muted}>
              {operation.targets.length === 1
                ? 'This deletes the class and all its records for everyone. This can’t be undone.'
                : 'This deletes these classes and all their records for everyone. This can’t be undone.'}
            </Text>
            <View style={look.list}>
              {operation.targets.map((target, index) => (
                <Text key={target.uuid} style={look.text}>
                  {target.name} · {target.symbol}
                  {index < operation.next ? ' — deleted' : ''}
                </Text>
              ))}
            </View>
            {operation.kept.length > 0 && (
              <View style={look.list}>
                <Text accessibilityRole="header" style={look.title}>
                  Will be kept
                </Text>
                {operation.kept.map((target) => (
                  <View key={target.uuid} style={look.terms}>
                    <Text style={look.text}>
                      {target.name} · {target.symbol}
                    </Text>
                    <Text style={look.small}>{target.deletionBlockedReason ?? 'This class cannot be deleted.'}</Text>
                  </View>
                ))}
              </View>
            )}
            {(operation.finished || operation.pending) && (
              <Text accessibilityRole="summary" style={look.muted}>
                {operation.next} deleted · {operation.targets.length - operation.next} not confirmed
              </Text>
            )}
            {!!deletion.error && (
              <Text accessibilityRole="alert" style={look.smallError}>
                {deletion.error}
              </Text>
            )}
          </>
        )}
      </CustomModal>
    </>
  );
}
