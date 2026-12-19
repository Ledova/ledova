import { useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, Text, View, type PressableProps, type ViewInstance } from 'react-native';
import { CheckIcon, MinusIcon } from 'phosphor-react-native';
import { uploadRefusal, useMountedRef, type ChoicesProps, type UploadFile } from '@ledova/shared';
import { useAppTheme, useThemedStyles } from '../contexts';
import { useCompanyStyles } from '../hooks/useCompanyStyles';
import { Input, type InputProps } from './Input';
import { ErrorText } from './Ledger';
import { discardDocument, pickDocument, type PickedDocument } from '../services/documentCopies';

type FieldProps = Omit<InputProps, 'onChange' | 'onChangeText' | 'invalid' | 'leading' | 'style'> & {
  label: string;
  date?: boolean;
  hint?: string;
  error?: string | null;
  errorRef?: Ref<ViewInstance>;
  clearable?: boolean;
  icon?: ReactNode;
  below?: ReactNode;
  onChange: (value: string) => void;
};

const DATE_INPUT = {
  placeholder: 'YYYY-MM-DD',
  keyboardType: 'number-pad',
  autoCapitalize: 'none',
  autoCorrect: false,
  maxLength: 10,
} as const;

function dateDigits(text: string, before: string) {
  let digits = text.replace(/\D/g, '');
  if (text.length === before.length - 1 && digits === before.replace(/\D/g, '')) {
    let at = 0;
    while (at < text.length && text[at] === before[at]) at += 1;
    const kept = before.slice(0, at).replace(/\D/g, '').length;
    digits = digits.slice(0, Math.max(0, kept - 1)) + digits.slice(kept);
  }
  digits = digits.slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-');
}

export function Field({
  label,
  date = false,
  hint,
  error,
  errorRef,
  clearable,
  icon,
  below,
  filled,
  accessibilityLabel,
  onChange,
  ...input
}: FieldProps) {
  const styles = useCompanyStyles();
  const note = !!hint && <Text style={filled ? styles.filledHint : styles.muted}>{hint}</Text>;
  return (
    <View ref={errorRef} style={[styles.group, filled && styles.filledGroup]}>
      <Text style={filled ? styles.filledLabel : styles.text}>{label}</Text>
      {filled && note}
      <Input
        {...input}
        {...(date ? DATE_INPUT : {})}
        filled={filled}
        invalid={!!error}
        leading={icon}
        clearButtonMode={clearable ? 'while-editing' : input.clearButtonMode}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={error ?? input.accessibilityHint}
        onChangeText={date ? (text) => onChange(dateDigits(text, String(input.value ?? ''))) : onChange}
      />
      {!filled && note}
      {below}
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export function FormError({ error, note }: { error?: string | null; note?: string | null }) {
  const styles = useCompanyStyles();
  if (!error) return null;
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {!!note && <Text style={styles.muted}>{note}</Text>}
    </>
  );
}

export function Checkbox({
  label,
  children,
  checked,
  indeterminate = false,
  disabled,
  error,
  hitSlop = label ? 4 : 12,
  onChange,
}: {
  label: string;
  children?: ReactNode;
  checked: boolean;
  indeterminate?: boolean;
  disabled: boolean;
  error: string | null;
  hitSlop?: PressableProps['hitSlop'];
  onChange: (checked: boolean) => void;
}) {
  const theme = useAppTheme();
  const look = useThemedStyles((theme) => ({
    choice: {
      flexDirection: 'row' as const,
      alignItems: 'flex-start' as const,
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    record: { minHeight: 44, paddingVertical: 12, gap: 12 },
    box: {
      width: 20,
      height: 20,
      marginTop: 1,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: theme.borderRadius.sm,
      backgroundColor: theme.colors.surface.raised,
    },
    ticked: { borderColor: theme.colors.brand.default, backgroundColor: theme.colors.brand.default },
    label: {
      flex: 1,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 22,
      color: theme.colors.text.primary,
    },
    disabled: { opacity: 0.5 },
  }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: indeterminate ? 'mixed' : checked, disabled }}
      accessibilityHint={error ?? undefined}
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={() => onChange(indeterminate || !checked)}
      style={[look.choice, !!children && look.record, disabled && look.disabled]}
    >
      <View style={[look.box, (checked || indeterminate) && look.ticked]}>
        {indeterminate ? (
          <MinusIcon size={theme.icon.sizes.sm} color={theme.colors.utility.white} weight="bold" />
        ) : checked ? (
          <CheckIcon size={theme.icon.sizes.sm} color={theme.colors.utility.white} weight="bold" />
        ) : null}
      </View>
      {children ?? (!!label && <Text style={look.label}>{label}</Text>)}
    </Pressable>
  );
}

export function FileField({
  label,
  accessibilityLabel = label,
  hint,
  disabled,
  error,
  errorRef,
  value,
  onFile,
}: {
  label: string;
  accessibilityLabel?: string;
  hint?: string;
  disabled: boolean;
  error?: string | null;
  errorRef?: Ref<ViewInstance>;
  value: UploadFile | null | undefined;
  onFile: (file: PickedDocument | null) => void;
}) {
  const styles = useCompanyStyles();
  const look = useThemedStyles((theme) => ({
    file: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.smd,
      padding: theme.spacing.smd,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: theme.borderRadius.md,
      backgroundColor: theme.colors.surface.raised,
    },
    choose: { fontFamily: theme.fontFamily.regular, fontSize: 16, color: theme.colors.text.primary },
    filename: { flex: 1, fontFamily: theme.fontFamily.regular, fontSize: 16, color: theme.colors.text.muted },
    off: { opacity: 0.5 },
  }));
  const file = value && 'uri' in value ? value : null;
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const picking = useRef(false);
  const mounted = useMountedRef();
  const choose = async () => {
    if (picking.current) return;
    picking.current = true;
    setIsPicking(true);
    try {
      const candidate = await pickDocument();
      if (!candidate) return;
      if (!mounted.current) {
        if (candidate.uri !== file?.uri) discardDocument(candidate.uri);
        return;
      }
      const problem = uploadRefusal(candidate);
      if (problem) discardDocument(candidate.uri);
      setRefusal(problem);
      const next = problem ? null : candidate;
      if (file && file.uri !== next?.uri) discardDocument(file.uri);
      onFile(next);
    } catch {
      if (mounted.current) setRefusal('The file could not be opened. Choose it again.');
    } finally {
      picking.current = false;
      if (mounted.current) setIsPicking(false);
    }
  };
  const unavailable = disabled || isPicking;
  const problem = refusal ?? error;
  return (
    <View ref={errorRef} style={styles.group}>
      <Text style={styles.text}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          file ? `${accessibilityLabel}, ${file.name}. Choose file` : `${accessibilityLabel}. Choose file`
        }
        accessibilityState={{ disabled: unavailable }}
        accessibilityHint={problem ?? undefined}
        disabled={unavailable}
        onPress={() => void choose()}
        style={[look.file, unavailable && look.off]}
      >
        <Text style={look.choose}>Choose file</Text>
        {!!file && (
          <Text numberOfLines={1} style={look.filename}>
            {file.name}
          </Text>
        )}
      </Pressable>
      {!!hint && <Text style={styles.muted}>{hint}</Text>}
      {!!problem && (
        <Text accessibilityRole={refusal ? 'alert' : undefined} style={styles.error}>
          {problem}
        </Text>
      )}
    </View>
  );
}

export function Choices<T extends string>({ legend, options, value, onChange, disabled = false }: ChoicesProps<T>) {
  const styles = useCompanyStyles();
  const look = useThemedStyles((theme) => ({
    choice: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: theme.spacing.sm,
      minHeight: 44,
    },
    mark: {
      width: 18,
      height: 18,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderWidth: 1,
      borderColor: theme.colors.border.default,
      borderRadius: 9,
      backgroundColor: theme.colors.surface.raised,
    },
    marked: { borderColor: theme.colors.brand.default },
    dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.brand.default },
    label: {
      flexShrink: 1,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 22,
      color: theme.colors.text.primary,
    },
    disabled: { opacity: 0.5 },
  }));
  return (
    <View style={styles.group}>
      <Text style={styles.text}>{legend}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={legend}>
        {options.map(([option, label]) => {
          const checked = value === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(option)}
              style={[look.choice, disabled && look.disabled]}
            >
              <View style={[look.mark, checked && look.marked]}>{checked && <View style={look.dot} />}</View>
              <Text style={look.label}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
