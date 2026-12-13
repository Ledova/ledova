import { Children, Fragment, isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';
import { useAppTheme, useThemedStyles } from '../contexts';

const CARET_SIZE = 16;

export function useCardStyles(inFrame = true) {
  return useThemedStyles((theme) => ({
    card: {
      gap: inFrame ? theme.spacing.md : theme.spacing.sm,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: inFrame ? theme.borderRadius.xl : theme.borderRadius.lg,
      backgroundColor: theme.colors.surface.raised,
    },
    heading: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.sm,
      marginVertical: -theme.spacing.sm,
    },
    headingAction: {
      marginLeft: 'auto' as const,
      minWidth: 44,
      minHeight: 44,
      maxWidth: '100%' as const,
      justifyContent: 'center' as const,
      paddingLeft: 8,
    },
    headingText: { flexShrink: 1 },
    subtitle: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 21, color: theme.colors.text.muted },
    title: {
      fontFamily: theme.fontFamily.display,
      fontSize: theme.fontSize.xl,
      lineHeight: 28,
      letterSpacing: -0.2,
      color: theme.colors.text.primary,
    },
  }));
}

export function Section({
  title,
  subtitle,
  action,
  inFrame = true,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  inFrame?: boolean;
  children: ReactNode;
}) {
  const styles = useCardStyles(inFrame);
  const text = (
    <Text accessibilityRole="header" style={styles.title}>
      {title}
    </Text>
  );
  const heading =
    action || subtitle ? (
      <View style={styles.headingText}>
        {text}
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
    ) : (
      text
    );
  return (
    <View style={styles.card}>
      {action ? (
        <View style={styles.heading}>
          {heading}
          <View style={styles.headingAction}>{action}</View>
        </View>
      ) : (
        heading
      )}
      {children}
    </View>
  );
}

function items(children: ReactNode, prefix = ''): { key: string; node: ReactElement }[] {
  return Children.toArray(children).flatMap((child, index) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    const key = `${prefix}${child.key ?? index}`;
    return child.type === Fragment ? items(child.props.children, `${key}/`) : [{ key, node: child }];
  });
}

export function Rows({ children }: { children: ReactNode }) {
  const styles = useThemedStyles((theme) => ({
    rule: { height: 1, backgroundColor: theme.colors.border.subtle },
  }));
  return (
    <View>
      {items(children).map(({ key, node }, index) => (
        <Fragment key={key}>
          {index > 0 && <View style={styles.rule} />}
          {node}
        </Fragment>
      ))}
    </View>
  );
}

export function Fact({
  label,
  inline = false,
  children,
}: {
  label: string;
  inline?: boolean;
  children: string | ReactElement;
}) {
  const styles = useThemedStyles((theme) => ({
    fact: { gap: theme.spacing.xs, paddingVertical: theme.spacing.smd },
    inline: {
      flexDirection: 'row' as const,
      alignItems: 'flex-start' as const,
      justifyContent: 'space-between' as const,
      gap: theme.spacing.md,
    },
    end: { flexShrink: 1, textAlign: 'right' as const },
    shrink: { flexShrink: 1 },
    label: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20, color: theme.colors.text.muted },
    value: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20, color: theme.colors.text.primary },
  }));
  const text = typeof children === 'string';
  return (
    <View
      accessible={text}
      accessibilityLabel={text ? `${label}: ${children}` : undefined}
      style={[styles.fact, inline && styles.inline]}
    >
      <Text style={styles.label}>{label}</Text>
      {text ? (
        <Text style={[styles.value, inline && styles.end]}>{children}</Text>
      ) : inline ? (
        <View style={styles.shrink}>{children}</View>
      ) : (
        children
      )}
    </View>
  );
}

export function MoreToggle({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: string }) {
  const styles = useThemedStyles((theme) => ({
    toggle: { alignSelf: 'flex-start' as const },
    label: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20, color: theme.colors.brand.light },
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      hitSlop={12}
      onPress={onToggle}
      style={styles.toggle}
    >
      <Text style={styles.label}>{children}</Text>
    </Pressable>
  );
}

export function ShowMore({
  show,
  hide,
  defaultOpen = false,
  children,
}: {
  show: string;
  hide: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const styles = useThemedStyles((theme) => ({
    content: { gap: theme.spacing.smd },
    hidden: { display: 'none' as const },
  }));
  return (
    <>
      <MoreToggle open={open} onToggle={() => setOpen((shown) => !shown)}>
        {open ? hide : show}
      </MoreToggle>
      <View style={[styles.content, !open && styles.hidden]}>{children}</View>
    </>
  );
}

export type Tone = 'waiting' | 'moving' | 'done' | 'closed';

export function Status({ tone, muted = false, children }: { tone: Tone; muted?: boolean; children: string }) {
  const styles = useThemedStyles((theme) => ({
    status: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing.sm },
    mark: { width: 8, height: 8, borderRadius: 4 },
    waiting: { borderWidth: 1, borderColor: theme.colors.text.muted },
    moving: { backgroundColor: theme.colors.brand.mid, opacity: 0.5 },
    done: { backgroundColor: theme.colors.brand.mid },
    closed: { backgroundColor: theme.colors.text.muted },
    label: {
      flexShrink: 1,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.primary,
    },
    muted: { color: theme.colors.text.muted },
  }));
  return (
    <View style={styles.status}>
      <View style={[styles.mark, styles[tone]]} />
      <Text style={[styles.label, muted && styles.muted]}>{children}</Text>
    </View>
  );
}

export function Outcome({ children }: { children: string }) {
  return (
    <View accessibilityLiveRegion="polite">
      <Status tone="done">{children}</Status>
    </View>
  );
}

export function Loading({ children }: { children: string }) {
  const styles = useThemedStyles((theme) => ({
    loading: {
      paddingVertical: theme.spacing.smd,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.muted,
    },
  }));
  return <Text style={styles.loading}>{children}</Text>;
}

export function LinkRow({
  label,
  disabled = false,
  onPress,
  accessibilityLabel,
  figure,
  children,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  figure?: string | ReactElement;
  children?: ReactNode;
}) {
  const theme = useAppTheme();
  const styles = useThemedStyles((theme) => ({
    row: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.smd,
      paddingVertical: theme.spacing.smd,
    },
    text: { flex: 1, gap: theme.spacing.xs },
    line: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: theme.spacing.smd },
    fill: { flex: 1, minWidth: 0 },
    figure: { flexShrink: 0, textAlign: 'right' as const },
    status: { flexShrink: 0, maxWidth: '45%' as const },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: theme.colors.text.primary },
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.text}>
        {figure ? (
          <View style={styles.line}>
            <Text style={[styles.label, styles.fill]}>{label}</Text>
            {typeof figure === 'string' ? (
              <Text style={[styles.label, styles.figure]}>{figure}</Text>
            ) : (
              <View style={styles.status}>{figure}</View>
            )}
          </View>
        ) : (
          <Text style={styles.label}>{label}</Text>
        )}
        {children}
      </View>
      <CaretRightIcon size={CARET_SIZE} color={theme.colors.text.muted} />
    </Pressable>
  );
}

export function SwitchRow({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const styles = useThemedStyles((theme) => ({
    row: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 16,
      paddingVertical: theme.spacing.smd,
    },
    text: { flex: 1, gap: theme.spacing.xs },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 21, color: theme.colors.text.primary },
    description: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 22, color: theme.colors.text.muted },
  }));
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {!!description && <Text style={styles.description}>{description}</Text>}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={description}
        value={checked}
        disabled={disabled}
        onValueChange={onChange}
      />
    </View>
  );
}

export function Action({
  label,
  onPress,
  disabled = false,
  primary = false,
  destructive = false,
  compact = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  destructive?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
}) {
  const handlePress = () => {
    if (!disabled) {
      onPress();
    }
  };
  const styles = useThemedStyles((theme) => {
    const fill = destructive ? theme.colors.error.default : primary ? theme.colors.brand.default : undefined;
    return {
      button: compact
        ? { alignSelf: 'flex-start' as const, opacity: disabled ? 0.5 : 1 }
        : {
            alignSelf: 'flex-start' as const,
            borderWidth: 1,
            borderColor: fill ?? theme.colors.border.default,
            minHeight: 44,
            justifyContent: 'center' as const,
            borderRadius: theme.borderRadius.md,
            paddingHorizontal: 14,
            paddingVertical: 8,
            backgroundColor: fill ?? theme.colors.utility.transparent,
            opacity: disabled ? 0.5 : 1,
          },
      label: {
        fontFamily: theme.fontFamily.medium,
        fontSize: 14,
        ...(compact
          ? { lineHeight: 20, color: destructive ? theme.colors.error.light : theme.colors.brand.light }
          : { color: fill ? theme.colors.utility.white : theme.colors.text.primary }),
      },
    };
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={compact ? 12 : undefined}
      onPress={handlePress}
      onAccessibilityTap={handlePress}
      style={styles.button}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function useActionsStyles() {
  return useThemedStyles((theme) => ({
    actions: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      justifyContent: 'flex-end' as const,
      gap: theme.spacing.sm,
    },
    compact: { rowGap: theme.spacing.lg },
    ruled: { paddingTop: theme.spacing.md, borderTopWidth: 1, borderTopColor: theme.colors.border.subtle },
  }));
}

export function Actions({ compact = false, children }: { compact?: boolean; children: ReactNode }) {
  const styles = useActionsStyles();
  return <View style={[styles.actions, compact && styles.compact]}>{children}</View>;
}

export function LoadError({
  retry,
  busy = false,
  children,
}: {
  retry: () => unknown;
  busy?: boolean;
  children: string;
}) {
  const styles = useThemedStyles((theme) => ({
    block: { gap: theme.spacing.smd, paddingVertical: theme.spacing.smd },
    sentence: { fontFamily: theme.fontFamily.regular, fontSize: 14, lineHeight: 20, color: theme.colors.text.primary },
  }));
  return (
    <View style={styles.block}>
      <Text accessibilityRole="alert" style={styles.sentence}>
        {children}
      </Text>
      <Actions>
        <Action label="Try again" disabled={busy} onPress={() => void retry()} />
      </Actions>
    </View>
  );
}

export function FormActions({ children }: { children: ReactNode }) {
  const styles = useActionsStyles();
  return <View style={[styles.actions, styles.ruled]}>{children}</View>;
}

export function LoadMore({
  noun,
  hasMore,
  failed,
  loading,
  disabled = false,
  onLoad,
}: {
  noun: string;
  hasMore: boolean;
  failed: boolean;
  loading: boolean;
  disabled?: boolean;
  onLoad: () => unknown;
}) {
  if (failed)
    return (
      <LoadError retry={onLoad} busy={disabled}>
        {`More ${noun} could not be loaded. The list is incomplete.`}
      </LoadError>
    );
  return hasMore ? (
    <Action
      label={loading ? `Loading ${noun}…` : `Load more ${noun}`}
      disabled={disabled || loading}
      onPress={() => void onLoad()}
    />
  ) : null;
}
