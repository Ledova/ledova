import { Text, View } from 'react-native';
import {
  classRightsTerms,
  formatDate,
  formatDateTime,
  structuredRightsRows,
  type ClassRightsRevision,
} from '@ledova/shared';
import { Action, Actions, Fact, Rows } from '../../components/Ledger';
import type { Rights } from './ClassRightsShared';
import { useLedgerStyles } from './useLedgerStyles';

export function RightsSummary({ revision, rights }: { revision: ClassRightsRevision; rights?: Rights }) {
  const look = useLedgerStyles();
  const structured = Object.keys(revision.attributes).length > 0;
  const terms = classRightsTerms(revision.attributes, revision.summary);
  return (
    <View style={look.summary}>
      {structured && (
        <Rows>
          {structuredRightsRows(revision.attributes).map((row) => (
            <Fact key={row.label} label={row.label} inline>
              {row.value}
            </Fact>
          ))}
        </Rows>
      )}
      {!!terms && (
        <View style={look.terms}>
          <Text accessibilityRole="header" style={look.title}>
            Additional terms
          </Text>
          <Text style={look.text}>{terms}</Text>
        </View>
      )}
      {!structured && !terms && <Text style={look.muted}>No rights recorded.</Text>}
      {!!revision.effectiveDate && (
        <Rows>
          <Fact label="Effective date" inline>
            {formatDate(revision.effectiveDate)}
          </Fact>
        </Rows>
      )}
      {!!revision.documentReference && (
        <Rows>
          <Fact label="Earlier source note">{revision.documentReference}</Fact>
        </Rows>
      )}
      {revision.documents.length > 0 && (
        <View style={look.list}>
          <Text accessibilityRole="header" style={look.title}>
            Documents
          </Text>
          <Rows>
            {revision.documents.map((document) => {
              const label =
                rights?.downloading === `${revision.uuid}/${document.evidence}` ? 'Downloading…' : 'Download';
              return (
                <View key={document.evidence} style={look.row}>
                  <Text style={look.text}>{document.name}</Text>
                  {rights && (
                    <Actions>
                      <Action
                        label={label}
                        accessibilityLabel={`${label} (${document.name})`}
                        disabled={rights.busy}
                        onPress={() => void rights.download(revision, document)}
                      />
                    </Actions>
                  )}
                </View>
              );
            })}
          </Rows>
        </View>
      )}
      <Text style={look.small}>
        Recorded by {revision.recordedByName || 'Company administrator'} · {formatDateTime(revision.createdAt)}
      </Text>
    </View>
  );
}
