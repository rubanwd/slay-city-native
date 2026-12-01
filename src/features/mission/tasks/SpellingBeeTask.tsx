import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { normalizeAnswer, type SpellingBeeContent } from "@slay/core";
import { alpha, colors, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { ResultBanner } from "./Feedback";
import { useSpokenWord } from "../useSpokenWord";
import { AnswerInput } from "./AnswerInput";
import { VolumeHint } from "./SpeakerButtons";

/**
 * Port of upstream's `SpellingBeeTask`: hear the word — the authored clip, or
 * the device's speech synthesis — and type its spelling. The check is case-
 * and space-insensitive (`normalizeAnswer` from `@slay/core`).
 *
 * The keyboard offers no corrections or suggestions and starts lowercase
 * (WP-3.5 AC2–3); the return key checks the answer (AC4).
 */
export function SpellingBeeTask({ content, onComplete, actionLabel }: TaskProps<SpellingBeeContent>) {
  const messages = useGameMessages();
  const t = messages.task;
  const { word, audioUrl, translation, prompt } = content;
  const speak = useSpokenWord(word, audioUrl);
  const [played, setPlayed] = useState(0);
  const play = () => {
    setPlayed((n) => n + 1);
    speak();
  };
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);

  const isCorrect = normalizeAnswer(typed) === normalizeAnswer(word);
  const canCheck = typed.trim() !== "";

  const check = () => {
    if (!canCheck) return;
    haptic(isCorrect ? "correct" : "wrong");
    setChecked(true);
  };

  const retry = () => {
    setChecked(false);
    setTyped("");
  };

  return (
    <View style={styles.wrap}>
      <SlayText variant="h3" weight="600" style={styles.center}>
        {prompt}
      </SlayText>

      <View style={styles.speaker}>
        <SlayPressable
          accessibilityRole="button"
          accessibilityLabel={t.play(t.theWord)}
          haptic
          onPress={play}
          style={({ pressed }) => [styles.speakerButton, pressed && styles.pressed]}
        >
          <SlayText variant="display" accessible={false}>
            🔊
          </SlayText>
        </SlayPressable>
        <SlayText variant="small" color={alpha.white50} style={styles.center}>
          {t.spellingBeeAgain}
        </SlayText>
        <VolumeHint played={played} what={t.theWord} />
      </View>

      <AnswerInput
        accessibilityLabel={t.spellingBeeLabel}
        value={typed}
        onChangeText={(text) => !checked && setTyped(text)}
        placeholder={t.spellingBeePlaceholder}
        editable={!(checked && isCorrect)}
        autoCapitalize="none"
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={check}
        state={checked ? (isCorrect ? "right" : "wrong") : "idle"}
      />

      {checked ? (
        <ResultBanner ok={isCorrect}>
          {isCorrect
            ? translation
              ? t.spellingBeeSuccess(translation)
              : t.correct
            : t.spellingBeeFail(word)}
        </ResultBanner>
      ) : null}

      <TaskActions>
        {!checked ? (
          <SlayButton variant="pink" size="lg" disabled={!canCheck} onPress={check}>
            {messages.common.check}
          </SlayButton>
        ) : isCorrect ? (
          <SlayButton variant="green" size="lg" onPress={() => onComplete()}>
            {actionLabel}
          </SlayButton>
        ) : (
          <SlayButton variant="pink" size="lg" onPress={retry}>
            {messages.common.retry}
          </SlayButton>
        )}
      </TaskActions>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  center: { textAlign: "center" },
  speaker: { alignItems: "center", gap: 8 },
  speakerButton: {
    width: 96,
    height: 96,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.cyan,
    backgroundColor: withAlpha(colors.cyan, 0.1),
  },
  pressed: { transform: [{ scale: 0.95 }] },
});
