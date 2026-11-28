import { useEffect, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayText } from "~/components/ui";
import { useReducedMotion } from "~/hooks/useReducedMotion";

/**
 * The reactions every task shares, so a right or wrong answer feels the same
 * in every game: a wrong answer shakes, a right one pops and bursts. All of it
 * moves only `transform` and `opacity`, and all of it stands still under
 * Reduce Motion.
 */

/** A quick left-right shake, played each time `trigger` goes up (a miss count, say). Zero never shakes. */
export function useShake(trigger: number) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);

  useEffect(() => {
    if (reduced || trigger === 0) return;
    x.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [trigger, reduced, x]);

  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
}

/** A springy bump in size, played each time `trigger` goes up. Zero never bumps. */
export function useBump(trigger: number, size = 1.12) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced || trigger === 0) return;
    scale.value = withSequence(withTiming(size, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 220 }));
  }, [trigger, reduced, scale, size]);

  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}

/** Grows in from small as it first appears — `delayMs` staggers a row of them. */
export function usePopIn(delayMs = 0) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(reduced ? 1 : 0.6);
  const opacity = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      opacity.value = 1;
      return;
    }
    scale.value = withDelay(delayMs, withSpring(1, { damping: 9, stiffness: 200 }));
    opacity.value = withDelay(delayMs, withTiming(1, { duration: 160 }));
  }, [reduced, delayMs, scale, opacity]);

  return useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
}

/** Wraps children in a view that pops in on mount. */
export function PopIn({ children, delayMs = 0, style }: { children: ReactNode; delayMs?: number; style?: StyleProp<ViewStyle> }) {
  const pop = usePopIn(delayMs);
  return <Animated.View style={[style, pop]}>{children}</Animated.View>;
}

const BURST_COLORS = [colors.limeGreen, colors.cyan, colors.neonPink, colors.purple];
const BURST_COUNT = 12;

/** A ring of confetti that flies out from the centre once, on mount. Decorative: hidden from screen readers. */
export function Burst({ distance = 90 }: { distance?: number }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={styles.burst} accessible={false} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: BURST_COUNT }, (_, i) => (
        <Particle
          key={i}
          angle={(i / BURST_COUNT) * Math.PI * 2}
          distance={distance * (i % 2 === 0 ? 1 : 0.7)}
          color={BURST_COLORS[i % BURST_COLORS.length]}
        />
      ))}
    </View>
  );
}

function Particle({ angle, distance, color }: { angle: number; distance: number; color: string }) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) });
  }, [t]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value,
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      { translateY: Math.sin(angle) * distance * t.value },
      { scale: 1 - 0.5 * t.value },
    ],
  }));

  return <Animated.View style={[styles.particle, { backgroundColor: color }, style]} />;
}

/**
 * The verdict after an answer, as a pill with a ✓ or ✗ badge: it pops in, a
 * right answer bursts confetti, a wrong one shakes. Says nothing to haptics —
 * the task buzzes at the moment of the tap.
 */
export function ResultBanner({
  ok,
  children,
  footnote,
}: {
  ok: boolean;
  children: ReactNode;
  footnote?: ReactNode;
}) {
  const pop = usePopIn();
  const shake = useShake(ok ? 0 : 1);
  const tone = ok ? colors.limeGreen : colors.neonPink;

  return (
    <View style={styles.resultWrap}>
      {ok ? <Burst /> : null}
      <Animated.View style={shake}>
        <Animated.View
          style={[styles.result, { borderColor: withAlpha(tone, 0.6), backgroundColor: withAlpha(tone, 0.12) }, pop]}
          accessibilityLiveRegion="polite"
        >
          <View style={[styles.badge, { backgroundColor: tone }]} accessible={false}>
            <SlayText variant="bodyStrong" weight="900" color={colors.black}>
              {ok ? "✓" : "✗"}
            </SlayText>
          </View>
          <View style={styles.resultText}>
            <SlayText variant="bodyStrong" weight="700" color={tone}>
              {children}
            </SlayText>
            {footnote ? (
              <SlayText variant="small" color={alpha.white60}>
                {footnote}
              </SlayText>
            ) : null}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  burst: {
    position: "absolute",
    left: "50%",
    top: "50%",
    width: 0,
    height: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  particle: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  resultWrap: {
    alignItems: "stretch",
  },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
});
