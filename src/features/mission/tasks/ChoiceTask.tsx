import { useState, type ReactNode } from "react";
import { StyleSheet, View, type TextStyle, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { ResultBanner, useBump, usePopIn, useShake } from "./Feedback";

/** The letter badge on a list option, so "the answer is B" can be said aloud in class. */
const BADGES = "ABCDEFGHIJ";

/**
 * How the options are laid out — the four arrangements upstream's
 * single-choice tasks use.
 *
 * - `list`: full-width rows, left-aligned (quiz, cause → effect, emoji decode)
 * - `grid`: two big tiles per row (analogy, antonym, rhyme, odd one out, clock)
 * - `numbers`: four short tiles per row (counting)
 * - `replies`: chat bubbles from the right (dialogue choice)
 */
export type ChoiceLayout = "list" | "grid" | "numbers" | "replies";

export interface ChoiceTaskProps extends Omit<TaskProps<unknown>, "content"> {
  /** What sits above the options. Receives whether the student has answered. */
  header: (answered: boolean) => ReactNode;
  options: readonly string[];
  correctIndex: number;
  layout: ChoiceLayout;
  /** Upstream's per-task praise, e.g. "Sharp thinking! 🎉". */
  successText: string;
  /** Defaults to the shared "Not quite — the answer is highlighted." */
  failText?: string;
  /** Shown under the verdict once answered, e.g. a dialogue's translation. */
  footnote?: string | null;
}

/**
 * The shape upstream's single-choice tasks share, written once: a header,
 * options that lock on the first tap, the correct option turning green and a
 * wrong pick pink, the task's own verdict line, then the action button —
 * enabled only once the student has answered. Every one of them reports a
 * plain completion; getting it right earns nothing extra (AGENTS.md).
 */
export function ChoiceTask({
  header,
  options,
  correctIndex,
  layout,
  successText,
  failText,
  footnote,
  onComplete,
  actionLabel,
}: ChoiceTaskProps) {
  const t = useGameMessages().task;
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === correctIndex;
  const look = LAYOUTS[layout];

  return (
    <View style={styles.wrap}>
      {header(answered)}

      <View style={look.container} accessibilityRole="radiogroup">
        {options.map((option, index) => (
          <ChoiceOption
            // Options are plain strings and may repeat; their position is their identity.
            key={index}
            index={index}
            option={option}
            look={look}
            badge={layout === "list" ? BADGES[index] : undefined}
            answered={answered}
            selected={selected === index}
            correct={index === correctIndex}
            onPick={() => {
              haptic(index === correctIndex ? "correct" : "wrong");
              setSelected(index);
            }}
          />
        ))}
      </View>

      {answered ? (
        <ResultBanner ok={isCorrect} footnote={footnote}>
          {isCorrect ? successText : (failText ?? t.wrongHighlighted)}
        </ResultBanner>
      ) : null}

      <TaskActions>
        <SlayButton variant="green" size="lg" disabled={!answered} onPress={() => onComplete()}>
          {actionLabel}
        </SlayButton>
      </TaskActions>
    </View>
  );
}

/**
 * One option: it pops in a beat after the one before, and once answered the
 * right one bumps and a wrong pick shakes, so the result is felt, not just read.
 */
function ChoiceOption({
  index,
  option,
  look,
  badge,
  answered,
  selected,
  correct,
  onPick,
}: {
  index: number;
  option: string;
  look: LayoutLook;
  badge?: string;
  answered: boolean;
  selected: boolean;
  correct: boolean;
  onPick: () => void;
}) {
  const revealCorrect = answered && correct;
  const revealWrong = answered && selected && !correct;
  const pop = usePopIn(index * 70);
  const shake = useShake(revealWrong ? 1 : 0);
  const bump = useBump(revealCorrect ? 1 : 0, 1.05);
  const tone = revealCorrect ? colors.limeGreen : revealWrong ? colors.neonPink : colors.white;

  return (
    <Animated.View style={[look.cell, pop]}>
      <Animated.View style={[shake, bump]}>
        <SlayPressable
          accessibilityRole="radio"
          accessibilityState={{ checked: selected, disabled: answered }}
          accessibilityLabel={option}
          disabled={answered}
          onPress={onPick}
          style={({ pressed }) => [
            styles.option,
            look.option,
            badge ? styles.withBadge : null,
            revealCorrect ? styles.correct : revealWrong ? styles.wrong : look.idle,
            pressed && !answered && styles.pressed,
          ]}
        >
          {badge ? (
            <View
              style={[styles.badge, revealCorrect || revealWrong ? { borderColor: tone } : null]}
              accessible={false}
            >
              <SlayText variant="small" weight="900" color={revealCorrect || revealWrong ? tone : alpha.white60}>
                {revealCorrect ? "✓" : revealWrong ? "✗" : badge}
              </SlayText>
            </View>
          ) : null}
          <SlayText
            variant={look.text.variant}
            weight={look.text.weight}
            color={tone}
            style={[look.label, badge ? styles.shrink : null]}
          >
            {option}
          </SlayText>
        </SlayPressable>
      </Animated.View>
    </Animated.View>
  );
}

interface LayoutLook {
  /** Sizes the option inside the options container — a grid tile's share of the row. */
  cell: ViewStyle;
  container: ViewStyle;
  option: ViewStyle;
  idle: ViewStyle;
  label: TextStyle;
  text: { variant: "body" | "bodyStrong" | "h3"; weight: "500" | "700" | "900" };
}

const idle: ViewStyle = { borderColor: alpha.white15, backgroundColor: alpha.white5 };
const tileRow: ViewStyle = { flexDirection: "row", flexWrap: "wrap", gap: 12 };

const LAYOUTS: Record<ChoiceLayout, LayoutLook> = {
  list: {
    container: { gap: 12 },
    cell: {},
    option: { minHeight: 56, paddingHorizontal: 20, paddingVertical: 16 },
    idle,
    label: {},
    text: { variant: "body", weight: "500" },
  },
  grid: {
    container: tileRow,
    // Two per row: half the row less half the gap.
    cell: { flexBasis: "47%", flexGrow: 1 },
    option: { minHeight: 72, alignItems: "center", paddingHorizontal: 16, paddingVertical: 24 },
    idle,
    label: { textAlign: "center" },
    text: { variant: "bodyStrong", weight: "700" },
  },
  numbers: {
    container: tileRow,
    cell: { flexBasis: "21%", flexGrow: 1 },
    option: { minHeight: 64, alignItems: "center", paddingVertical: 20 },
    idle,
    label: { textAlign: "center" },
    text: { variant: "h3", weight: "900" },
  },
  replies: {
    container: { alignItems: "flex-end", gap: 8 },
    cell: { maxWidth: "85%" },
    // The speech bubble's tail sits top-right, as upstream's rounded-tr-sm.
    option: { paddingHorizontal: 16, paddingVertical: 12, borderTopRightRadius: 4 },
    idle: { borderColor: withAlpha(colors.cyan, 0.4), backgroundColor: withAlpha(colors.cyan, 0.1) },
    label: {},
    text: { variant: "body", weight: "500" },
  },
};

const styles = StyleSheet.create({
  wrap: {
    gap: 24,
  },
  option: {
    justifyContent: "center",
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  correct: {
    borderColor: colors.limeGreen,
    backgroundColor: withAlpha(colors.limeGreen, 0.15),
  },
  wrong: {
    borderColor: colors.neonPink,
    backgroundColor: withAlpha(colors.neonPink, 0.15),
  },
  pressed: {
    borderColor: alpha.white40,
  },
  withBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 14,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: alpha.white20,
    alignItems: "center",
    justifyContent: "center",
  },
  shrink: {
    flexShrink: 1,
  },
});
