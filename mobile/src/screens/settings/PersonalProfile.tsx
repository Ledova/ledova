import { useContext, useState } from 'react';
import { Keyboard, Platform, Text, View, type TextInputInstance } from 'react-native';
import { FIELD_LIMITS, PERSONAL_OWNERSHIP, failureSentence } from '@ledova/shared';
import { Action, Actions, Fact, FormActions, Outcome, Rows, Section } from '../../components/Ledger';
import { LeaveWarning } from '../../components/LeaveWarning';
import { PageScroll } from '../../components/Page';
import { Field } from '../../components/Field';
import { useThemedStyles } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { useUserProfile } from '../../hooks/useUserProfile';

export function PersonalProfile({ profile }: { profile: ReturnType<typeof useUserProfile> }) {
  const styles = useCompanyStyles();
  const reveal = useContext(PageScroll);
  const look = useThemedStyles((theme) => ({
    form: {
      gap: theme.spacing.md,
      paddingTop: theme.spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.subtle,
    },
  }));
  const { userProfile, profile: state, update, updateProfile, sourceKey, ownerKey } = profile;
  const [editing, setEditing] = useState<{ source: string | null; owner: string | null } | null>(null);
  const [savedFor, setSavedFor] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [residentialAddress, setResidentialAddress] = useState('');
  const blocked = state.isFetching || state.isError || !userProfile || update.isPending;
  const isEditing =
    !!editing &&
    editing.owner === ownerKey &&
    !!ownerKey &&
    (editing.source === sourceKey || (!sourceKey && state.isError));
  if (state.isLoading) return <Text style={styles.muted}>Loading your profile…</Text>;
  return (
    <Section title="Personal information">
      {state.isError ? (
        <View style={styles.group}>
          <Text accessibilityRole="alert" style={styles.error}>
            Your profile could not be loaded.
          </Text>
          <Actions>
            <Action label="Try again" disabled={state.isFetching} onPress={() => void state.refetch()} />
          </Actions>
        </View>
      ) : !userProfile ? (
        <Text style={styles.muted}>No profile data is available.</Text>
      ) : (
        <>
          <Rows>
            {!isEditing && (
              <Fact label="Full name" inline>
                {userProfile.fullName || 'Not provided'}
              </Fact>
            )}
            <Fact label="Email" inline>
              {userProfile.email || 'Not provided'}
            </Fact>
            {!isEditing && (
              <Fact label="Address" inline>
                {userProfile.residentialAddress || 'Not provided'}
              </Fact>
            )}
          </Rows>
          {savedFor !== null && savedFor === ownerKey && <Outcome>Your personal details were saved.</Outcome>}
          {!isEditing && (
            <Actions>
              <Action
                label="Edit"
                accessibilityLabel="Edit (personal details)"
                disabled={blocked}
                onPress={() => {
                  setFullName(userProfile.fullName || '');
                  setResidentialAddress(userProfile.residentialAddress || '');
                  update.reset();
                  setSavedFor(null);
                  setEditing({ source: sourceKey, owner: ownerKey });
                }}
              />
            </Actions>
          )}
        </>
      )}
      {isEditing && (
        <View style={look.form}>
          {(update.isPending ||
            fullName !== (userProfile?.fullName ?? '') ||
            residentialAddress !== (userProfile?.residentialAddress ?? '')) && <LeaveWarning held={update.isPending} />}
          <Text style={styles.muted}>{PERSONAL_OWNERSHIP.profileNote}</Text>
          <Field
            label="Full name"
            value={fullName}
            maxLength={FIELD_LIMITS.PROFILE_NAME}
            editable={!blocked}
            onChange={setFullName}
          />
          <Field
            label="Address"
            value={residentialAddress}
            multiline
            scrollEnabled={false}
            onLayout={({ currentTarget }) => {
              const input = currentTarget as TextInputInstance;
              const keyboard = Platform.OS === 'ios' && Keyboard.metrics();
              if (keyboard && input.isFocused?.()) reveal(input, keyboard.screenY);
            }}
            editable={!blocked}
            onChange={setResidentialAddress}
          />
          {state.isFetching && <Text style={styles.muted}>Refreshing profile information…</Text>}
          {update.isError && (
            <Text accessibilityRole="alert" style={styles.error}>
              {failureSentence(update.error, 'Your personal details could not be saved. Try again.')}
            </Text>
          )}
          <FormActions>
            <Action label="Cancel" disabled={update.isPending} onPress={() => setEditing(null)} />
            <Action
              label={update.isPending ? 'Saving…' : 'Save'}
              accessibilityLabel={`${update.isPending ? 'Saving…' : 'Save'} (personal details)`}
              primary
              disabled={blocked}
              onPress={() =>
                updateProfile(
                  {
                    fullName: fullName.trim(),
                    residentialAddress: residentialAddress.trim(),
                  },
                  () => {
                    setEditing(null);
                    setSavedFor(ownerKey);
                  },
                )
              }
            />
          </FormActions>
        </View>
      )}
    </Section>
  );
}
