import { useEffect, useRef } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { formatDate, memberAwards, type OwnershipClass, type OwnMemberRecord } from '@ledova/shared';
import { AwardStatus } from '../../components/AwardStatus';
import { Rows, Section, ShowMore } from '../../components/Ledger';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useDashboardStyles } from './useDashboardStyles';

export type AwardFocus = { uuid: string; show: (item: ViewInstance) => void };

export function MemberAwards({
  record,
  classes,
  token,
  focus,
}: {
  record: OwnMemberRecord;
  classes: OwnershipClass[] | undefined;
  token: string | null;
  focus?: AwardFocus;
}) {
  const look = useDashboardStyles();
  const styles = useCompanyStyles();
  const awards = memberAwards(record, classes, token);
  const focused = useRef<ViewInstance>(null);
  useEffect(() => {
    if (focus && focused.current) focus.show(focused.current);
  }, [focus]);
  if (!awards.length) return null;
  return (
    <Section title="Your employee awards">
      <Rows>
        {awards.map(({ award, title, show, hide, history }) => (
          <View key={award.uuid} ref={focus?.uuid === award.uuid ? focused : undefined} style={look.award}>
            <Text accessibilityRole="header" style={look.awardTitle}>
              {title}
            </Text>
            <AwardStatus award={award} holdingNote />
            <ShowMore show={show} hide={hide} defaultOpen={focus?.uuid === award.uuid}>
              {history.map(({ key, date, text }) => (
                <Text key={key} style={styles.muted}>
                  <Text style={look.awardTitle}>{formatDate(date)}</Text> · {text}
                </Text>
              ))}
              <View>
                <Text style={look.awardTitle}>Terms</Text>
                <Text style={styles.muted}>{award.terms}</Text>
              </View>
              <View>
                <Text style={look.awardTitle}>Vesting schedule</Text>
                <Text style={styles.muted}>{award.schedule}</Text>
              </View>
              <Text style={styles.muted}>Dates do not vest an award automatically.</Text>
            </ShowMore>
          </View>
        ))}
      </Rows>
    </Section>
  );
}
