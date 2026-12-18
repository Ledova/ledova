import { useState, type ReactNode } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  PERSONAL_OWNERSHIP,
  formatShareCount,
  memberClassPosition,
  ownershipClassFacts,
  ownershipColorIndex,
  ownershipMetrics,
  rankOwnershipClasses,
  sharePercentage,
  type ClassOwnershipHolders,
  type OwnershipClass,
  type OwnershipView as Ownership,
  type OwnMemberRecord,
} from '@ledova/shared';
import { Fact, LinkRow, Rows, Section } from '../../components/Ledger';
import { ShareClassRow } from '../../components/ShareClassRow';
import { useAppTheme } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { useDashboardStyles } from './useDashboardStyles';

export function Trail({ symbol, onBack }: { symbol: string | undefined; onBack: () => void }) {
  const look = useDashboardStyles();
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="Ownership trail" style={look.trail}>
      <Pressable accessibilityRole="button" onPress={onBack}>
        <Text style={look.trailLink}>Back to overview</Text>
      </Pressable>
      {!!symbol && (
        <>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={look.trailLink}>
            /
          </Text>
          <Text style={look.trailHere}>{symbol}</Text>
        </>
      )}
    </View>
  );
}

export function OwnershipHolders({
  holders,
  name,
  symbol,
  color,
}: {
  holders: ClassOwnershipHolders;
  name: string;
  symbol: string;
  color: string;
}) {
  const look = useDashboardStyles();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <View accessibilityLabel={`${name} shareholders`}>
      <Rows>
        {holders.results.map((holder) => {
          const holderName = holder.name || 'Unnamed shareholder';
          const shares = formatShareCount(holder.balance);
          const percentage = sharePercentage(holder.balance, holders.issuedSupply);
          const active = selected === holder.member;
          const width =
            holders.issuedSupply === '0' ? 0 : (Number(holder.balance) / Number(holders.issuedSupply)) * 100;
          return (
            <Pressable
              key={holder.member}
              accessibilityRole="button"
              accessibilityLabel={`Highlight ${holderName}’s holding, ${shares} shares, ${percentage} of ${symbol}`}
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(active ? null : holder.member)}
              style={[look.holder, active && look.classSelected]}
            >
              <Text style={look.holderName}>{holderName}</Text>
              <View style={look.holderFigures}>
                <Text style={look.holderFigure}>{shares} shares</Text>
                <Text style={look.holderFigure}>{percentage}</Text>
              </View>
              <View style={look.bar}>
                <View style={[look.fill, { width: `${width}%`, backgroundColor: color, opacity: active ? 1 : 0.8 }]} />
              </View>
            </Pressable>
          );
        })}
      </Rows>
    </View>
  );
}

export function Metrics({ view, member }: { view: Ownership; member: boolean }) {
  const look = useDashboardStyles();
  const styles = useCompanyStyles();
  const { figures, notice, longValue } = ownershipMetrics(view, member);
  const { width, fontScale } = useWindowDimensions();
  const columns = figures.length === 3 ? 3 : 2;
  const inline = longValue || width / fontScale < (columns === 3 ? 370 : 320);
  return (
    <View accessibilityLabel="Company ownership summary" style={look.metrics}>
      {figures.map(([label, value, shortLabel], index) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={[
            look.metric,
            columns === 3 && (index === 2 ? look.last : look.third),
            !inline && index % columns !== 0 && look.divider,
            inline && look.inline,
          ]}
        >
          <Text style={look.metricLabel}>{shortLabel ?? label}</Text>
          <Text style={[look.metricValue, inline && look.inlineValue]}>{value}</Text>
        </View>
      ))}
      {notice && <Text style={styles.muted}>{notice}</Text>}
    </View>
  );
}

export function OwnershipClasses({ view, onChoose }: { view: Ownership; onChoose: (token: string) => void }) {
  const styles = useCompanyStyles();
  const look = useDashboardStyles();
  const theme = useAppTheme();
  const { classes, total, complete, personalOnly } = view;
  if (!classes.length)
    return <Text style={styles.muted}>{personalOnly ? PERSONAL_OWNERSHIP.empty : 'No share classes yet.'}</Text>;
  const shown = complete && total !== null && total !== '0';
  return (
    <>
      <View style={look.classList}>
        <Rows>
          {rankOwnershipClasses(classes).map((row) => {
            const percentage = shown && row.issuedSupply !== null ? sharePercentage(row.issuedSupply, total) : null;
            const proportion = personalOnly && percentage ? `${percentage} ${PERSONAL_OWNERSHIP.basis}` : percentage;
            const held = memberClassPosition(row, personalOnly);
            return (
              <ShareClassRow
                key={row.uuid}
                name={row.name}
                shares={row.issuedSupply}
                detail={[
                  row.symbol,
                  !personalOnly && percentage && row.ownShares !== null
                    ? `${percentage} ${PERSONAL_OWNERSHIP.companyBasis}`
                    : proportion,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                holding={held?.join('\n')}
                color={theme.colors.chart[ownershipColorIndex(classes, row.uuid)]}
                accessibilityLabel={[
                  `Explore ${row.name} (${row.symbol})`,
                  row.issuedSupply === null
                    ? 'Not recorded'
                    : `${formatShareCount(row.issuedSupply)} ${personalOnly ? 'held by you' : 'issued shares'}`,
                  proportion && `${proportion} ${personalOnly ? 'in this company' : 'of company issued shares'}`,
                  held?.join(', '),
                ]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onChoose(row.uuid)}
              />
            );
          })}
        </Rows>
      </View>
      {personalOnly ? (
        <Text style={look.small}>{PERSONAL_OWNERSHIP.note}</Text>
      ) : shown ? (
        <Text style={look.small}>Percentages reflect issued shares, not voting power or value.</Text>
      ) : null}
    </>
  );
}

export function ClassDetails({
  view,
  record,
  chosen,
  children,
}: {
  view: Ownership;
  record: OwnMemberRecord | undefined;
  chosen: OwnershipClass | undefined;
  children: ReactNode;
}) {
  const styles = useCompanyStyles();
  if (!chosen)
    return (
      <Section title="Class unavailable">
        <Text style={styles.muted}>This share class is no longer available in the company overview.</Text>
      </Section>
    );
  return (
    <Section title={chosen.name}>
      <Rows>
        {ownershipClassFacts(view, chosen, !!record).map(({ label, value }) => (
          <Fact key={label} inline label={label}>
            {value}
          </Fact>
        ))}
      </Rows>
      {children}
    </Section>
  );
}

export function OwnRecords({ record, chosen }: { record: OwnMemberRecord; chosen: OwnershipClass }) {
  const styles = useCompanyStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  return (
    <>
      <Text style={styles.muted}>{PERSONAL_OWNERSHIP.privacy}</Text>
      {record.classes.some(({ uuid }) => uuid === chosen.uuid) && (
        <Rows>
          <LinkRow
            label="Certificates"
            onPress={() =>
              navigation.navigate('Certificates', { record: record.uuid, token: chosen.uuid, fromDashboard: true })
            }
          />
        </Rows>
      )}
    </>
  );
}
