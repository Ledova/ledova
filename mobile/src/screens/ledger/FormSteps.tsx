import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Text, TouchableOpacity, View, type ViewInstance } from 'react-native';
import { type FormStepsProps, type Problems, useErrorSummary } from '@ledova/shared';
import { ErrorText } from '../../components/Ledger';
import { PageScroll } from '../../components/Page';
import { useThemedStyles } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';

export function FormNote({ error, note }: { error: string; note?: string }) {
  const styles = useCompanyStyles();
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {!!note && <Text style={styles.muted}>{note}</Text>}
    </>
  );
}

export function useStepFields<K extends string>(checks: ReturnType<typeof useErrorSummary<K>>) {
  const reveal = useContext(PageScroll);
  const target = useRef<ViewInstance>(null);
  const { attempt, claim, problems } = checks.summary;
  const first = problems[0];
  useLayoutEffect(() => {
    if (!first || !claim(attempt)) return;
    Keyboard.dismiss();
    reveal(target.current);
    AccessibilityInfo.announceForAccessibility(first.message);
  }, [attempt, claim, first, reveal]);
  return (key: K) => {
    const { id, error } = checks.field(key);
    return { error, errorRef: first?.id === id ? target : undefined };
  };
}

type LocalStepsOptions<K extends string, Id extends string> = {
  steps: readonly { readonly id: Id; readonly fields: readonly K[] }[];
  initial: Id;
  problems: Problems<K>;
  blocked: boolean;
  retry: boolean;
  submit: () => Promise<void>;
};

export function useLocalSteps<K extends string, Id extends string>(options: LocalStepsOptions<K, Id>) {
  const { steps, initial, problems, blocked, retry, submit } = options;
  const checks = useErrorSummary(problems);
  const validation = useStepFields(checks);
  const [step, setStep] = useState<Id>(initial);
  const stepIndex = steps.findIndex((item) => item.id === step);
  const next = () => {
    if (blocked) return;
    if (retry) {
      Keyboard.dismiss();
      void submit();
      return;
    }
    if ((step as string) !== 'review') {
      if (!checks.check(steps[stepIndex].fields)) return;
      Keyboard.dismiss();
      setStep(steps[stepIndex + 1].id);
      return;
    }
    const invalid = steps.find((item) => item.fields.some((key) => problems[key]));
    if (invalid) {
      setStep(invalid.id);
      checks.check(invalid.fields);
    } else if (checks.check()) {
      Keyboard.dismiss();
      void submit();
    }
  };
  const back = () => {
    checks.reset();
    Keyboard.dismiss();
    setStep(steps[stepIndex - 1].id);
  };
  return { step, stepIndex, validation, submit: next, back };
}

export function FormSteps({ label, steps, current, onSelect, reachable }: FormStepsProps) {
  const reveal = useContext(PageScroll);
  const previous = useRef(current);
  const selected = useRef<string | null>(null);
  const active = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    if (previous.current === current) return;
    previous.current = current;
    if (onSelect && selected.current !== current) return;
    selected.current = null;
    if (!onSelect) reveal(active.current);
    if (active.current) AccessibilityInfo.sendAccessibilityEvent(active.current, 'focus');
  }, [current, onSelect, reveal]);
  const look = useThemedStyles((theme) => ({
    steps: { flexDirection: 'row' as const, gap: theme.spacing.smd },
    step: {
      flex: 1,
      minWidth: 0,
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.smd,
      borderBottomWidth: 2,
      borderBottomColor: theme.colors.border.subtle,
    },
    current: { borderBottomColor: theme.colors.brand.mid },
    number: {
      width: 28,
      height: 28,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderRadius: 14,
      backgroundColor: theme.colors.surface.tertiary,
    },
    numberCurrent: { backgroundColor: theme.colors.brand.mid },
    digit: { fontFamily: theme.fontFamily.medium, fontSize: 12, color: theme.colors.text.muted },
    digitCurrent: { color: theme.colors.utility.white },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 12, lineHeight: 16, color: theme.colors.text.muted },
    labelCurrent: { color: theme.colors.text.primary },
    disabled: { opacity: 0.5 },
  }));
  return (
    <View accessibilityLabel={label} style={look.steps}>
      {steps.map((step, index) => {
        const here = step.id === current;
        const content = (
          <>
            <View style={[look.number, here && look.numberCurrent]}>
              <Text style={[look.digit, here && look.digitCurrent]}>{index + 1}</Text>
            </View>
            <Text style={[look.label, here && look.labelCurrent]}>{step.label}</Text>
          </>
        );
        if (onSelect && !here) {
          const open = reachable?.(step.id) ?? true;
          return (
            <TouchableOpacity
              key={step.id}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}. ${step.label}`}
              accessibilityState={{ disabled: !open }}
              disabled={!open}
              onPress={() => {
                selected.current = step.id;
                onSelect(step.id);
              }}
              style={[look.step, !open && look.disabled]}
            >
              {content}
            </TouchableOpacity>
          );
        }
        return (
          <View
            key={step.id}
            ref={here ? active : undefined}
            accessible
            accessibilityLabel={`${index + 1}. ${step.label}${here ? ', current step' : ''}`}
            style={[look.step, here && look.current]}
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}
