import { Text, View } from 'react-native';
import { rightsDetailsRecorded } from '@ledova/shared';
import {
  ErrorText,
  FormActions,
  LoadError,
  LoadMore,
  Loading,
  Outcome,
  Rows,
  Section,
  ShowMore,
} from '../../components/Ledger';
import { ClassRightsEditAction } from './ClassRightsEditAction';
import { RightsEditor } from './ClassRightsEditor';
import type { Rights } from './ClassRightsShared';
import { RightsSummary } from './ClassRightsSummary';
import { useLedgerStyles } from './useLedgerStyles';

export function ClassRights({
  rights,
  embedded = false,
  blocked = false,
}: {
  rights: Rights;
  embedded?: boolean;
  blocked?: boolean;
}) {
  const look = useLedgerStyles();
  if (!rights.tokenReady) return null;
  const { query } = rights;
  const content = (
    <>
      {rights.hasError ? (
        <LoadError retry={rights.retry} busy={rights.isRefreshing}>
          The class rights could not be loaded. They may be unavailable to this account.
        </LoadError>
      ) : !rights.ready ? (
        <Loading>Loading class rights…</Loading>
      ) : (
        <>
          <Text style={look.muted}>Company-recorded terms. The governing documents determine the rights.</Text>
          {rights.editor ? (
            <RightsEditor rights={rights} saveDisabled={!rights.current && !rightsDetailsRecorded(rights.editor)} />
          ) : rights.current ? (
            <RightsSummary revision={rights.current} rights={rights} />
          ) : (
            <Text style={look.muted}>No rights recorded.</Text>
          )}
          {!!rights.outcome && <Outcome>{rights.outcome}</Outcome>}
          {!rights.editor && !!rights.error && <ErrorText>{rights.error}</ErrorText>}
          {!rights.editor && rights.count > 1 && (
            <ShowMore show={`Show previous versions (${rights.count - 1})`} hide="Hide previous versions">
              <Rows>
                {rights.revisions
                  .filter((revision) => revision.uuid !== rights.current?.uuid)
                  .map((revision) => (
                    <View key={revision.uuid} style={look.row}>
                      <Text style={look.title}>Version {revision.revision}</Text>
                      <RightsSummary revision={revision} rights={rights} />
                    </View>
                  ))}
              </Rows>
              <LoadMore
                noun="versions"
                hasMore={!!query.hasNextPage}
                failed={query.isFetchNextPageError}
                loading={query.isFetchingNextPage}
                disabled={query.isFetching}
                onLoad={() => query.fetchNextPage()}
              />
            </ShowMore>
          )}
          {!embedded && (rights.appointment || rights.pending) && !rights.editor && (
            <FormActions>
              <ClassRightsEditAction rights={rights} blocked={blocked} />
            </FormActions>
          )}
        </>
      )}
    </>
  );
  return embedded ? <View style={look.fields}>{content}</View> : <Section title="Class rights">{content}</Section>;
}
