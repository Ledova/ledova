import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  PAGE_SIZE,
  REGISTER_COPY,
  REGISTER_ENTRY_COPY,
  formatDate,
  formatShareCount,
  type RegisterEntryKind,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { Action, Actions, Fact, LoadMore, Rows, Section, ShowMore } from '../../components/Ledger';
import { useShareholderStyles } from './useShareholderStyles';

export function FormerShareholders({
  registers,
  blocked,
  onOpen,
}: {
  registers: TokenHoldersResponse[];
  blocked: boolean;
  onOpen: (member: string) => void;
}) {
  const look = useShareholderStyles();
  const classes = registers.filter((register) => register.initialized && register.formerMembers?.length);
  if (!classes.length) return null;
  return (
    <Section title="Former shareholders">
      {classes.map((register) => (
        <View key={register.token.uuid} style={look.stack}>
          <Text accessibilityRole="header" style={look.heading}>
            {register.token.name} · {register.token.symbol}
          </Text>
          <FormerMembers register={register} blocked={blocked} onOpen={onOpen} />
        </View>
      ))}
    </Section>
  );
}

function FormerMembers({
  register,
  blocked,
  onOpen,
}: {
  register: TokenHoldersResponse;
  blocked: boolean;
  onOpen: (member: string) => void;
}) {
  const look = useShareholderStyles();
  const [shown, setShown] = useState(PAGE_SIZE);
  const formers = register.formerMembers ?? [];
  const title = REGISTER_COPY.FORMER_TITLE.toLowerCase();
  return (
    <View style={look.group}>
      <ShowMore show={`Show ${title} (${formers.length})`} hide={`Hide ${title}`}>
        <Text style={look.muted}>{REGISTER_COPY.FORMER_NOTE}</Text>
        <Rows>
          {formers.slice(0, shown).map((former) => {
            const name = former.name || 'Name not recorded';
            return (
              <View key={former.uuid} style={look.row}>
                <Text style={look.name}>{name}</Text>
                <Rows>
                  <Fact label="Shares at cessation">{formatShareCount(former.sharesAtCessation)}</Fact>
                  <Fact label="Ceased on">{formatDate(former.ceasedOn)}</Fact>
                  <Fact label="Identity source">{former.identitySourceDisplay}</Fact>
                  {former.sourceEntrySequence !== null && (
                    <Fact label="Cessation entry">{String(former.sourceEntrySequence)}</Fact>
                  )}
                  {!!former.sourceEntryKind && (
                    <Fact label="Cessation entry kind">
                      {REGISTER_ENTRY_COPY.ENTRY_KINDS[former.sourceEntryKind as RegisterEntryKind]}
                    </Fact>
                  )}
                  {!!former.sourceEffectiveOn && (
                    <Fact label="Source effective date">{formatDate(former.sourceEffectiveOn)}</Fact>
                  )}
                  {!!former.correctedBy && <Fact label="Correction">Cessation corrected by a later entry</Fact>}
                  {!!former.returnedOn && <Fact label="Returned on">{formatDate(former.returnedOn)}</Fact>}
                </Rows>
                {!!former.member && (
                  <Actions>
                    <Action
                      label="Details"
                      accessibilityLabel={`Details (${name})`}
                      disabled={blocked}
                      onPress={() => onOpen(former.member!)}
                    />
                  </Actions>
                )}
              </View>
            );
          })}
        </Rows>
        <LoadMore
          noun="former shareholders"
          hasMore={formers.length > shown}
          failed={false}
          loading={false}
          onLoad={() => setShown(shown + PAGE_SIZE)}
        />
      </ShowMore>
    </View>
  );
}
