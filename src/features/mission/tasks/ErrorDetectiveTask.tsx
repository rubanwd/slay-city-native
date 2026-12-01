import { useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  ERROR_DETECTIVE_HINT_AFTER,
  errorDetectiveFixedWords,
  isErrorFix,
  type ErrorDetectiveContent,
} from "@slay/core";
import { alpha, colors, radii } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { useSpeaker } from "../useSpeaker";
import { AnswerInput } from "./AnswerInput";
import { Chip, ChipRow, Verdict } from "./ArrangeParts";

type Phase = "find" | "fix" | "done";

/**
 * Port of upstream's `ErrorDetectiveTask`: tap the one wrong word in the
 * sentence (after two misses it is outlined), then pick — or type — the word
 * that fixes it. The fixed sentence can be heard, with the authored rule.
 */
export function ErrorDetectiveTask({ content, onComplete, actionLabel }: TaskProps<ErrorDetectiveContent>) {
  const messages = useGameMessages();
  const t = messages.task;
  const { prompt, words, errorIndex, options, explanation, translation } = content;
  const hasOptions = options.length >= 2;
  const say = useSpeaker();

  const [phase, setPhase] = useState<Phase>("find");
  const [missedWords, setMissedWords] = useState<number[]>([]);
  const [wrongOptions, setWrongOptions] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const [typedWrong, setTypedWrong] = useState(false);
  const [fixMisses, setFixMisses] = useState(0);

  const fixed = errorDetectiveFixedWords(content);
  const shown = phase === "done" ? fixed : words;
  const hint = phase === "find" && missedWords.length >= ERROR_DETECTIVE_HINT_AFTER;
  const flawless = missedWords.length === 0 && fixMisses === 0;

  const tapWord = (index: number) => {
    if (index === errorIndex) {
      haptic("correct");
      setPhase("fix");
      return;
    }
    haptic("wrong");
    setMissedWords((m) => (m.includes(index) ? m : [...m, index]));
  };

  const tryFix = (candidate: string, optionIndex?: number) => {
    if (isErrorFix(content, candidate)) {
      setPhase("done");
      return;
    }
    haptic("wrong");
    setFixMisses((n) => n + 1);
    if (optionIndex !== undefined) setWrongOptions((w) => [...w, optionIndex]);
    else setTypedWrong(true);
  };

  const wordState = (index: number) => {
    const isError = index === errorIndex;
    if (phase === "done" && isError) return "solved";
    if (phase === "fix" && isError) return "wrong";
    if (missedWords.includes(index)) return "used";
    if (hint && isError) return "selected";
    return "pool";
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <SlayText variant="h3" weight="600" style={styles.center}>
          {prompt}
        </SlayText>
        <SlayText variant="small" color={alpha.white50} style={styles.center}>
          {phase === "find" ? t.errorDetectiveFind : phase === "fix" ? t.errorDetectiveFix : t.errorDetectiveFixed}
        </SlayText>
      </View>

      <View style={styles.sentence}>
        <ChipRow>
          {shown.map((word, index) => (
            <Chip
              key={index}
              label={word}
              state={wordState(index)}
              disabled={phase !== "find" || missedWords.includes(index)}
              onPress={() => tapWord(index)}
            />
          ))}
        </ChipRow>
      </View>

      {phase === "find" && missedWords.length > 0 ? (
        <SlayText variant="small" color={colors.neonPink} style={styles.center}>
          {hint ? t.errorDetectiveLook : t.errorDetectiveFine}
        </SlayText>
      ) : null}

      {phase === "fix" && hasOptions ? (
        <ChipRow gap={12}>
          {options.map((option, index) => (
            <Chip
              key={index}
              label={option}
              state={wrongOptions.includes(index) ? "wrong" : "pool"}
              disabled={wrongOptions.includes(index)}
              onPress={() => tryFix(option, index)}
            />
          ))}
        </ChipRow>
      ) : null}

      {phase === "fix" && !hasOptions ? (
        <View style={styles.typed}>
          <AnswerInput
            accessibilityLabel={t.errorDetectiveLabel}
            value={typed}
            onChangeText={(value) => {
              setTyped(value);
              setTypedWrong(false);
            }}
            placeholder={t.errorDetectivePlaceholder}
            autoCapitalize="none"
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => typed.trim() && tryFix(typed)}
            state={typedWrong ? "wrong" : "idle"}
          />
          {typedWrong ? (
            <SlayText variant="small" color={colors.neonPink} style={styles.center}>
              {t.errorDetectiveFail}
            </SlayText>
          ) : null}
        </View>
      ) : null}

      {phase === "done" ? (
        <View style={styles.done}>
          <Verdict ok>{flawless ? t.errorDetectiveSuccessWord : t.errorDetectiveSuccess}</Verdict>
          {explanation ? (
            <SlayText variant="small" color={alpha.white80} style={styles.center}>
              {explanation}
            </SlayText>
          ) : null}
          {translation ? (
            <SlayText variant="small" color={alpha.white50} style={styles.center}>
              {translation}
            </SlayText>
          ) : null}
          <SlayPressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => say(fixed.join(" "))}
            style={styles.hear}
          >
            <SlayText variant="label" color={colors.cyan}>
              🔊 Hear it right
            </SlayText>
          </SlayPressable>
        </View>
      ) : null}

      <TaskActions>
        {phase === "fix" && !hasOptions ? (
          <SlayButton variant="pink" size="lg" disabled={typed.trim() === ""} onPress={() => tryFix(typed)}>
            {messages.common.check}
          </SlayButton>
        ) : (
          <SlayButton variant="green" size="lg" disabled={phase !== "done"} onPress={() => onComplete()}>
            {actionLabel}
          </SlayButton>
        )}
      </TaskActions>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  head: { gap: 4 },
  center: { textAlign: "center" },
  sentence: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: alpha.white15,
    backgroundColor: alpha.white5,
    padding: 16,
  },
  typed: { gap: 12 },
  done: { gap: 8, alignItems: "stretch" },
  hear: { alignSelf: "center", minHeight: 44, justifyContent: "center" },
});
