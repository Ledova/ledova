import { useEffect, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  REGISTER_MEMBER_DOCUMENT_CATEGORIES,
  UPLOAD_RULE,
  useMemberDocuments,
  type RegisterMemberDocument,
  type RegisterMemberDocumentCategory,
} from '@ledova/shared';
import { Action, Actions, FormActions, LoadError, Loading, Rows, Section } from '../../components/Ledger';
import { FileField } from '../../components/Field';
import { CustomModal } from '../../components/modal';
import { SearchSelect } from '../../components/SearchSelect';
import { SelectField } from '../../components/SelectField';
import { useShareholderStyles } from './useShareholderStyles';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { SHARE_SHEET_FILES } from '../../services/documentCopies';
import { orderSubmissionSession } from '../../services/orderSubmissions';

type Props = Omit<Parameters<typeof useMemberDocuments>[0], 'files' | 'newKey' | 'session'> & {
  onHeldChange: (held: boolean) => void;
};

const CATEGORIES = Object.entries(REGISTER_MEMBER_DOCUMENT_CATEGORIES).map(([value, label]) => ({
  value: value as RegisterMemberDocumentCategory,
  label,
}));

export function ShareholderDocuments(props: Props) {
  return (
    <OwnShareholderDocuments
      key={`${props.owner.userUuid}/${props.owner.ownerAccountUuid}/${props.company}/${props.member}`}
      {...props}
    />
  );
}

function OwnShareholderDocuments({ onHeldChange, ...props }: Props) {
  const look = useShareholderStyles();
  const styles = useCompanyStyles();
  const documents = useMemberDocuments({
    ...props,
    files: SHARE_SHEET_FILES,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const { editor, addReason } = documents;
  const [downloading, setDownloading] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<RegisterMemberDocument | null>(null);
  useEffect(() => {
    onHeldChange(!!editor || documents.busy || documents.held);
    return () => onHeldChange(false);
  }, [editor, documents.busy, documents.held, onHeldChange]);
  const failure = documents.error ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {documents.error}
    </Text>
  ) : null;
  const locked = documents.busy || documents.held || !documents.ready;
  usePreventRemove(documents.busy || documents.held, () => {});
  const addButton = documents.appointment && (
    <Action
      label="Add"
      accessibilityLabel="Add (documents)"
      disabled={documents.busy || !!addReason}
      onPress={documents.open}
    />
  );
  return (
    <Section title="Documents">
      {documents.appointments.isError ? (
        <LoadError retry={() => documents.appointments.refetch()} busy={documents.appointments.isFetching}>
          Your company appointments could not be loaded.
        </LoadError>
      ) : !props.sourceReady || !documents.appointments.isSuccess || documents.appointments.isFetching ? (
        <Loading>Loading document access…</Loading>
      ) : !documents.authorised ? (
        <Text style={look.muted}>Documents are private to current company register appointees.</Text>
      ) : documents.query.isError ? (
        <LoadError retry={() => documents.query.refetch()} busy={documents.query.isFetching}>
          Documents could not be loaded.
        </LoadError>
      ) : !documents.ready ? (
        <Loading>Loading documents…</Loading>
      ) : (
        !editor && (
          <>
            {documents.query.data?.length ? (
              <Rows>
                {documents.query.data.map((document) => (
                  <View key={document.uuid} style={look.row}>
                    <Text style={look.title}>{document.snapshot.name}</Text>
                    <Text style={look.small}>{documents.describe(document)}</Text>
                    <Actions>
                      <Action
                        label={downloading === document.uuid ? 'Downloading…' : 'Download'}
                        accessibilityLabel={`${downloading === document.uuid ? 'Downloading…' : 'Download'} (${document.snapshot.name})`}
                        disabled={documents.busy}
                        onPress={() => {
                          setDownloading(document.uuid);
                          void documents.download(document).finally(() => setDownloading(null));
                        }}
                      />
                      {documents.appointment && (
                        <Action
                          destructive
                          label="Delete"
                          accessibilityLabel={`Delete (${document.snapshot.name})`}
                          disabled={documents.busy}
                          onPress={() => setDeleting(document)}
                        />
                      )}
                    </Actions>
                  </View>
                ))}
              </Rows>
            ) : (
              <View style={look.detail}>
                <Text style={[look.fill, look.muted]}>No supporting documents attached.</Text>
                {!addReason && addButton}
              </View>
            )}
            {addButton && (!!documents.query.data?.length || !!addReason) && (
              <FormActions>
                {addButton}
                {!!addReason && <Text style={look.reason}>{addReason}</Text>}
              </FormActions>
            )}
          </>
        )
      )}
      {editor && (
        <View style={look.stack}>
          {props.holdings.length > 1 && (
            <SearchSelect
              label="Share class"
              choices={props.holdings.map((holding) => ({
                value: `${holding.member}/${holding.token}`,
                label: holding.label,
              }))}
              value={`${editor.member}/${editor.token}`}
              noun={['share class', 'share classes']}
              disabled={locked || documents.chosen}
              onChange={documents.chooseHolding}
            />
          )}
          <Rows>
            {editor.documents.map((document, index) => (
              <View key={document.id} style={look.row}>
                <SelectField
                  label="Category"
                  options={CATEGORIES}
                  value={document.category}
                  disabled={locked}
                  onChange={(category) =>
                    documents.update(
                      editor.documents.map((row) => (row.id === document.id ? { ...row, category } : row)),
                    )
                  }
                />
                <FileField
                  label="File"
                  value={document.file}
                  hint={UPLOAD_RULE.HINT}
                  disabled={locked}
                  onFile={(file) =>
                    documents.update(editor.documents.map((row) => (row.id === document.id ? { ...row, file } : row)))
                  }
                />
                <Actions>
                  {(editor.documents.length > 1 || document.file) && (
                    <Action
                      label="Remove"
                      accessibilityLabel={`Remove (document ${index + 1})`}
                      disabled={locked}
                      onPress={() => documents.update(editor.documents.filter((row) => row.id !== document.id))}
                    />
                  )}
                  {index === editor.documents.length - 1 && (
                    <Action
                      label="Add document"
                      disabled={locked}
                      onPress={() =>
                        documents.update([...editor.documents, { id: randomUUID(), category: 'other', file: null }])
                      }
                    />
                  )}
                </Actions>
              </View>
            ))}
          </Rows>
          {documents.held && (
            <Text style={look.muted}>Keep these details and recover the original save before changing documents.</Text>
          )}
          {failure}
          <FormActions>
            <Action
              label="Cancel"
              disabled={documents.busy || documents.held}
              onPress={() => {
                Keyboard.dismiss();
                documents.close();
              }}
            />
            <Action
              primary
              label={documents.busy ? 'Saving…' : documents.held ? 'Recover original save' : 'Save'}
              accessibilityLabel={`${documents.busy ? 'Saving…' : documents.held ? 'Recover original save' : 'Save'} (documents)`}
              disabled={documents.busy || !documents.ready}
              onPress={() => {
                Keyboard.dismiss();
                void documents.save();
              }}
            />
          </FormActions>
        </View>
      )}
      {!editor && failure}
      <CustomModal
        visible={!!deleting}
        title="Delete this document?"
        busy={documents.busy}
        onClose={() => setDeleting(null)}
        actions={
          <Action
            label={documents.busy ? 'Deleting…' : 'Delete'}
            accessibilityLabel={`${documents.busy ? 'Deleting…' : 'Delete'} (document)`}
            destructive
            disabled={documents.busy}
            onPress={() => {
              if (deleting) void documents.remove(deleting).finally(() => setDeleting(null));
            }}
          />
        }
      >
        <Text style={styles.text}>{deleting?.snapshot.name} is removed for everyone. This can’t be undone.</Text>
      </CustomModal>
    </Section>
  );
}
