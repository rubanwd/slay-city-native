import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import {
  isListenCatchSolved,
  LISTEN_CATCH_HINT_AFTER,
  listenCatchTiles,
  type ListenCatchContent,
} from "@slay/core";
import { alpha, colors } from "@slay/tokens";

import { SlayButton, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { useSpeaker } from "../useSpeaker";
import { Chip, ChipRow, Tray, TrayPlaceholder, Verdict } from "./ArrangeParts";
import { useShake } from "./Feedback";
import { SpeakerButtons } from "./SpeakerButtons";

/**
 * Port of upstream's `ListenCatchTask`: hear a sentence you never see, tap the
 * word tiles into the order you heard — distractors included. A full wrong
 * answer shakes and empties the tray; after two of them the sentence appears
 * as a hint. What counts as solved is `isListenCatchSolved` from `@slay/core`.
 */
export function ListenCatchTask({ content, onComplete, actionLabel }: TaskProps<ListenCatchContent>) {
  const t = useGameMessages().task;
  const { prompt, sentence, words, audioUrl, translation } = content;
  const tiles = useMemo(() => listenCatchTiles(content), [content]);
  const say = useSpeaker();

  const [placed, setPlaced] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState(false);
  // The phone couldn't say the sentence: show it, so the task can still be done.
  const [silent, setSilent] = useState(false);
  const shake = useShake(misses);

  const solved = isListenCatchSolved(content, tiles, placed);
  const text = (id: number) => tiles.find((t) => t.id === id)?.text ?? "";

  const place = (id: number) => {
    const next = [...placed, id];
    setWrong(false);
    if (next.length === words.length && !isListenCatchSolved(content, tiles, next)) {
      haptic("wrong");
      setMisses((m) => m + 1);
      setWrong(true);
      setPlaced([]);
      return;
    }
    setPlaced(next);
  };

  return (
    <View style={styles.wrap}>
      <SlayText variant="h3" weight="600" style={styles.center}>
        {prompt}
      </SlayText>

      <SpeakerButtons
        label={t.theSentence}
        onPlay={() => say(sentence, { audioUrl, onError: () => setSilent(true) })}
        onPlaySlow={() => say(sentence, { audioUrl, slow: true, onError: () => setSilent(true) })}
      />

      {silent && !solved ? (
        <SlayText variant="small" color={alpha.white60} style={styles.center}>
          {t.listenCatchSilent(sentence)}
        </SlayText>
      ) : solved || misses >= LISTEN_CATCH_HINT_AFTER ? (
        <SlayText variant="small" color={solved ? colors.limeGreen : alpha.white60} style={styles.center}>
          {solved ? sentence : t.listenCatchHint(sentence)}
        </SlayText>
      ) : null}

      <Animated.View style={shake}>
        <Tray style={wrong ? styles.trayWrong : solved ? styles.traySolved : undefined}>
          {placed.length === 0 ? (
            wrong ? (
              <SlayText variant="body" color={colors.neonPink}>
                {t.listenCatchFail}
              </SlayText>
            ) : (
              <TrayPlaceholder>{t.listenCatchEmpty}</TrayPlaceholder>
            )
          ) : (
            placed.map((id, index) => (
              <Chip
                key={id}
                label={text(id)}
                state={solved ? "solved" : "placed"}
                disabled={solved}
                accessibilityLabel={t.remove(text(id))}
                onPress={() => setPlaced((prev) => prev.filter((_, i) => i !== index))}
              />
            ))
          )}
        </Tray>
      </Animated.View>

      <ChipRow>
        {tiles.map((tile) => {
          const used = placed.includes(tile.id);
          return (
            <Chip
              key={tile.id}
              label={tile.text}
              state={used ? "used" : "pool"}
              disabled={used || solved}
              onPress={() => place(tile.id)}
            />
          );
        })}
      </ChipRow>

      {solved ? (
        <View style={styles.done}>
          <Verdict ok>{misses === 0 ? t.listenCatchSuccess : t.listenCatchSuccessAlt}</Verdict>
          {translation ? (
            <SlayText variant="small" color={alpha.white50} style={styles.center}>
              {translation}
            </SlayText>
          ) : null}
        </View>
      ) : null}

      <TaskActions>
        <SlayButton variant="green" size="lg" disabled={!solved} onPress={() => onComplete()}>
          {actionLabel}
        </SlayButton>
      </TaskActions>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  center: { textAlign: "center" },
  done: { gap: 8 },
  trayWrong: { borderColor: colors.neonPink },
  traySolved: { borderColor: colors.limeGreen },
});
