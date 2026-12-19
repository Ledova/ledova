import { useRef, useState } from 'react';
import { useNavigation, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DESTINATIONS, REGISTER_INTRO } from '@ledova/shared';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { CompanyScopedPage, type CompanyPageProps } from '../../components/CompanyScopedPage';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { ClassTransfers } from './ClassTransfers';
import { RegisterTaskPage } from './RegisterTaskPage';
import { useRecordFocus } from '../../hooks/useRecordFocus';

const TITLE = DESTINATIONS.companyRegister.tasks.transfer;
const LEDE = REGISTER_INTRO.transfer;

type Landing = SignedInStackParamList['TransferShares'];

export function TransferSharesScreen({ route }: { route: RouteProp<SignedInStackParamList, 'TransferShares'> }) {
  return (
    <CompanyScopedPage testID="transfer-shares-scroll" title={TITLE} lede={LEDE}>
      {({ key, ...scope }) => (
        <CompanyTransfers
          key={key}
          {...scope}
          landing={route.params?.company === scope.company ? route.params : undefined}
        />
      )}
    </CompanyScopedPage>
  );
}

function CompanyTransfers({
  owner,
  currentOwner,
  available,
  company,
  landing,
}: CompanyPageProps & {
  landing: Landing;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const { page, content, toTop, focusRecord } = useRecordFocus();
  const source = useCompanyRegisters(owner, currentOwner, company, TITLE, available);
  const [chosen, setChosen] = useState(landing?.token ?? '');
  const [answered, setAnswered] = useState(landing);
  const [busy, setBusy] = useState(false);
  const refreshTransfers = useRef<() => Promise<unknown>>(async () => undefined);
  if (landing !== answered) {
    setAnswered(landing);
    if (landing?.token && !busy) setChosen(landing.token);
  }
  return (
    <RegisterTaskPage
      page={page}
      content={content}
      owner={owner}
      available={available}
      source={source}
      title={TITLE}
      lede={LEDE}
      testID="transfer-shares-scroll"
      refreshTestID="transfer-shares-refresh"
      busy={busy}
      chosen={chosen}
      onChoose={setChosen}
      onRefresh={() => Promise.all([source.retry(), refreshTransfers.current()])}
    >
      {(register) =>
        register && (
          <ClassTransfers
            key={`${company}/${register.token.uuid}`}
            owner={owner}
            company={company}
            register={register}
            guard={source.guard}
            accountGuard={source.accountGuard}
            sourceReady={source.sourceReady}
            landing={landing?.token === register.token.uuid ? landing : undefined}
            refreshRef={refreshTransfers}
            onBusyChange={setBusy}
            onOpen={toTop}
            onFocusRecord={focusRecord}
            onPrepare={() => navigation.navigate('TransferPreparation', { company, token: register.token.uuid })}
            onSetup={() =>
              navigation.navigate('RegisterSetup', { company, token: register.token.uuid, from: 'TransferShares' })
            }
          />
        )
      }
    </RegisterTaskPage>
  );
}
