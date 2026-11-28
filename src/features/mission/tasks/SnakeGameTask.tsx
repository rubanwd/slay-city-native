import { useEffect, useRef, useState } from "react";
import {
  AppState,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import {
  cellKey as key,
  GRID,
  nextHead,
  OPPOSITE,
  type Cell,
  type Direction,
  type SnakeGameContent,
} from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayButton, SlayPressable, SlayText } from "~/components/ui";
import { useAppStateAwareInterval } from "~/hooks/useAppStateAwareInterval";
import { useReducedMotion } from "~/hooks/useReducedMotion";
import { haptic } from "~/lib/haptics";

import type { TaskProps } from "../taskContract";
import { cellAtPoint, steerToward, swipeDirection } from "./snakeSteer";
import { EatBurst, Floor, LetterPiece, SnakeHead, SnakeSegment, TargetMarker, type BoardGeometry } from "./SnakeSprites";

const TICK_MS = 260;
/** Wrong-letter flash duration, in game ticks. */
const FLASH_TICKS = 2;
/** Space between cells and around the board — upstream's `gap-[2px] p-[3px]`. */
const GAP = 2;
const PAD = 3;
const BORDER = 2;
/**
 * What the board leaves of the window's height for everything else on the
 * mission screen: its header and task banner, the prompt, the word, the D-pad
 * and the skip link. Measured on a 400×889pt Android, with room to spare.
 */
const CHROME_HEIGHT = 520;
/** How far a finger travels on the board before it counts as a swipe, not a tap. */
const SWIPE_PX = 22;

type Status = "idle" | "playing" | "paused" | "dead" | "won";

interface LetterCell extends Cell {
  char: string;
}

interface GameState {
  snake: Cell[];
  direction: Direction;
  letters: LetterCell[];
  collected: number;
  status: Status;
  /** Ticks remaining on the wrong-letter flash; counts down in the game loop. */
  flashTicks: number;
  /** Where a tap on the board sent the snake; cleared on arrival or by the D-pad. */
  target: Cell | null;
  /** The letter eaten last, for its burst on the board. */
  lastEaten: LetterCell | null;
  /** Out-of-order letters bumped into this run; each one shakes the board. */
  bumps: number;
}

const INITIAL_SNAKE: Cell[] = [
  { x: 5, y: 6 },
  { x: 4, y: 6 },
  { x: 3, y: 6 },
];

/** Picks `count` random cells that aren't already occupied by the snake. */
function randomFreeCells(occupied: Cell[], count: number): Cell[] {
  const taken = new Set(occupied.map(key));
  const free: Cell[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!taken.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free.slice(0, count);
}

/**
 * Scatters every letter of the word across the board at once. Nothing marks
 * which one comes next — the student reads that off the word above the board.
 */
function spawnLetters(snake: Cell[], word: string): LetterCell[] {
  return randomFreeCells(snake, word.length).map((cell, index) => ({ ...cell, char: word[index] }));
}

function createGame(word: string, status: Status): GameState {
  return {
    snake: INITIAL_SNAKE,
    direction: "right",
    letters: spawnLetters(INITIAL_SNAKE, word),
    collected: 0,
    status,
    flashTicks: 0,
    target: null,
    lastEaten: null,
    bumps: 0,
  };
}

/** Upstream's game loop, one tick: move, then eat, grow, flash or die. */
function step(prev: GameState, word: string, turn: Direction | undefined): GameState {
  if (prev.status !== "playing") return prev;

  // A D-pad turn overrides a tap; otherwise a tap's target steers.
  let target = turn ? null : prev.target;
  const direction = turn ?? (target ? steerToward(prev.snake, prev.direction, target) : prev.direction);
  const head = nextHead(prev.snake[0], direction);
  if (target && key(target) === key(head)) target = null;

  prev = { ...prev, direction, target, flashTicks: Math.max(0, prev.flashTicks - 1) };

  // The tail cell frees up as the snake moves, so it isn't a collision.
  const hitSelf = prev.snake.slice(0, -1).some((cell) => key(cell) === key(head));
  if (hitSelf) return { ...prev, status: "dead" };

  const letter = prev.letters.find((cell) => key(cell) === key(head));

  // Matched by character, not by cell, so a repeated letter (MOON) can be
  // taken from whichever of its copies the snake reaches first.
  if (letter && letter.char === word[prev.collected]) {
    const collected = prev.collected + 1;
    const snake = [head, ...prev.snake]; // grow: keep the tail
    const letters = prev.letters.filter((cell) => key(cell) !== key(head));
    const status = collected === word.length ? "won" : prev.status;
    return { ...prev, snake, collected, letters, status, lastEaten: letter };
  }

  const snake = [head, ...prev.snake.slice(0, -1)];

  // Out-of-order letter: it stays put and costs only a flash, so a wrong
  // guess never strands the student mid-word.
  if (letter) return { ...prev, snake, flashTicks: FLASH_TICKS, bumps: prev.bumps + 1 };

  return { ...prev, snake };
}

/**
 * Port of upstream's `SnakeGameTask`: every letter of the word is scattered on
 * the board, and the student steers the snake to eat them in order. A letter
 * out of order only costs a flash; running into its own body ends the run and
 * restarts the word; the edges wrap.
 *
 * On a phone (WP-3.6 AC2):
 * - The tick is a `useAppStateAwareInterval`, and leaving the app pauses the
 *   game outright: the board is kept exactly as it was and waits behind a
 *   Resume card, so the snake never lurches on return or dies unseen.
 * - Three ways to steer, all answering on touch-down: tap a cell and the snake
 *   crawls there (an L, never through a wrapping edge); swipe on the board; or
 *   the D-pad, laid out as a keyboard's inverted T so its four keys take two
 *   rows, not three, and stay on screen under the board.
 * - The snake is drawn as one: beads glide cell to cell on the UI thread, the
 *   head turns, blinks, flicks its tongue and gulps each letter. The floor is
 *   drawn once under them, so a tick re-renders a handful of views, not 144 (AC3).
 * - The Ready / Game over / Won cards cover the game, not the whole screen as
 *   the web's portal does, so the mission's exit and skip stay reachable.
 */
export function SnakeGameTask({ content, onComplete, actionLabel }: TaskProps<SnakeGameContent>) {
  const { word, translation, prompt } = content;
  const { height: windowHeight } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [game, setGame] = useState<GameState>(() => createGame(word, "idle"));
  const [width, setWidth] = useState<number | null>(null);

  // Queued turns, so two taps within one tick don't collapse into a single turn
  // (which would let the snake reverse into its own neck).
  const turnQueue = useRef<Direction[]>([]);
  // Read by `turn`, which must not touch state to decide whether a turn is legal.
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useAppStateAwareInterval(
    () => setGame((prev) => step(prev, word, turnQueue.current.shift())),
    game.status === "playing" ? TICK_MS : null,
  );

  // Leaving the app pauses the run; turns queued before it are dropped.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      turnQueue.current = [];
      setGame((prev) => (prev.status === "playing" ? { ...prev, status: "paused" } : prev));
    });
    return () => subscription.remove();
  }, []);

  // Feel every moment without looking: a letter eaten, a wrong one, a crash.
  useEffect(() => {
    if (game.collected > 0) haptic("correct");
  }, [game.collected]);
  useEffect(() => {
    if (game.bumps > 0) haptic("wrong");
  }, [game.bumps]);
  useEffect(() => {
    if (game.status === "dead") haptic("wrong");
  }, [game.status]);

  // A wrong letter or a crash shakes the board.
  const shake = useSharedValue(0);
  const crashed = game.status === "dead";
  useEffect(() => {
    if (reduced || (game.bumps === 0 && !crashed)) return;
    shake.value = withSequence(
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 70 }),
      withTiming(-4, { duration: 60 }),
      withTiming(0, { duration: 50 }),
    );
  }, [game.bumps, crashed, reduced, shake]);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const reset = (status: Status) => {
    turnQueue.current = [];
    setGame(createGame(word, status));
  };

  /** A D-pad press or a swipe: a turn, and the end of any tap's target. */
  const turn = (direction: Direction) => {
    if (gameRef.current.status !== "playing") return;
    setGame((prev) => (prev.target ? { ...prev, target: null } : prev));
    const last = turnQueue.current.at(-1) ?? gameRef.current.direction;
    if (direction === last || direction === OPPOSITE[last]) return;
    turnQueue.current.push(direction);
  };

  /** A tap on the board: crawl to that cell. */
  const aim = (cell: Cell) => {
    if (gameRef.current.status !== "playing") return;
    turnQueue.current = [];
    setGame((prev) => ({ ...prev, target: key(cell) === key(prev.snake[0]) ? null : cell }));
  };

  // Square, as wide as the task allows but short enough to leave the D-pad on screen.
  const board = width === null ? 0 : Math.max(180, Math.min(width, windowHeight - CHROME_HEIGHT));
  // Whole points, so the floor's 12 cells a row never wrap on a rounding error.
  const cell = board === 0 ? 0 : Math.floor((board - BORDER * 2 - PAD * 2 - GAP * (GRID - 1)) / GRID);
  const geo: BoardGeometry = { cell, pitch: cell + GAP, pad: PAD };

  // Taps aim on touch-down; a drag past SWIPE_PX turns instead, once per touch.
  const touch = useRef<{ x: number; y: number; swiped: boolean } | null>(null);
  const onTouchStart = (event: GestureResponderEvent) => {
    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    touch.current = { x: pageX, y: pageY, swiped: false };
    aim(cellAtPoint(locationX, locationY, geo.pitch, BORDER + PAD));
  };
  const onTouchMove = (event: GestureResponderEvent) => {
    const start = touch.current;
    if (!start || start.swiped) return;
    const direction = swipeDirection(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y, SWIPE_PX);
    if (!direction) return;
    start.swiped = true;
    turn(direction);
  };

  const head = game.snake[0];

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <SlayText variant="h3" weight="700" style={styles.center}>
          {prompt}
        </SlayText>
        {translation ? (
          <SlayText variant="body" color={colors.cyan} style={styles.center}>
            {translation}
          </SlayText>
        ) : null}
      </View>

      {/* Each letter turns green as it's eaten; the next one breathes. */}
      <View style={styles.word} accessible accessibilityLabel={`Next letter: ${word[game.collected] ?? "none"}`}>
        {word.split("").map((char, index) => (
          <WordTile
            key={index}
            char={char}
            state={index < game.collected ? "done" : index === game.collected ? "next" : "open"}
            reduced={reduced}
          />
        ))}
      </View>

      <View style={styles.stage} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {board > 0 ? (
          <Animated.View style={shaking}>
            <View
              style={[styles.board, { width: board, height: board }, game.flashTicks > 0 && styles.boardFlash]}
              accessibilityLabel="Snake board"
              accessibilityHint="Tap where the snake should go, or swipe to turn it"
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={onTouchStart}
              onResponderMove={onTouchMove}
              onResponderRelease={() => (touch.current = null)}
              onResponderTerminate={() => (touch.current = null)}
            >
              {/* Nothing inside takes touches, so every tap lands on the board with offsets from its corner. */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Floor geo={geo} />
                {game.target ? <TargetMarker cell={game.target} geo={geo} reduced={reduced} /> : null}
                {game.letters.map((letter, index) => (
                  <LetterPiece key={`${letter.x},${letter.y}`} cell={letter} char={letter.char} order={index} geo={geo} reduced={reduced} />
                ))}
                {game.lastEaten ? (
                  <EatBurst key={game.collected} cell={game.lastEaten} char={game.lastEaten.char} geo={geo} reduced={reduced} />
                ) : null}
                {/* Tail first, so each bead sits on top of the one behind it and the head on top of all. */}
                {game.snake
                  .map((segment, index) =>
                    index === 0 ? null : (
                      <SnakeSegment
                        // Segments keep their position in the body, so each view glides from its last cell.
                        key={index}
                        cell={segment}
                        index={index}
                        length={game.snake.length}
                        geo={geo}
                        tickMs={TICK_MS}
                        reduced={reduced}
                      />
                    ),
                  )
                  .reverse()}
                <SnakeHead
                  cell={head}
                  direction={game.direction}
                  geo={geo}
                  tickMs={TICK_MS}
                  reduced={reduced}
                  gulps={game.collected}
                />
              </View>
            </View>
          </Animated.View>
        ) : null}

        {game.status !== "playing" ? (
          <View style={styles.overlay}>
            <View
              style={[
                styles.card,
                game.status === "dead" ? styles.cardDead : game.status === "won" ? styles.cardWon : styles.cardReady,
              ]}
              accessibilityViewIsModal
              accessibilityLiveRegion="polite"
            >
              {game.status === "idle" ? (
                <>
                  <SlayText variant="h1" weight="900" style={styles.center}>
                    Ready?
                  </SlayText>
                  <SlayText variant="body" color={alpha.white70} style={styles.center}>
                    Eat the letters in the word&apos;s order and avoid your own tail. Tap where the snake should go,
                    swipe, or use the arrows — the edges wrap round.
                  </SlayText>
                  <SlayButton variant="green" size="lg" onPress={() => reset("playing")}>
                    Start
                  </SlayButton>
                </>
              ) : game.status === "paused" ? (
                <>
                  <SlayText variant="h1" weight="900" style={styles.center}>
                    Paused
                  </SlayText>
                  <SlayButton
                    variant="green"
                    size="lg"
                    onPress={() => setGame((prev) => ({ ...prev, status: "playing" }))}
                  >
                    Resume
                  </SlayButton>
                </>
              ) : game.status === "dead" ? (
                <>
                  <SlayText variant="h2" weight="900" color={colors.neonPink} style={styles.center}>
                    Oops! Game over.
                  </SlayText>
                  <SlayButton variant="pink" size="lg" onPress={() => reset("playing")}>
                    Try Again
                  </SlayButton>
                </>
              ) : (
                <>
                  <SlayText variant="h1" weight="900" color={colors.limeGreen} style={styles.center}>
                    {word}
                  </SlayText>
                  <SlayText variant="body" color={alpha.white70} style={styles.center}>
                    You collected every letter!
                  </SlayText>
                  <SlayButton variant="green" size="lg" onPress={() => onComplete()}>
                    {actionLabel}
                  </SlayButton>
                </>
              )}
            </View>
          </View>
        ) : null}
      </View>

      {/* An inverted T, as on a keyboard: two rows instead of three, so it fits under the board. */}
      <View style={styles.dpad}>
        <View style={styles.dpadRow}>
          <DPadButton direction="up" label="▲" onPress={turn} active={game.direction === "up"} />
        </View>
        <View style={styles.dpadRow}>
          <DPadButton direction="left" label="◀" onPress={turn} active={game.direction === "left"} />
          <DPadButton direction="down" label="▼" onPress={turn} active={game.direction === "down"} />
          <DPadButton direction="right" label="▶" onPress={turn} active={game.direction === "right"} />
        </View>
      </View>
    </View>
  );
}

/** One letter of the word above the board. */
function WordTile({ char, state, reduced }: { char: string; state: "done" | "next" | "open"; reduced: boolean }) {
  const pop = useSharedValue(1);
  const breathe = useSharedValue(0);

  useEffect(() => {
    if (state !== "done" || reduced) return;
    pop.value = withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 200 }));
  }, [state, reduced, pop]);

  useEffect(() => {
    if (state !== "next" || reduced) {
      cancelAnimation(breathe);
      breathe.value = 0;
      return;
    }
    breathe.value = withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(breathe);
  }, [state, reduced, breathe]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value * (1 + 0.07 * breathe.value) }] }));

  return (
    <Animated.View
      style={[styles.wordTile, state === "done" ? styles.tileDone : state === "next" ? styles.tileNext : styles.tileOpen, style]}
    >
      <SlayText variant="h3" weight="900" color={state === "done" ? colors.limeGreen : undefined}>
        {char}
      </SlayText>
    </Animated.View>
  );
}

function DPadButton({
  direction,
  label,
  onPress,
  active,
}: {
  direction: Direction;
  label: string;
  onPress: (direction: Direction) => void;
  /** The way the snake is heading right now. */
  active: boolean;
}) {
  return (
    <SlayPressable
      accessibilityRole="button"
      accessibilityLabel={direction}
      haptic
      hitSlop={4}
      // On press-in, as the web's pointerdown: a release-time press lands a beat late.
      onPressIn={() => onPress(direction)}
      style={({ pressed }) => [styles.pad, active && styles.padActive, pressed && styles.padPressed]}
    >
      <SlayText variant="h3" color={active ? colors.limeGreen : alpha.white80} accessible={false}>
        {label}
      </SlayText>
    </SlayPressable>
  );
}

/** One D-pad key and the gap between keys — wider than tall, like a keyboard's arrows. */
const PAD_W = 64;
const PAD_H = 52;
const PAD_GAP = 8;

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  header: { alignItems: "center", gap: 2 },
  center: { textAlign: "center" },
  word: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  wordTile: { width: 36, height: 40, alignItems: "center", justifyContent: "center", borderRadius: radii.sm, borderWidth: 1 },
  tileDone: {
    borderColor: withAlpha(colors.limeGreen, 0.6),
    backgroundColor: withAlpha(colors.limeGreen, 0.12),
  },
  tileNext: {
    borderColor: colors.limeGreen,
    backgroundColor: withAlpha(colors.limeGreen, 0.15),
    boxShadow: `0 0 12px 2px ${withAlpha(colors.limeGreen, 0.3)}`,
  },
  tileOpen: { borderColor: alpha.white15, backgroundColor: alpha.white5 },
  stage: { alignItems: "center", justifyContent: "center" },
  board: {
    overflow: "hidden",
    borderRadius: radii.lg,
    borderWidth: BORDER,
    borderColor: withAlpha(colors.limeGreen, 0.25),
    backgroundColor: withAlpha(colors.black, 0.6),
    boxShadow: `0 0 24px 2px ${withAlpha(colors.limeGreen, 0.08)}`,
  },
  boardFlash: { borderColor: colors.neonPink, boxShadow: `0 0 20px 4px ${withAlpha(colors.neonPink, 0.35)}` },
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: withAlpha(colors.black, 0.8),
    borderRadius: radii.lg,
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 384,
    alignItems: "stretch",
    gap: 16,
    borderRadius: radii.card,
    borderWidth: 2,
    backgroundColor: colors.surface,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  cardReady: { borderColor: withAlpha(colors.cyan, 0.5), boxShadow: `0 0 50px 10px ${withAlpha(colors.cyan, 0.2)}` },
  cardDead: { borderColor: withAlpha(colors.neonPink, 0.6), boxShadow: `0 0 50px 10px ${withAlpha(colors.neonPink, 0.3)}` },
  cardWon: { borderColor: withAlpha(colors.limeGreen, 0.6), boxShadow: `0 0 50px 10px ${withAlpha(colors.limeGreen, 0.3)}` },
  dpad: { alignSelf: "center", alignItems: "center", gap: PAD_GAP },
  dpadRow: { flexDirection: "row", gap: PAD_GAP },
  pad: {
    width: PAD_W,
    height: PAD_H,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: alpha.white20,
    backgroundColor: withAlpha(colors.white, 0.07),
    boxShadow: `0 3px 0 0 ${withAlpha(colors.black, 0.6)}`,
  },
  padActive: { borderColor: withAlpha(colors.limeGreen, 0.45), backgroundColor: withAlpha(colors.limeGreen, 0.1) },
  padPressed: {
    borderColor: withAlpha(colors.cyan, 0.6),
    backgroundColor: withAlpha(colors.cyan, 0.2),
    transform: [{ translateY: 2 }, { scale: 0.96 }],
    boxShadow: `0 1px 0 0 ${withAlpha(colors.black, 0.6)}`,
  },
});
