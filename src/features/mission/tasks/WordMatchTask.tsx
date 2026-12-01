import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import {
  STAR_KIND,
  cloneBoard,
  createBoard,
  createContext,
  findHint,
  goalsMet,
  isAdjacent,
  pickTargets,
  playMove,
  type Pos,
  type WordMatchBoard,
  type WordMatchContent,
  type WordMatchContext,
  type WordMatchGoal,
  type WordMatchStep,
  type WordMatchTile,
  type WordMatchWord,
} from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { useReducedMotion } from "~/hooks/useReducedMotion";
import { haptic } from "~/lib/haptics";
import { imageSource } from "~/lib/imageSource";
import { useGameMessages } from "~/lib/locale";

import { TaskActions } from "../TaskActions";
import type { TaskProps } from "../taskContract";
import { useSpeaker } from "../useSpeaker";

/** Tile colour per word kind — the same order as upstream's `KIND_STYLES`. */
const KIND_COLOURS = [
  { bg: colors.neonPink, fg: colors.white },
  { bg: colors.limeGreen, fg: colors.black },
  { bg: colors.cyan, fg: colors.black },
  { bg: colors.purple, fg: colors.white },
  { bg: colors.neonOrange, fg: colors.black },
  { bg: colors.white, fg: colors.black },
];

const SWAP_MS = 180;
const POP_MS = 250;
const EXTRA_MOVES = 5;
const HINT_DELAY_MS = 6000;
/** Space between tiles. */
const GAP = 3;
/** How far a finger travels, as a share of a tile, before it counts as a swipe. */
const SWIPE_SHARE = 0.35;
/** The rest of the mission screen around the board (header, goals, prompt, button). */
const CHROME_HEIGHT = 520;

type Phase = "idle" | "busy" | "won" | "lost";

interface ViewTile {
  tile: WordMatchTile;
  row: number;
  col: number;
  instant?: boolean;
  popping?: boolean;
  ms?: number;
}

type Effect =
  | { id: number; type: "label"; text: string; row: number; col: number }
  | { id: number; type: "beam"; axis: "row" | "col"; index: number }
  | { id: number; type: "ring"; row: number; col: number }
  | { id: number; type: "banner"; text: string };
type NewEffect = Effect extends infer E ? (E extends Effect ? Omit<E, "id"> : never) : never;

const toView = (board: WordMatchBoard): ViewTile[] =>
  board.flatMap((cells, row) => cells.flatMap((tile, col) => (tile ? [{ tile, row, col }] : [])));

const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

/**
 * Port of upstream's `WordMatchTask`: a match-three board built from the
 * mission's words. Every tile kind is one word — a picture board with goals
 * named in English (or only spoken, in listen mode), or an English-word board
 * with translated goals — so the student has to know what a word means to know
 * which tiles to go after. Each match shows and says the word it cleared.
 *
 * The rules are `wordMatch.ts` from `@slay/core`, shared with the web; this
 * screen animates the steps a move resolves into on the UI thread (swap → pop
 * → fall → refill, wave after wave) and reports completion once every goal is
 * collected. Running out of moves offers five more once, then a fresh board,
 * so a mission is never blocked.
 */
export function WordMatchTask({ content, onComplete, actionLabel }: TaskProps<WordMatchContent>) {
  // `t` is a tile in this file's map callbacks, so the dictionary goes by name.
  const copy = useGameMessages();
  const taskCopy = copy.task;
  const { words, goalMode, perTarget, prompt } = content;
  const kinds = words.length;
  const picturesOnTiles = goalMode !== "translation";
  const reduced = useReducedMotion();
  const speak = useSpeaker();

  const [ctx] = useState<WordMatchContext>(() => createContext(kinds));
  const [targets] = useState(() => pickTargets(kinds, content.targetCount));
  const goals: WordMatchGoal[] = useMemo(
    () => targets.map((kind) => ({ kind, need: perTarget })),
    [targets, perTarget]
  );

  const [firstBoard] = useState(() => createBoard(ctx));
  const boardRef = useRef<WordMatchBoard>(firstBoard);

  const [view, setView] = useState<ViewTile[]>(() => toView(firstBoard));
  const [collected, setCollected] = useState<number[]>(() => Array(kinds).fill(0));
  const [movesLeft, setMovesLeft] = useState(content.moves);
  const [phase, setPhase] = useState<Phase>("idle");
  const [selected, setSelected] = useState<Pos | null>(null);
  const [hintIds, setHintIds] = useState<number[]>([]);
  const [shaking, setShaking] = useState<number[]>([]);
  const [effects, setEffects] = useState<Effect[]>([]);
  const [bumps, setBumps] = useState<number[]>(() => Array(kinds).fill(0));
  const [extraUsed, setExtraUsed] = useState(false);

  const alive = useRef(true);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    alive.current = true;
    const pending = timers.current;
    return () => {
      alive.current = false;
      pending.forEach(clearTimeout);
    };
  }, []);

  const wait = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => {
          timers.current.delete(id);
          resolve();
        }, ms);
        timers.current.add(id);
      }),
    []
  );

  const effectId = useRef(0);
  const addEffect = useCallback(
    (effect: NewEffect, ms: number) => {
      const id = ++effectId.current;
      setEffects((list) => [...list, { ...effect, id } as Effect]);
      void wait(ms).then(() => {
        if (alive.current) setEffects((list) => list.filter((e) => e.id !== id));
      });
    },
    [wait]
  );

  // After a while without a move, wiggle one that works.
  useEffect(() => {
    if (phase !== "idle") return;
    const id = setTimeout(() => {
      const board = boardRef.current;
      const hint = findHint(board);
      setHintIds(hint ? hint.map((p) => board[p.row][p.col]!.id) : []);
    }, HINT_DELAY_MS);
    return () => clearTimeout(id);
  }, [phase, view]);

  const animateStep = useCallback(
    async (step: WordMatchStep, index: number, counts: number[]) => {
      const clearedIds = new Set(step.cleared.map((c) => c.tile.id));
      const upgraded = new Map(step.upgraded.map((u) => [u.tile.id, u.tile]));
      setView((tiles) =>
        tiles.map((t) =>
          clearedIds.has(t.tile.id)
            ? { ...t, popping: true }
            : upgraded.has(t.tile.id)
              ? { ...t, tile: upgraded.get(t.tile.id)! }
              : t
        )
      );
      haptic(index === 0 ? "tap" : "tick");

      const byKind = new Map<number, { row: number; col: number; n: number }>();
      for (const { tile, pos } of step.cleared) {
        if (tile.kind === STAR_KIND) continue;
        const acc = byKind.get(tile.kind) ?? { row: 0, col: 0, n: 0 };
        byKind.set(tile.kind, { row: acc.row + pos.row, col: acc.col + pos.col, n: acc.n + 1 });
      }
      const ranked = [...byKind].sort((a, b) => b[1].n - a[1].n);
      ranked
        .slice(0, 3)
        .forEach(([kind, acc]) =>
          addEffect(
            { type: "label", text: words[kind].word, row: acc.row / acc.n, col: acc.col / acc.n },
            1100
          )
        );
      if (index === 0 && ranked.length > 0) speak(words[ranked[0][0]].word);
      for (const blast of step.blasts) {
        if (blast.special === "row" || blast.special === "col") {
          addEffect(
            {
              type: "beam",
              axis: blast.special,
              index: blast.special === "row" ? blast.pos.row : blast.pos.col,
            },
            420
          );
        } else {
          addEffect({ type: "ring", row: blast.pos.row, col: blast.pos.col }, 460);
        }
      }
      if (step.blasts.length) haptic("correct");
      if (index > 0) addEffect({ type: "banner", text: taskCopy.wordMatchCombo(index + 1) }, 800);

      const bumped: number[] = [];
      for (const { tile } of step.cleared) {
        if (tile.kind < 0) continue;
        counts[tile.kind]++;
        if (targets.includes(tile.kind) && !bumped.includes(tile.kind)) bumped.push(tile.kind);
      }
      setCollected(counts.slice());
      setBumps((b) => b.map((n, kind) => (bumped.includes(kind) ? n + 1 : n)));

      await wait(reduced ? 60 : POP_MS);
      if (!alive.current) return;

      const added = new Map(step.added.map((a) => [a.tile.id, a]));
      const fell = new Map(step.fell.map((f) => [f.id, f]));
      const settled = toView(step.board);
      setView(
        settled.map((t) =>
          added.has(t.tile.id) ? { ...t, row: added.get(t.tile.id)!.fromRow, instant: true } : t
        )
      );
      await nextFrame();
      if (!alive.current) return;
      let longest = 0;
      setView(
        settled.map((t) => {
          const distance = added.has(t.tile.id)
            ? t.row - added.get(t.tile.id)!.fromRow
            : fell.has(t.tile.id)
              ? t.row - fell.get(t.tile.id)!.from.row
              : 0;
          const ms = distance ? 140 + 55 * distance : SWAP_MS;
          longest = Math.max(longest, distance ? ms : 0);
          return { ...t, ms };
        })
      );
      await wait(reduced ? 80 : longest + 40);
    },
    [addEffect, reduced, speak, targets, wait, words, taskCopy]
  );

  const play = useCallback(
    async (a: Pos, b: Pos) => {
      if (phase !== "idle") return;
      setSelected(null);
      setHintIds([]);
      const board = boardRef.current;
      const result = playMove(board, a, b, ctx);

      if (!result) {
        const tryBoard = cloneBoard(board);
        const t = tryBoard[a.row][a.col];
        tryBoard[a.row][a.col] = tryBoard[b.row][b.col];
        tryBoard[b.row][b.col] = t;
        setPhase("busy");
        haptic("wrong");
        setView(toView(tryBoard));
        await wait(SWAP_MS);
        if (!alive.current) return;
        setView(toView(board));
        setShaking([board[a.row][a.col]!.id, board[b.row][b.col]!.id]);
        await wait(SWAP_MS + 120);
        if (!alive.current) return;
        setShaking([]);
        setPhase("idle");
        return;
      }

      setPhase("busy");
      const moves = movesLeft - 1;
      setMovesLeft(moves);
      setView(toView(result.swapped));
      await wait(SWAP_MS + 10);

      const counts = collected.slice();
      for (const [index, step] of result.steps.entries()) {
        if (!alive.current) return;
        await animateStep(step, index, counts);
      }
      if (!alive.current) return;
      if (result.shuffled) {
        addEffect({ type: "banner", text: taskCopy.wordMatchShuffle }, 900);
        setView(toView(result.shuffled).map((t) => ({ ...t, ms: 450 })));
        await wait(500);
      }
      boardRef.current = result.board;
      setView(toView(result.board));

      if (goalsMet(goals, counts)) {
        haptic("correct");
        setPhase("won");
      } else if (moves <= 0) {
        haptic("wrong");
        setPhase("lost");
      } else setPhase("idle");
    },
    [addEffect, animateStep, collected, ctx, goals, movesLeft, phase, wait, taskCopy]
  );

  /* ── Layout & input ─────────────────────────────────────────────────────── */

  const { height: windowHeight } = useWindowDimensions();
  const [width, setWidth] = useState<number | null>(null);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const boardSize =
    width === null ? 0 : Math.max(240, Math.min(width, 420, windowHeight - CHROME_HEIGHT));
  const size = ctx.size;
  const tile = boardSize / size;

  const tap = (pos: Pos) => {
    if (phase !== "idle") return;
    if (selected && isAdjacent(selected, pos)) void play(selected, pos);
    else if (selected && selected.row === pos.row && selected.col === pos.col) setSelected(null);
    else {
      haptic("tick");
      setSelected(pos);
    }
  };

  const touch = useRef<{ pos: Pos; x: number; y: number; moved: boolean } | null>(null);
  const cellAt = (x: number, y: number): Pos => ({
    row: Math.min(size - 1, Math.max(0, Math.floor(y / tile))),
    col: Math.min(size - 1, Math.max(0, Math.floor(x / tile))),
  });
  const onTouchStart = (event: GestureResponderEvent) => {
    if (phase !== "idle" || tile === 0) return;
    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    touch.current = { pos: cellAt(locationX, locationY), x: pageX, y: pageY, moved: false };
  };
  const onTouchMove = (event: GestureResponderEvent) => {
    const start = touch.current;
    if (!start || start.moved) return;
    const dx = event.nativeEvent.pageX - start.x;
    const dy = event.nativeEvent.pageY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < tile * SWIPE_SHARE) return;
    start.moved = true;
    const target =
      Math.abs(dx) > Math.abs(dy)
        ? { row: start.pos.row, col: start.pos.col + Math.sign(dx) }
        : { row: start.pos.row + Math.sign(dy), col: start.pos.col };
    if (target.row >= 0 && target.row < size && target.col >= 0 && target.col < size)
      void play(start.pos, target);
  };
  const onTouchEnd = () => {
    const start = touch.current;
    touch.current = null;
    if (start && !start.moved) tap(start.pos);
  };

  const restart = () => {
    boardRef.current = createBoard(ctx);
    setView(toView(boardRef.current));
    setCollected(Array(kinds).fill(0));
    setMovesLeft(content.moves);
    setExtraUsed(false);
    setPhase("idle");
  };

  const addMoves = () => {
    setExtraUsed(true);
    setMovesLeft(EXTRA_MOVES);
    setPhase("idle");
  };

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <SlayText variant="h3" weight="600" style={styles.center}>
        {prompt}
      </SlayText>

      {/* Goals and moves */}
      <View style={styles.panels}>
        <View style={[styles.panel, styles.goals]}>
          <SlayText variant="label" color={alpha.white50}>
            {taskCopy.wordMatchCollect}
          </SlayText>
          <View style={styles.chips}>
            {goals.map((goal) => {
              const word = words[goal.kind];
              const left = Math.max(0, goal.need - collected[goal.kind]);
              const done = left === 0;
              return (
                <View key={goal.kind} style={[styles.chip, done && styles.chipDone]}>
                  {goalMode === "listen" && !done ? (
                    <SlayPressable
                      accessibilityRole="button"
                      accessibilityLabel={taskCopy.wordMatchHearWord}
                      haptic
                      onPress={() => speak(word.word)}
                      style={styles.speaker}
                      hitSlop={6}
                    >
                      <SlayText variant="bodyStrong">🔊</SlayText>
                    </SlayPressable>
                  ) : (
                    <SlayText variant="bodyStrong" weight="700">
                      {goalMode === "translation" ? word.translation : word.word}
                    </SlayText>
                  )}
                  {done ? <Picture word={word} size={22} /> : null}
                  <CountBadge
                    value={done ? "✓" : String(left)}
                    done={done}
                    bump={bumps[goal.kind]}
                    reduced={reduced}
                  />
                </View>
              );
            })}
          </View>
        </View>
        <View style={[styles.panel, styles.moves]}>
          <SlayText variant="label" color={alpha.white50}>
            {taskCopy.wordMatchMoves}
          </SlayText>
          <SlayText
            variant="h1"
            weight="900"
            color={movesLeft <= 5 ? colors.neonPink : colors.white}
          >
            {movesLeft}
          </SlayText>
        </View>
      </View>

      {/* Board */}
      {boardSize > 0 ? (
        <View style={[styles.frame, { width: boardSize + 12 }]}>
          <View
            style={[styles.board, { width: boardSize, height: boardSize }]}
            accessible
            accessibilityLabel={taskCopy.wordMatchBoard}
            accessibilityHint={taskCopy.wordMatchBoardHint}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={onTouchStart}
            onResponderMove={onTouchMove}
            onResponderRelease={onTouchEnd}
            onResponderTerminate={() => (touch.current = null)}
          >
            {Array.from({ length: size * size }, (_, i) =>
              (Math.floor(i / size) + i) % 2 ? (
                <View
                  key={i}
                  pointerEvents="none"
                  style={[
                    styles.check,
                    {
                      width: tile,
                      height: tile,
                      left: (i % size) * tile,
                      top: Math.floor(i / size) * tile,
                    },
                  ]}
                />
              ) : null
            )}

            {view.map((v) => (
              <Tile
                key={v.tile.id}
                view={v}
                size={tile}
                word={v.tile.kind >= 0 ? words[v.tile.kind] : null}
                asText={!picturesOnTiles}
                selected={selected?.row === v.row && selected?.col === v.col}
                hinted={hintIds.includes(v.tile.id)}
                shaking={shaking.includes(v.tile.id)}
                reduced={reduced}
              />
            ))}

            {effects.map((effect) => (
              <EffectView
                key={effect.id}
                effect={effect}
                tile={tile}
                size={size}
                reduced={reduced}
              />
            ))}

            {phase === "won" || phase === "lost" ? (
              <View style={styles.overlay}>
                {phase === "won" ? (
                  <View style={styles.overlayCard} accessibilityLiveRegion="polite">
                    <SlayText
                      variant="h2"
                      weight="900"
                      color={colors.limeGreen}
                      style={styles.center}
                    >
                      {taskCopy.wordMatchWon}
                    </SlayText>
                    {goals.map(({ kind }) => (
                      <View key={kind} style={styles.reviewRow}>
                        <Picture word={words[kind]} size={22} />
                        <SlayText variant="bodyStrong" weight="700">
                          {words[kind].word}
                        </SlayText>
                        {words[kind].translation ? (
                          <SlayText variant="body" color={alpha.white60}>
                            — {words[kind].translation}
                          </SlayText>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.overlayCard} accessibilityLiveRegion="polite">
                    <SlayText
                      variant="h2"
                      weight="900"
                      color={colors.neonPink}
                      style={styles.center}
                    >
                      {taskCopy.wordMatchOutOfMoves}
                    </SlayText>
                    <SlayText variant="body" color={alpha.white70} style={styles.center}>
                      {taskCopy.wordMatchKeepGoing}
                    </SlayText>
                    {!extraUsed ? (
                      <SlayButton variant="pink" size="lg" onPress={addMoves}>
                        {taskCopy.wordMatchExtraMoves(EXTRA_MOVES)}
                      </SlayButton>
                    ) : null}
                    <SlayButton variant="ghost" size="lg" onPress={restart}>
                      {copy.common.tryAgain}
                    </SlayButton>
                  </View>
                )}
              </View>
            ) : null}

            {phase === "won" ? <Confetti reduced={reduced} size={boardSize} /> : null}
          </View>
        </View>
      ) : null}

      <TaskActions>
        <SlayButton
          variant="green"
          size="lg"
          disabled={phase !== "won"}
          onPress={() => onComplete()}
        >
          {actionLabel}
        </SlayButton>
      </TaskActions>
    </View>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────────── */

function Picture({ word, size }: { word: WordMatchWord; size: number }) {
  const source = imageSource(word.imageUrl);
  if (source)
    return (
      <Image
        source={source}
        style={{ width: size, height: size, borderRadius: radii.sm }}
        contentFit="cover"
      />
    );
  if (!word.emoji) return null;
  return (
    <SlayText style={{ fontSize: size * 0.9, lineHeight: size * 1.15 }}>{word.emoji}</SlayText>
  );
}

function CountBadge({
  value,
  done,
  bump,
  reduced,
}: {
  value: string;
  done: boolean;
  bump: number;
  reduced: boolean;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!bump || reduced) return;
    scale.value = withSequence(
      withTiming(1.3, { duration: 110 }),
      withTiming(1, { duration: 180, easing: Easing.out(Easing.back(2)) })
    );
  }, [bump, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.badge, done ? styles.badgeDone : styles.badgeOpen, style]}>
      <SlayText variant="small" weight="900" color={done ? colors.black : colors.white}>
        {value}
      </SlayText>
    </Animated.View>
  );
}

interface TileProps {
  view: ViewTile;
  size: number;
  word: WordMatchWord | null;
  asText: boolean;
  selected: boolean;
  hinted: boolean;
  shaking: boolean;
  reduced: boolean;
}

/** One tile, moved and popped on the UI thread. */
const Tile = memo(function Tile({
  view,
  size,
  word,
  asText,
  selected,
  hinted,
  shaking,
  reduced,
}: TileProps) {
  const { tile, row, col, instant, popping, ms } = view;
  const x = useSharedValue(col * size);
  const y = useSharedValue(row * size);
  const pop = useSharedValue(1);
  const fade = useSharedValue(1);
  const lift = useSharedValue(1);
  const wiggle = useSharedValue(0);
  const shake = useSharedValue(0);
  const glow = useSharedValue(1);

  useEffect(() => {
    const tx = col * size;
    const ty = row * size;
    if (instant || reduced) {
      x.value = tx;
      y.value = ty;
      return;
    }
    const duration = ms ?? SWAP_MS;
    const falling = ty > y.value + 1;
    x.value = withTiming(tx, { duration });
    y.value = withTiming(ty, {
      duration,
      easing: falling ? Easing.out(Easing.back(1.2)) : Easing.inOut(Easing.quad),
    });
  }, [row, col, size, instant, ms, reduced, x, y]);

  useEffect(() => {
    if (!popping) return;
    if (reduced) {
      fade.value = withTiming(0, { duration: 80 });
      return;
    }
    pop.value = withSequence(
      withTiming(1.25, { duration: 90 }),
      withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) })
    );
    fade.value = withDelay(90, withTiming(0, { duration: 160 }));
  }, [popping, reduced, pop, fade]);

  useEffect(() => {
    lift.value = withTiming(selected ? 1.12 : 1, { duration: 120 });
  }, [selected, lift]);

  useEffect(() => {
    if (hinted && !reduced) {
      wiggle.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 150 }),
          withTiming(8, { duration: 300 }),
          withTiming(0, { duration: 150 })
        ),
        -1
      );
    } else {
      cancelAnimation(wiggle);
      wiggle.value = withTiming(0, { duration: 100 });
    }
  }, [hinted, reduced, wiggle]);

  useEffect(() => {
    if (!shaking || reduced) return;
    shake.value = withSequence(
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 60 }),
      withTiming(-6, { duration: 60 }),
      withTiming(0, { duration: 50 })
    );
  }, [shaking, reduced, shake]);

  useEffect(() => {
    if (tile.special && !reduced) {
      glow.value = withRepeat(
        withSequence(withTiming(1.07, { duration: 600 }), withTiming(1, { duration: 600 })),
        -1
      );
    } else {
      cancelAnimation(glow);
      glow.value = 1;
    }
  }, [tile.special, reduced, glow]);

  const animated = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateX: x.value + shake.value },
      { translateY: y.value },
      { scale: pop.value * lift.value * glow.value },
      { rotate: `${wiggle.value}deg` },
    ],
  }));

  const isStar = tile.kind === STAR_KIND;
  const palette = isStar
    ? { bg: colors.purple, fg: colors.white }
    : KIND_COLOURS[tile.kind % KIND_COLOURS.length];
  const fontSize = !word ? 0 : word.word.length <= 4 ? 14 : word.word.length <= 7 ? 11 : 9;

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.tileSlot, { width: size, height: size, zIndex: selected ? 2 : 1 }, animated]}
    >
      <View
        style={[
          styles.tile,
          {
            backgroundColor: palette.bg,
            borderColor: isStar ? colors.limeGreen : withAlpha(colors.black, 0.28),
          },
          isStar && styles.star,
          selected && styles.tileSelected,
        ]}
      >
        <View style={styles.shine} />
        {tile.special === "row" ? <View style={[styles.stripe, styles.stripeRow]} /> : null}
        {tile.special === "col" ? <View style={[styles.stripe, styles.stripeCol]} /> : null}
        {tile.special === "bomb" ? <View style={styles.bombRing} /> : null}
        {isStar ? (
          <SlayText style={{ fontSize: size * 0.5, lineHeight: size * 0.62 }}>⭐</SlayText>
        ) : word && asText ? (
          <SlayText
            weight="900"
            color={palette.fg}
            style={[styles.center, { fontSize, lineHeight: fontSize * 1.15 }]}
          >
            {word.word}
          </SlayText>
        ) : word ? (
          <View style={styles.plate}>
            <Picture word={word} size={size * 0.55} />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
});

function EffectView({
  effect,
  tile,
  size,
  reduced,
}: {
  effect: Effect;
  tile: number;
  size: number;
  reduced: boolean;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    const duration = effect.type === "label" ? 1000 : effect.type === "banner" ? 750 : 420;
    progress.value = reduced ? 0.5 : withTiming(1, { duration, easing: Easing.out(Easing.quad) });
  }, [effect.type, progress, reduced]);

  const animated = useAnimatedStyle(() => {
    const p = progress.value;
    switch (effect.type) {
      case "label":
        return {
          opacity: p < 0.2 ? p * 5 : 1 - (p - 0.2) / 0.8,
          transform: [
            { translateY: -p * tile * 1.6 },
            { scale: p < 0.2 ? 0.6 + p * 2.5 : 1.1 - (p - 0.2) * 0.12 },
          ],
        };
      case "beam":
        return {
          opacity: p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7,
          transform:
            effect.axis === "row"
              ? [{ scaleX: Math.min(1, 0.2 + p * 2.6) }]
              : [{ scaleY: Math.min(1, 0.2 + p * 2.6) }],
        };
      case "ring":
        return { opacity: 0.9 * (1 - p), transform: [{ scale: 0.3 + p * 1.3 }] };
      default:
        return {
          opacity: p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3,
          transform: [{ scale: p < 0.25 ? 0.6 + p * 1.8 : 1 }],
        };
    }
  });

  if (effect.type === "label") {
    const col = Math.min(size - 1.3, Math.max(1.3, effect.col + 0.5));
    const row = Math.max(1.4, effect.row + 0.5);
    return (
      <View
        pointerEvents="none"
        style={[styles.labelAnchor, { left: col * tile - 80, top: row * tile - 16 }]}
      >
        <Animated.View style={[styles.label, animated]}>
          <SlayText variant="bodyStrong" weight="900">
            {effect.text}
          </SlayText>
        </Animated.View>
      </View>
    );
  }
  if (effect.type === "beam") {
    const band =
      effect.axis === "row"
        ? { left: 0, right: 0, top: (effect.index + 0.3) * tile, height: tile * 0.4 }
        : { top: 0, bottom: 0, left: (effect.index + 0.3) * tile, width: tile * 0.4 };
    return <Animated.View pointerEvents="none" style={[styles.beam, band, animated]} />;
  }
  if (effect.type === "ring") {
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            left: (effect.col - 1) * tile,
            top: (effect.row - 1) * tile,
            width: tile * 3,
            height: tile * 3,
          },
          animated,
        ]}
      />
    );
  }
  return (
    <View pointerEvents="none" style={styles.bannerAnchor}>
      <Animated.View style={animated}>
        <SlayText
          variant="h2"
          weight="900"
          color={colors.limeGreen}
          style={[styles.center, styles.bannerText]}
        >
          {effect.text}
        </SlayText>
      </Animated.View>
    </View>
  );
}

const CONFETTI_COLOURS = [
  colors.neonPink,
  colors.limeGreen,
  colors.cyan,
  colors.purple,
  colors.neonOrange,
];

/** A burst of confetti raining down over the board. */
function Confetti({ reduced, size }: { reduced: boolean; size: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: Math.random() * size,
      delay: Math.random() * 500,
      drift: (Math.random() - 0.5) * 140,
      colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      round: i % 3 === 0,
    }))
  );
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={styles.confetti}>
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} {...p} fall={size} />
      ))}
    </View>
  );
}

function ConfettiPiece({
  left,
  delay,
  drift,
  colour,
  round,
  fall,
}: {
  left: number;
  delay: number;
  drift: number;
  colour: string;
  round: boolean;
  fall: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }));
  }, [delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.3,
    transform: [
      { translateY: -20 + t.value * (fall + 40) },
      { translateX: t.value * drift },
      { rotate: `${t.value * 720}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.piece, { left, backgroundColor: colour, borderRadius: round ? 6 : 2 }, style]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  center: { textAlign: "center" },
  panels: { flexDirection: "row", gap: 10 },
  panel: {
    borderRadius: radii.card,
    backgroundColor: alpha.white5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  goals: { flex: 1, gap: 6 },
  moves: { width: 84, alignItems: "center", justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.md,
    backgroundColor: alpha.white10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipDone: { backgroundColor: withAlpha(colors.limeGreen, 0.2) },
  speaker: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.cyan,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeOpen: { backgroundColor: colors.purple },
  badgeDone: { backgroundColor: colors.limeGreen },
  frame: {
    alignSelf: "center",
    padding: 5,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: alpha.white10,
    backgroundColor: alpha.white5,
  },
  board: { overflow: "hidden", borderRadius: radii.lg },
  check: { position: "absolute", backgroundColor: withAlpha(colors.white, 0.04) },
  tileSlot: { position: "absolute", left: 0, top: 0, padding: GAP / 2 + 0.5 },
  tile: {
    flex: 1,
    borderRadius: radii.md,
    borderBottomWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  tileSelected: { borderWidth: 3, borderColor: colors.white },
  star: { borderWidth: 2 },
  shine: {
    position: "absolute",
    left: 4,
    right: 4,
    top: 3,
    height: "30%",
    borderRadius: radii.sm,
    backgroundColor: alpha.white25,
  },
  plate: {
    width: "80%",
    height: "80%",
    borderRadius: radii.sm,
    backgroundColor: alpha.white60,
    alignItems: "center",
    justifyContent: "center",
  },
  stripe: { position: "absolute", backgroundColor: alpha.white70 },
  stripeRow: { left: 0, right: 0, top: "50%", height: 6, marginTop: -3 },
  stripeCol: { top: 0, bottom: 0, left: "50%", width: 6, marginLeft: -3 },
  bombRing: {
    position: "absolute",
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: radii.pill,
    borderWidth: 3,
    borderColor: alpha.white80,
  },
  labelAnchor: { position: "absolute", width: 160, alignItems: "center", zIndex: 20 },
  label: {
    borderRadius: radii.pill,
    backgroundColor: withAlpha(colors.black, 0.82),
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  beam: {
    position: "absolute",
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    zIndex: 10,
    shadowColor: colors.cyan,
    shadowOpacity: 0.9,
    shadowRadius: 14,
  },
  ring: {
    position: "absolute",
    borderRadius: radii.pill,
    borderWidth: 8,
    borderColor: colors.neonOrange,
    zIndex: 10,
  },
  bannerAnchor: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "42%",
    alignItems: "center",
    zIndex: 30,
  },
  bannerText: {
    textShadowColor: colors.black,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 0,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    backgroundColor: withAlpha(colors.black, 0.78),
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  overlayCard: { width: "100%", gap: 10, alignItems: "stretch" },
  reviewRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  confetti: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 },
  piece: { position: "absolute", top: 0, width: 8, height: 12 },
});
