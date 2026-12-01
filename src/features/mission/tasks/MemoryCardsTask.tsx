import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";

import { shuffle, type MemoryCardsContent } from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useReducedMotion } from "~/hooks/useReducedMotion";
import { imageSource } from "~/lib/imageSource";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { ResultBanner } from "./Feedback";

/** How long a mismatched pair stays face-up — upstream's 900ms. */
const MISMATCH_MS = 900;

interface Card {
  key: string;
  pairId: string;
  face: "word" | "match";
  value: string;
}

/**
 * Port of upstream's `MemoryCardsTask`: a concentration game. Flip two cards
 * at a time to find a word and its match (translation or picture). A found
 * pair stays face-up; a mismatch flips back after a beat. Done when every
 * pair is found.
 */
export function MemoryCardsTask({ content, onComplete, actionLabel }: TaskProps<MemoryCardsContent>) {
  const t = useGameMessages().task;
  const { prompt, mode, pairs } = content;
  const [cards] = useState<Card[]>(() =>
    shuffle(
      pairs.flatMap((pair) => [
        { key: `${pair.id}-w`, pairId: pair.id, face: "word" as const, value: pair.word },
        { key: `${pair.id}-m`, pairId: pair.id, face: "match" as const, value: pair.match },
      ]),
    ),
  );
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const won = matched.size === pairs.length;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const flip = (card: Card) => {
    if (busy || matched.has(card.pairId) || flipped.includes(card.key)) return;

    const next = [...flipped, card.key];
    setFlipped(next);
    if (next.length < 2) return;

    const [a, b] = next.map((key) => cards.find((c) => c.key === key)!);
    if (a.pairId === b.pairId) {
      haptic("correct");
      setMatched((prev) => new Set(prev).add(a.pairId));
      setFlipped([]);
      return;
    }
    haptic("wrong");
    setBusy(true);
    timer.current = setTimeout(() => {
      setFlipped([]);
      setBusy(false);
    }, MISMATCH_MS);
  };

  return (
    <View style={styles.wrap}>
      <SlayText variant="h3" weight="600" style={styles.center}>
        {prompt}
      </SlayText>
      <SlayText variant="bodyStrong" weight="700" color={colors.cyan} style={styles.center} accessibilityLiveRegion="polite">
        Pairs found: {matched.size} of {pairs.length}
      </SlayText>

      <View style={styles.grid}>
        {cards.map((card, index) => {
          const isMatched = matched.has(card.pairId);
          const isUp = isMatched || flipped.includes(card.key);
          const isPicture = mode === "word-to-image" && card.face === "match";
          const picture = isPicture ? imageSource(card.value) : null;
          return (
            <FlipCard key={card.key} up={isUp} matched={isMatched}>
              <SlayPressable
                accessibilityRole="button"
                accessibilityLabel={
                  isUp ? (isPicture ? t.memoryPicture(index + 1) : card.value) : t.memoryCard(index + 1)
                }
                accessibilityState={{ disabled: isUp }}
                disabled={isUp}
                onPress={() => flip(card)}
                style={[styles.card, isUp ? (isMatched ? styles.matched : styles.up) : styles.down]}
              >
                {isUp ? (
                  isPicture ? (
                    picture ? <Image source={picture} style={styles.picture} contentFit="cover" /> : null
                  ) : (
                    <SlayText
                      variant="small"
                      weight="700"
                      color={isMatched ? colors.limeGreen : colors.white}
                      style={styles.center}
                    >
                      {card.value}
                    </SlayText>
                  )
                ) : (
                  <SlayText variant="h3" weight="900" color={alpha.white50}>
                    ?
                  </SlayText>
                )}
              </SlayPressable>
            </FlipCard>
          );
        })}
      </View>

      {won ? <ResultBanner ok>{t.memorySuccess}</ResultBanner> : null}

      <TaskActions>
        <SlayButton variant="green" size="lg" disabled={!won} onPress={() => onComplete()}>
          {actionLabel}
        </SlayButton>
      </TaskActions>
    </View>
  );
}

/**
 * Turns a card over: as it goes face-up or face-down it squeezes to an edge and
 * opens out again with its new face, and a found pair gives a little hop.
 */
function FlipCard({ up, matched, children }: { up: boolean; matched: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const turn = useSharedValue(1);
  const hop = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    turn.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 200 }));
  }, [up, reduced, turn]);

  useEffect(() => {
    if (reduced || !matched) return;
    hop.value = withSequence(withTiming(1.12, { duration: 140 }), withTiming(1, { duration: 160 }));
  }, [matched, reduced, hop]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: turn.value }, { scale: hop.value }] }));
  return <Animated.View style={[styles.slot, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  center: { textAlign: "center" },
  // Four cards a row, as upstream's `grid-cols-4`.
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 },
  slot: { width: "22%", aspectRatio: 3 / 4 },
  card: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radii.md,
    borderWidth: 2,
    padding: 4,
  },
  down: { borderColor: alpha.white15, backgroundColor: withAlpha(colors.purple, 0.3) },
  up: { borderColor: colors.cyan, backgroundColor: withAlpha(colors.cyan, 0.15) },
  matched: { borderColor: colors.limeGreen, backgroundColor: withAlpha(colors.limeGreen, 0.15) },
  picture: { width: "100%", height: "100%", borderRadius: radii.sm },
});
