import { useRef, useState } from 'react';
import { useNavigation, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { DESTINATIONS, REGISTER_INTRO, refetchCurrentRegisterRead } from '@ledova/shared';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { CompanyScopedPage, type CompanyPageProps } from '../../components/CompanyScopedPage';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { ClassChanges } from './ClassChanges';
import { ParticularsChanges } from './ParticularsChanges';
import { RegisterTaskPage } from './RegisterTaskPage';
import { useRecordFocus } from '../../hooks/useRecordFocus';

const TITLE = DESTINATIONS.companyRegister.tasks.corrections;
const LEDE = REGISTER_INTRO.corrections;

type Landing = SignedInStackParamList['Corrections'];

export function CorrectionsScreen({ route }: { route: RouteProp<SignedInStackParamList, 'Corrections'> }) {
  return (
    <CompanyScopedPage testID="corrections-scroll" title={TITLE} lede={LEDE}>
      {({ key, ...scope }) => (
        <CompanyCorrections
          key={key}
          {...scope}
          landing={route.params?.company === scope.company ? route.params : undefined}
        />
      )}
    </CompanyScopedPage>
  );
}

function CompanyCorrections({
  owner,
  currentOwner,
  available,
  company,
  landing,
}: CompanyPageProps & {
  landing: Landing;
}) {
  const client = useQueryClient();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const { page, content, toTop, focusRecord } = useRecordFocus();
  const source = useCompanyRegisters(owner, currentOwner, company, TITLE, available);
  const [chosen, setChosen] = useState(landing?.token ?? '');
  const [answered, setAnswered] = useState(landing);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const refreshClass = useRef<() => Promise<unknown>>(async () => undefined);
  const refreshParticulars = useRef<() => Promise<unknown>>(async () => undefined);
  if (landing !== answered) {
    setAnswered(landing);
    if (landing?.token && !busy) setChosen(landing.token);
  }
  const refreshRecords = async () => {
    source.guard();
    if (!(await refetchCurrentRegisterRead(client, owner, company))) return;
    await Promise.allSettled([refreshClass.current(), refreshParticulars.current()]);
  };
  return (
    <RegisterTaskPage
      page={page}
      content={content}
      owner={owner}
      available={available}
      source={source}
      title={TITLE}
      lede={LEDE}
      testID="corrections-scroll"
      refreshTestID="corrections-refresh"
      busy={busy}
      chosen={chosen}
      onChoose={setChosen}
      onRefresh={() => Promise.all([source.retry(), refreshRecords()]).catch(() => undefined)}
    >
      {(register, registers) => (
        <>
          {register && (
            <ClassChanges
              key={`${company}/${register.token.uuid}`}
              owner={owner}
              company={company}
              register={register}
              guard={source.guard}
              accountGuard={source.accountGuard}
              sourceReady={source.sourceReady}
              record={landing?.token === register.token.uuid ? landing.record : undefined}
              onFocusRecord={focusRecord}
              refreshRef={refreshClass}
              onBusyChange={setBusy}
              onReviewChange={setReviewing}
              onOpen={toTop}
              onSetup={() =>
                navigation.navigate('RegisterSetup', { company, token: register.token.uuid, from: 'Corrections' })
              }
            />
          )}
          {source.registers && (
            <ParticularsChanges
              owner={owner}
              company={company}
              registers={registers}
              guard={source.guard}
              accountGuard={source.accountGuard}
              sourceReady={source.sourceReady}
              hidden={reviewing}
              record={landing?.record}
              onFocusRecord={focusRecord}
              refreshRef={refreshParticulars}
            />
          )}
        </>
      )}
    </RegisterTaskPage>
  );
}
