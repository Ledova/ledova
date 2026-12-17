import { useState, type ReactNode } from 'react';
import { RefreshControl, Text } from 'react-native';
import type { OrderSubmissionOwner, TokenHoldersResponse } from '@ledova/shared';
import { FilterPopover } from '../../components/FilterPopover';
import { LoadError, Loading } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { RegisterAccess } from '../../components/RegisterAccess';
import { SelectField } from '../../components/SelectField';
import { useAppTheme } from '../../contexts';
import type { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import type { useRecordFocus } from '../../hooks/useRecordFocus';
import { useLedgerStyles } from './useLedgerStyles';

export function RegisterTaskPage({
  page,
  content,
  owner,
  available,
  source,
  title,
  lede,
  testID,
  refreshTestID,
  busy,
  chosen,
  onChoose,
  onRefresh,
  children,
}: {
  page: ReturnType<typeof useRecordFocus>['page'];
  content: ReturnType<typeof useRecordFocus>['content'];
  owner: OrderSubmissionOwner;
  available: boolean;
  source: ReturnType<typeof useCompanyRegisters>;
  title: string;
  lede: string;
  testID: string;
  refreshTestID: string;
  busy: boolean;
  chosen: string;
  onChoose: (token: string) => void;
  onRefresh: () => Promise<unknown>;
  children: (register: TokenHoldersResponse | undefined, registers: TokenHoldersResponse[]) => ReactNode;
}) {
  const theme = useAppTheme();
  const look = useLedgerStyles();
  const [refreshing, setRefreshing] = useState(false);
  const registers = source.registers ?? [];
  const register = registers.find(({ token }) => token.uuid === chosen) ?? registers[0];
  return (
    <Page
      ref={page}
      innerViewRef={content}
      testID={testID}
      title={title}
      lede={lede}
      available={available && source.sourceReady}
      unavailable={
        !available ? (
          <RegisterAccess owner={owner} />
        ) : source.accountError ? (
          <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
            Your account could not be loaded.
          </LoadError>
        ) : source.hasError || source.invalid ? (
          <LoadError retry={source.retry} busy={source.isRefreshing}>
            The register could not be loaded.
          </LoadError>
        ) : (
          <Loading>Loading the register…</Loading>
        )
      }
      titleAction={
        available && source.sourceReady && registers.length > 1 && register ? (
          <FilterPopover>
            {(close) => (
              <SelectField
                label="Share class"
                options={registers.map(({ token }) => ({
                  value: token.uuid,
                  label: `${token.name} · ${token.symbol}`,
                }))}
                value={register.token.uuid}
                disabled={busy}
                onChange={(token) => {
                  if (busy || !source.sourceReady) return;
                  close();
                  onChoose(token);
                }}
              />
            )}
          </FilterPopover>
        ) : undefined
      }
      refreshControl={
        <RefreshControl
          testID={refreshTestID}
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (!available || refreshing || busy) return;
            setRefreshing(true);
            void onRefresh().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {source.accountError ? (
        <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
          Your account could not be loaded.
        </LoadError>
      ) : source.hasError || source.invalid ? (
        <LoadError retry={source.retry} busy={source.isRefreshing}>
          The register could not be loaded.
        </LoadError>
      ) : !source.sourceReady && !register ? (
        <Loading>Loading the register…</Loading>
      ) : null}
      {source.sourceReady && register && (
        <Text style={look.muted}>
          {register.token.name} · {register.token.symbol}
        </Text>
      )}
      {children(register, registers)}
    </Page>
  );
}
