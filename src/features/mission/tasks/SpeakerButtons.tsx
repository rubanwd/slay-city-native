import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayPressable, SlayText } from "~/components/ui";
import { useMediaVolume } from "~/hooks/useMediaVolume";
import { useGameMessages } from "~/lib/locale";

/**
 * What a speaker says about the phone's sound. Speech on a muted phone fails
 * without any error — the student just hears nothing — so:
 *
 * - sound off: a warning straight away, before they even tap;
 * - sound very low: a nudge to turn it up;
 * - volume unknown (web, a build without the `DeviceVolume` module): once
 *   they have tapped, a hint that the sound might be down;
 * - sound fine: nothing.
 *
 * `played` counts the taps.
 */
export function VolumeHint({ played, what }: { played: number; what: string }) {
  const t = useGameMessages().task;
  // Re-read on every render: each tap re-renders this with a new `played`.
  const state = useMediaVolume();

  if (state === "off") {
    return (
      <View style={styles.warning} accessibilityRole="alert" accessibilityLiveRegion="assertive">
        <SlayText variant="bodyStrong" color={colors.neonPink} style={styles.hint}>
          {t.soundMuted(what)}
        </SlayText>
      </View>
    );
  }
  if (state === "low") {
    return (
      <SlayText
        variant="small"
        color={colors.neonPink}
        style={styles.hint}
        accessibilityLiveRegion="polite"
      >
        {t.soundLow}
      </SlayText>
    );
  }
  if (state === "unknown" && played > 0) {
    return (
      <SlayText
        variant="small"
        color={alpha.white60}
        style={styles.hint}
        accessibilityLiveRegion="polite"
      >
        {t.soundUnknown}
      </SlayText>
    );
  }
  return null;
}

/**
 * The big 🔊 and the smaller 🐢 "play it slowly" button that sit above a
 * listening task — the spelling bee's speaker, plus the slow one.
 */
export function SpeakerButtons({
  onPlay,
  onPlaySlow,
  label,
}: {
  onPlay: () => void;
  onPlaySlow: () => void;
  /** What is being played, for screen readers — "the sentence". */
  label: string;
}) {
  const t = useGameMessages().task;
  const [played, setPlayed] = useState(0);
  const play = (run: () => void) => () => {
    setPlayed((n) => n + 1);
    run();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <SlayPressable
          accessibilityRole="button"
          accessibilityLabel={t.play(label)}
          haptic
          onPress={play(onPlay)}
          style={({ pressed }) => [styles.big, pressed && styles.pressed]}
        >
          <SlayText variant="display" accessible={false}>
            🔊
          </SlayText>
        </SlayPressable>
        <SlayPressable
          accessibilityRole="button"
          accessibilityLabel={t.playSlowly(label)}
          haptic
          onPress={play(onPlaySlow)}
          style={({ pressed }) => [styles.small, pressed && styles.pressed]}
        >
          <SlayText variant="h2" accessible={false}>
            🐢
          </SlayText>
        </SlayPressable>
      </View>
      <VolumeHint played={played} what={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  hint: { textAlign: "center" },
  warning: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: withAlpha(colors.neonPink, 0.6),
    backgroundColor: withAlpha(colors.neonPink, 0.12),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  big: {
    width: 96,
    height: 96,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.cyan,
    backgroundColor: withAlpha(colors.cyan, 0.1),
  },
  small: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: alpha.white40,
    backgroundColor: alpha.white5,
  },
  pressed: { transform: [{ scale: 0.95 }] },
});
