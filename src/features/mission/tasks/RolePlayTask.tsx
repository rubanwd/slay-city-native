import { useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  chooseRolePlayReply,
  isRolePlayOver,
  startRolePlay,
  type RolePlayContent,
  type RolePlayLine,
} from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { useSpeaker } from "../useSpeaker";
import { PopIn, ResultBanner } from "./Feedback";

/**
 * Port of upstream's `RolePlayTask`: an authored, branching conversation with
 * a character, as a chat. A reply that doesn't fit gets the character's
 * reaction and another try; one that does moves the conversation on. Each new
 * character line is read aloud as it arrives, and tapping a bubble repeats it.
 * The conversation rules are `startRolePlay` / `chooseRolePlayReply` from
 * `@slay/core`.
 */
export function RolePlayTask({ content, onComplete, actionLabel }: TaskProps<RolePlayContent>) {
  const t = useGameMessages().task;
  const { prompt, scene, character, characterEmoji, nodes } = content;
  const [state, setState] = useState(() => startRolePlay(content));
  const say = useSpeaker();

  const over = isRolePlayOver(state);
  const replies = state.nodeId ? nodes[state.nodeId].replies : [];
  const before = state.transcript.at(-2);
  const lastMissed = before?.from === "student" && !before.ok;

  const pick = (index: number) => {
    const next = chooseRolePlayReply(content, state, index);
    const reply = replies[index];
    haptic(reply?.ok ? "correct" : "wrong");
    const heard = next.transcript.at(-1);
    if (heard?.from === "character") say(heard.text);
    setState(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        {scene ? (
          <SlayText variant="label" color={alpha.white50} style={styles.center}>
            📍 {scene}
          </SlayText>
        ) : null}
        <SlayText variant="h3" weight="600" style={styles.center}>
          {prompt}
        </SlayText>
      </View>

      <View style={styles.chat}>
        {state.transcript.map((line, index) => (
          <Bubble
            key={index}
            line={line}
            character={character}
            emoji={characterEmoji}
            onHear={() => say(line.text)}
          />
        ))}
      </View>

      {!over ? (
        <View style={styles.replies} accessibilityLabel={t.rolePlayYourReplies}>
          {lastMissed ? (
            <SlayText variant="small" color={colors.neonPink} style={styles.center}>
              {t.rolePlayRetry}
            </SlayText>
          ) : null}
          {replies.map((reply, index) => (
            <PopIn key={`${state.nodeId}-${index}`} delayMs={index * 70} style={styles.replyCell}>
              <SlayPressable
                accessibilityRole="button"
                accessibilityLabel={reply.text}
                onPress={() => pick(index)}
                style={({ pressed }) => [styles.reply, pressed && styles.pressed]}
              >
                <SlayText variant="body" weight="500">
                  {reply.text}
                </SlayText>
              </SlayPressable>
            </PopIn>
          ))}
        </View>
      ) : (
        <ResultBanner ok>{state.misses === 0 ? t.rolePlaySuccess : t.rolePlaySuccessAlt}</ResultBanner>
      )}

      <TaskActions>
        <SlayButton variant="green" size="lg" disabled={!over} onPress={() => onComplete()}>
          {actionLabel}
        </SlayButton>
      </TaskActions>
    </View>
  );
}

function Bubble({
  line,
  character,
  emoji,
  onHear,
}: {
  line: RolePlayLine;
  character: string;
  emoji: string;
  onHear: () => void;
}) {
  const t = useGameMessages().task;
  if (line.from === "student") {
    return (
      <PopIn style={styles.mine}>
        <View style={[styles.bubble, styles.mineBubble, !line.ok && styles.missBubble]}>
          <SlayText variant="body" weight="500" color={line.ok ? colors.white : colors.neonPink}>
            {line.text}
          </SlayText>
        </View>
      </PopIn>
    );
  }
  return (
    <PopIn style={styles.theirs}>
      <View style={styles.avatar} accessible={false}>
        <SlayText variant="bodyStrong">{emoji}</SlayText>
      </View>
      <View style={styles.speech}>
        <SlayText variant="label" color={alpha.white50}>
          {character}
        </SlayText>
        <SlayPressable
          accessibilityRole="button"
          accessibilityLabel={t.rolePlayHear(line.text)}
          onPress={onHear}
          style={[styles.bubble, styles.theirBubble]}
        >
          <SlayText variant="bodyStrong">
            {line.text} <SlayText variant="small" color={alpha.white50}>🔊</SlayText>
          </SlayText>
        </SlayPressable>
        {line.translation ? (
          <SlayText variant="small" color={alpha.white50}>
            {line.translation}
          </SlayText>
        ) : null}
      </View>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  head: { gap: 4 },
  center: { textAlign: "center" },
  chat: {
    gap: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: alpha.white10,
    backgroundColor: withAlpha(colors.black, 0.2),
    padding: 12,
  },
  theirs: { flexDirection: "row", alignItems: "flex-start", gap: 8, maxWidth: "90%" },
  mine: { alignSelf: "flex-end", maxWidth: "85%" },
  avatar: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: alpha.white10,
  },
  speech: { flexShrink: 1, gap: 4 },
  bubble: { borderRadius: radii.lg, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  theirBubble: { borderTopLeftRadius: 4, borderColor: alpha.white15, backgroundColor: alpha.white5 },
  mineBubble: {
    borderTopRightRadius: 4,
    borderColor: withAlpha(colors.cyan, 0.5),
    backgroundColor: withAlpha(colors.cyan, 0.15),
  },
  missBubble: { borderColor: withAlpha(colors.neonPink, 0.5), backgroundColor: withAlpha(colors.neonPink, 0.1) },
  replies: { gap: 8, alignItems: "flex-end" },
  replyCell: { maxWidth: "85%" },
  reply: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: radii.lg,
    borderTopRightRadius: 4,
    borderWidth: 1,
    borderColor: withAlpha(colors.cyan, 0.4),
    backgroundColor: withAlpha(colors.cyan, 0.1),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
