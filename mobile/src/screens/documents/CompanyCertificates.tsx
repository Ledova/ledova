import { useCallback, useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Keyboard, RefreshControl, Text, View } from 'react-native';
import {
  CERTIFICATE_NONE_DUE,
  CERTIFICATE_STATUSES,
  SUPPORTING_DOCUMENTS,
  certificateFacts,
  emptyCompanyCertificates,
  certificateStatus,
  isCertificateEntry,
  shareChange,
  useCompanyCertificates,
  type CertificateFilterValues,
  type CompanyShareTokenListItem,
  type OrderSubmissionOwner,
  type RegisterEntry,
  type TokenHoldersResponse,
} from '@ledova/shared';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, FormActions, LinkRow, LoadError, LoadMore, Loading, Rows, Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { Field } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { useAppTheme } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { DocumentClass } from './DocumentClass';
import { ClassCertificate } from './ClassCertificate';
import { useDocumentStyles } from './useDocumentStyles';

type CertificateClass = Pick<CompanyShareTokenListItem, 'uuid' | 'name' | 'symbol'>;
type Source = {
  owner: OrderSubmissionOwner;
  register: TokenHoldersResponse;
  entries: RegisterEntry[];
  guard: () => void;
  sourceReady: boolean;
  readReady: boolean;
  more: { hasMore: boolean; failed: boolean; loading: boolean; onLoad: () => unknown };
};

const UNFILTERED: CertificateFilterValues = { search: '', status: 'all' };

export function CompanyCertificates({
  owner,
  currentOwner,
  company,
  chosen,
  onChoose,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  company: string;
  chosen: string | null;
  onChoose: (token: string) => void;
}) {
  const theme = useAppTheme();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const styles = useCompanyStyles();
  const [filters, setFilters] = useState(UNFILTERED);
  const [editing, setEditing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const source = useCompanyCertificates(owner, currentOwner, company, chosen, filters, orderSubmissionSession);
  const selected = source.options.find((item) => item.uuid === source.token);
  const retry = () => source.retry().catch(() => undefined);
  return (
    <Page
      testID="certificates-scroll"
      title="Certificates"
      titleAction={
        source.sourceReady && selected ? (
          <CertificateFilters key={selected.uuid} applied={filters} disabled={editing} onApply={setFilters} />
        ) : undefined
      }
      refreshControl={
        <RefreshControl
          testID="certificates-refresh"
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (refreshing || editing) return;
            setRefreshing(true);
            void retry().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Section title="Certificate records">
        <DocumentClass classes={source.options} selected={selected?.uuid} disabled={editing} onChoose={onChoose} />
        {source.hasError ? (
          <LoadError retry={retry} busy={source.isRefreshing}>
            Certificate records could not be loaded.
          </LoadError>
        ) : source.unauthorised ? (
          <Text style={styles.muted}>
            A current company register appointment is required to read certificate records.
          </Text>
        ) : !source.sourceReady ? (
          <Loading>Loading certificate records…</Loading>
        ) : chosen && !selected ? (
          <Text style={styles.muted}>This share class is unavailable for the selected company.</Text>
        ) : !selected && source.options.length > 1 ? null : selected && !source.ready ? (
          <Loading>Loading certificate records…</Loading>
        ) : (
          <CertificateRecords
            key={JSON.stringify([company, selected?.uuid, filters])}
            onEditingChange={setEditing}
            selectedClass={selected}
            filters={filters}
            source={
              source.register && selected
                ? {
                    owner,
                    register: source.register,
                    entries: source.entries,
                    guard: source.guard,
                    sourceReady: source.ready && !source.more.failed && !source.more.loading,
                    readReady: source.ready,
                    more: source.more,
                  }
                : undefined
            }
          />
        )}
      </Section>
      {source.sourceReady && !source.hasError && !editing && (
        <Section title="Supporting documents">
          <Rows>
            {SUPPORTING_DOCUMENTS.map(({ route, label, detail }) => (
              <LinkRow key={route} label={label} onPress={() => navigation.navigate(route)}>
                <Text style={styles.muted}>{detail}</Text>
              </LinkRow>
            ))}
          </Rows>
        </Section>
      )}
    </Page>
  );
}

function CertificateRecords({
  selectedClass,
  onEditingChange,
  source,
  filters,
}: {
  selectedClass?: CertificateClass;
  onEditingChange: (open: boolean) => void;
  source?: Source;
  filters: CertificateFilterValues;
}) {
  const look = useDocumentStyles();
  const [editing, setEditing] = useState<string | null>(null);
  const editingChange = useCallback(
    (uuid: string, open: boolean) => {
      setEditing((current) => (open ? uuid : current === uuid ? null : current));
      onEditingChange(open);
    },
    [onEditingChange],
  );
  const records = (source?.entries ?? [])
    .filter(isCertificateEntry)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const filtered = !!filters.search || filters.status !== 'all';
  return (
    <>
      {records.length === 0 && (
        <Text accessibilityLiveRegion="polite" style={look.muted}>
          {emptyCompanyCertificates(selectedClass?.symbol, filtered, !!source?.more.hasMore || !!source?.more.failed)}
        </Text>
      )}
      {source && records.length > 0 && (
        <View>
          {records.map((entry, index) => {
            const facts = certificateFacts(entry, selectedClass?.symbol);
            return (
              <View
                key={`${selectedClass?.uuid}/${entry.uuid}`}
                style={[
                  look.record,
                  index > 0 && !editing && look.divided,
                  !!editing && editing !== entry.uuid && look.hidden,
                ]}
              >
                <View style={look.change}>
                  {entry.changes.map((change) => (
                    <View key={change.member} style={look.line}>
                      <Text style={look.name}>{change.name ?? 'Shareholder'}</Text>
                      <Text style={look.shares}>
                        {shareChange(change.shares)} {selectedClass?.symbol} shares
                      </Text>
                    </View>
                  ))}
                  <Text style={look.small}>{`${facts.entry} · ${facts.dates}`}</Text>
                </View>
                {certificateStatus(entry) === 'reversed' && (
                  <Text style={look.small}>Certificate: {CERTIFICATE_NONE_DUE}</Text>
                )}
                <ClassCertificate
                  sourceKey={`${source.owner.userUuid}/${source.owner.ownerAccountUuid}`}
                  register={source.register}
                  entry={entry}
                  guard={source.guard}
                  sourceReady={source.sourceReady}
                  onEditingChange={editingChange}
                />
              </View>
            );
          })}
        </View>
      )}
      {source && !editing && <LoadMore noun="register entries" {...source.more} disabled={!source.readReady} />}
    </>
  );
}

function CertificateFilters({
  applied,
  disabled,
  onApply,
}: {
  applied: CertificateFilterValues;
  disabled: boolean;
  onApply: (values: CertificateFilterValues) => void;
}) {
  const [draft, setDraft] = useState(applied);
  const update = (values: CertificateFilterValues, close: () => void) => {
    if (disabled) return;
    const next = { ...values, search: values.search.trim() };
    setDraft(next);
    Keyboard.dismiss();
    close();
    onApply(next);
  };
  return (
    <FilterPopover active={!!applied.search || applied.status !== 'all'}>
      {(close) => (
        <>
          <Field
            label="Shareholder"
            value={draft.search}
            maxLength={100}
            editable={!disabled}
            autoCorrect={false}
            clearable
            onChange={(search) => setDraft({ ...draft, search })}
          />
          <SelectField
            label="Certificate status"
            value={draft.status}
            options={CERTIFICATE_STATUSES.map(([value, label]) => ({ value, label }))}
            disabled={disabled}
            onChange={(status) => setDraft({ ...draft, status })}
          />
          <FormActions>
            <Action
              label="Clear"
              accessibilityLabel="Clear (certificate filters)"
              disabled={disabled}
              onPress={() => update(UNFILTERED, close)}
            />
            <Action
              label="Apply"
              accessibilityLabel="Apply (certificate filters)"
              primary
              disabled={disabled}
              onPress={() => update(draft, close)}
            />
          </FormActions>
        </>
      )}
    </FilterPopover>
  );
}
