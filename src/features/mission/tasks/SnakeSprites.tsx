import { memo, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { GRID, type Cell, type Direction } from "@slay/core";
import { colors, radii, withAlpha } from "@slay/tokens";

import { SlayText } from "~/components/ui";

/**
 * The Snake board's moving parts. Every one animates `transform` and `opacity`
 * only (AGENTS.md): pieces glide between cells on the UI thread, so the game
 * loop re-renders a handful of props per tick and Reanimated tweens the rest.
 * With Reduce Motion on, everything lands on its cell without tweening.
 */

/** Board measurements shared by every piece. */
export interface BoardGeometry {
  /** A cell's side. */
  cell: number;
  /** Distance from one cell's origin to the next: the cell plus the gap. */
  pitch: number;
  /** Inner padding before the first cell. */
  pad: number;
}

const ANGLE: Record<Direction, number> = { right: 0, down: 90, left: 180, up: -90 };
const LINEAR = Easing.linear;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/**
 * Glides a piece of side `size` to the centre of `target`, taking exactly one
 * game tick so consecutive moves join into one continuous crawl. A move across
 * a wrapping edge slides out of one side and in from the other; anything
 * longer (a restart) jumps.
 */
function useGlide(target: Cell, size: number, geo: BoardGeometry, tickMs: number, reduced: boolean) {
  const offset = geo.pad + (geo.cell - size) / 2;
  const at = (c: number) => offset + c * geo.pitch;
  const x = useSharedValue(at(target.x));
  const y = useSharedValue(at(target.y));
  const previous = useRef(target);

  useEffect(() => {
    const from = previous.current;
    previous.current = target;
    const place = (start: number, end: number) => {
      const step = end - start;
      if (reduced || step === 0) return at(end);
      if (Math.abs(step) === 1) return withTiming(at(end), { duration: tickMs, easing: LINEAR });
      if (Math.abs(step) === GRID - 1) {
        const heading = step > 0 ? -1 : 1;
        const half = tickMs / 2;
        return withSequence(
          withTiming(at(start + heading * 0.5), { duration: half, easing: LINEAR }),
          withTiming(at(end - heading * 0.5), { duration: 0 }),
          withTiming(at(end), { duration: half, easing: LINEAR }),
        );
      }
      return at(end);
    };
    x.value = place(from.x, target.x);
    y.value = place(from.y, target.y);
    // `at` is derived from offset and pitch, both listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.x, target.y, offset, geo.pitch, tickMs, reduced, x, y]);

  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
}

/** One bead of the body: overlapping its neighbours into one body, patterned every other bead, narrowing at the tail. */
export function SnakeSegment({
  cell,
  index,
  length,
  geo,
  tickMs,
  reduced,
}: {
  cell: Cell;
  index: number;
  length: number;
  geo: BoardGeometry;
  tickMs: number;
  reduced: boolean;
}) {
  const t = length <= 1 ? 0 : index / (length - 1);
  const tail = index === length - 1;
  // Wider than a cell's pitch, so neighbouring beads overlap into one smooth
  // body; only the last bead narrows, into the tail.
  const size = Math.round(geo.pitch * (tail ? 0.95 : 1.22));
  const glide = useGlide(cell, size, geo, tickMs, reduced);
  // Fades from bright by the neck to deeper green at the tail, with no seams between beads.
  const shade = 0.9 - 0.25 * t;
  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <Animated.View pointerEvents="none" {...hidden} style={[styles.piece, styles.bead, round, glide]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: withAlpha(colors.limeGreen, shade) }]} />
      {index % 2 === 0 && !tail ? (
        <View
          style={[
            styles.scale,
            { width: size * 0.34, height: size * 0.34, borderRadius: size * 0.1, left: size * 0.33, top: size * 0.33 },
          ]}
        />
      ) : null}
    </Animated.View>
  );
}

/** The head: eyes that blink, a tongue that flicks, a turn that swings round and a gulp on every letter. */
export function SnakeHead({
  cell,
  direction,
  geo,
  tickMs,
  reduced,
  gulps,
}: {
  cell: Cell;
  direction: Direction;
  geo: BoardGeometry;
  tickMs: number;
  reduced: boolean;
  /** Counts letters eaten; each change plays one gulp. */
  gulps: number;
}) {
  const size = Math.round(geo.pitch * 1.35);
  const glide = useGlide(cell, size, geo, tickMs, reduced);

  // Turn the short way round, so up → left swings 90°, never 270°.
  const angle = useSharedValue(ANGLE[direction]);
  const lastAngle = useRef(ANGLE[direction]);
  useEffect(() => {
    const delta = ((((ANGLE[direction] - lastAngle.current) % 360) + 540) % 360) - 180;
    lastAngle.current += delta;
    angle.value = reduced ? lastAngle.current : withTiming(lastAngle.current, { duration: Math.min(140, tickMs / 2) });
  }, [direction, reduced, tickMs, angle]);

  const gulp = useSharedValue(1);
  useEffect(() => {
    if (gulps === 0 || reduced) return;
    gulp.value = withSequence(withTiming(1.3, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 220 }));
  }, [gulps, reduced, gulp]);

  const tongue = useSharedValue(0);
  const blink = useSharedValue(1);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(tongue);
      cancelAnimation(blink);
      tongue.value = 0;
      blink.value = 1;
      return;
    }
    tongue.value = withRepeat(
      withSequence(withDelay(1100, withTiming(1, { duration: 110 })), withTiming(0, { duration: 140 })),
      -1,
      false,
    );
    blink.value = withRepeat(
      withSequence(withDelay(2600, withTiming(0.1, { duration: 70 })), withTiming(1, { duration: 90 })),
      -1,
      false,
    );
    return () => {
      cancelAnimation(tongue);
      cancelAnimation(blink);
    };
  }, [reduced, tongue, blink]);

  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }, { scale: gulp.value }] }));
  const tongueLength = size * 0.5;
  const flick = useAnimatedStyle(() => ({
    opacity: tongue.value,
    transform: [{ translateX: -(tongueLength / 2) * (1 - tongue.value) }, { scaleX: tongue.value }],
  }));
  const lids = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));

  const eye = size * 0.28;
  const tongueWidth = Math.max(2, Math.round(size * 0.08));

  return (
    <Animated.View pointerEvents="none" {...hidden} style={[styles.piece, { width: size, height: size }, glide]}>
      <Animated.View style={[StyleSheet.absoluteFill, turn]}>
        {/* Drawn facing right; the turn rotates it. The tongue sits under the head so it slides out of the mouth. */}
        <Animated.View
          style={[
            styles.tongue,
            { left: size * 0.78, top: (size - tongueWidth) / 2, width: tongueLength, height: tongueWidth },
            flick,
          ]}
        >
          <View style={[styles.fork, styles.forkUp, { width: tongueWidth * 2.2, height: tongueWidth }]} />
          <View style={[styles.fork, styles.forkDown, { width: tongueWidth * 2.2, height: tongueWidth }]} />
        </Animated.View>
        <View
          style={[
            styles.head,
            {
              top: size * 0.06,
              height: size * 0.88,
              borderTopLeftRadius: size * 0.4,
              borderBottomLeftRadius: size * 0.4,
              borderTopRightRadius: size * 0.48,
              borderBottomRightRadius: size * 0.48,
            },
          ]}
        >
          <View style={[styles.shine, { width: size * 0.3, height: size * 0.16, borderRadius: size * 0.1, left: size * 0.14, top: size * 0.12 }]} />
          {[0.12, 0.88 - 0.28].map((top) => (
            <Animated.View
              key={top}
              style={[styles.eye, { width: eye, height: eye, borderRadius: eye / 2, left: size * 0.5, top: size * top }, lids]}
            >
              <View style={[styles.pupil, { width: eye * 0.5, height: eye * 0.5, borderRadius: eye * 0.25 }]} />
            </Animated.View>
          ))}
          <View style={[styles.nostril, { width: size * 0.06, height: size * 0.06, left: size * 0.86, top: size * 0.3 }]} />
          <View style={[styles.nostril, { width: size * 0.06, height: size * 0.06, left: size * 0.86, top: size * 0.52 }]} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** A letter waiting on the board: pops in on spawn, then floats gently in place. */
export const LetterPiece = memo(function LetterPiece({
  cell,
  char,
  order,
  geo,
  reduced,
}: {
  cell: Cell;
  char: string;
  /** Staggers the spawn and the float so the letters don't bob in lockstep. */
  order: number;
  geo: BoardGeometry;
  reduced: boolean;
}) {
  const appear = useSharedValue(reduced ? 1 : 0);
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      appear.value = 1;
      cancelAnimation(float);
      float.value = 0;
      return;
    }
    appear.value = withDelay(order * 70, withSpring(1, { damping: 9, stiffness: 180 }));
    float.value = withDelay(
      order * 160,
      withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
    return () => cancelAnimation(float);
  }, [reduced, order, appear, float]);

  const lift = geo.cell * 0.08;
  const style = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [{ translateY: -lift * float.value }, { scale: appear.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        styles.letter,
        {
          left: geo.pad + cell.x * geo.pitch,
          top: geo.pad + cell.y * geo.pitch,
          width: geo.cell,
          height: geo.cell,
          borderRadius: Math.round(geo.cell * 0.3),
        },
        style,
      ]}
    >
      <SlayText variant="label" weight="900" style={[styles.letterText, { fontSize: Math.max(9, Math.round(geo.cell * 0.5)) }]}>
        {char}
      </SlayText>
    </Animated.View>
  );
});

/** Plays once where a letter was eaten: a green ring bursts and the letter floats off. */
export function EatBurst({ cell, char, geo, reduced }: { cell: Cell; char: string; geo: BoardGeometry; reduced: boolean }) {
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    p.value = reduced ? 1 : withTiming(1, { duration: 520, easing: Easing.out(Easing.quad) });
  }, [reduced, p]);

  const ring = useAnimatedStyle(() => ({ opacity: 1 - p.value, transform: [{ scale: 0.6 + 1.8 * p.value }] }));
  const ghost = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ translateY: -geo.pitch * 1.2 * p.value }, { scale: 1 + 0.4 * p.value }],
  }));
  const frame = { left: geo.pad + cell.x * geo.pitch, top: geo.pad + cell.y * geo.pitch, width: geo.cell, height: geo.cell };

  return (
    <View pointerEvents="none" {...hidden} style={[styles.piece, frame]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: geo.cell / 2 }, ring]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, ghost]}>
        <SlayText variant="label" weight="900" color={colors.limeGreen} style={{ fontSize: Math.round(geo.cell * 0.6) }}>
          {char}
        </SlayText>
      </Animated.View>
    </View>
  );
}

/** Where a tap sent the snake: a cyan target that pulses until the head arrives. */
export function TargetMarker({ cell, geo, reduced }: { cell: Cell; geo: BoardGeometry; reduced: boolean }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduced, pulse]);

  const ring = useAnimatedStyle(() => ({ opacity: 0.9 - 0.5 * pulse.value, transform: [{ scale: 0.85 + 0.3 * pulse.value }] }));
  const frame = { left: geo.pad + cell.x * geo.pitch, top: geo.pad + cell.y * geo.pitch, width: geo.cell, height: geo.cell };
  const dot = geo.cell * 0.28;

  return (
    <View pointerEvents="none" {...hidden} style={[styles.piece, styles.center, frame]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.target, { borderRadius: geo.cell / 2 }, ring]} />
      <View style={[styles.targetDot, { width: dot, height: dot, borderRadius: dot / 2 }]} />
    </View>
  );
}

/** The empty floor, a soft checkerboard. It never changes, so it never re-renders with the game. */
export const Floor = memo(function Floor({ geo }: { geo: BoardGeometry }) {
  const gap = geo.pitch - geo.cell;
  return (
    <View style={[styles.floor, { width: GRID * geo.cell + (GRID - 1) * gap, gap, margin: geo.pad }]}>
      {Array.from({ length: GRID * GRID }, (_, index) => (
        <View
          key={index}
          style={[
            styles.floorCell,
            (Math.floor(index / GRID) + index) % 2 === 0 ? styles.floorLight : styles.floorDark,
            { width: geo.cell, height: geo.cell },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  piece: { position: "absolute", left: 0, top: 0 },
  center: { alignItems: "center", justifyContent: "center" },
  bead: { overflow: "hidden", backgroundColor: colors.black },
  scale: { position: "absolute", backgroundColor: withAlpha(colors.black, 0.18), transform: [{ rotate: "45deg" }] },
  shine: { position: "absolute", backgroundColor: withAlpha(colors.white, 0.35) },
  head: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: colors.limeGreen,
    boxShadow: `0 0 10px 2px ${withAlpha(colors.limeGreen, 0.55)}`,
  },
  eye: { position: "absolute", alignItems: "flex-end", justifyContent: "center", backgroundColor: colors.white, paddingRight: 1 },
  pupil: { backgroundColor: colors.black },
  nostril: { position: "absolute", borderRadius: 99, backgroundColor: withAlpha(colors.black, 0.45) },
  tongue: { position: "absolute", borderRadius: 2, backgroundColor: colors.neonPink },
  fork: { position: "absolute", right: -2, borderRadius: 2, backgroundColor: colors.neonPink },
  forkUp: { top: -1, transform: [{ rotate: "-35deg" }] },
  forkDown: { bottom: -1, transform: [{ rotate: "35deg" }] },
  letter: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: withAlpha(colors.cyan, 0.75),
    backgroundColor: withAlpha(colors.cyan, 0.18),
    boxShadow: `0 0 8px 1px ${withAlpha(colors.cyan, 0.35)}`,
  },
  letterText: { letterSpacing: 0 },
  ring: { borderWidth: 2, borderColor: colors.limeGreen },
  target: { borderWidth: 2, borderColor: withAlpha(colors.cyan, 0.9) },
  targetDot: { backgroundColor: colors.cyan },
  floor: { flexDirection: "row", flexWrap: "wrap" },
  floorCell: { borderRadius: radii.sm / 2 },
  floorLight: { backgroundColor: withAlpha(colors.white, 0.07) },
  floorDark: { backgroundColor: withAlpha(colors.white, 0.035) },
});
