import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { alpha, colors, withAlpha } from "@slay/tokens";

import { SlayPressable, SlayText } from "~/components/ui";

/**
 * The line under a speaker once it has been tapped. The app cannot read the
 * phone's volume, and speech on a muted phone fails without any error — the
 * student just hears nothing and can't tell why. So whoever taps a speaker is
 * told, once, where the sound goes.
 */
export function VolumeHint() {
  return (
    <SlayText
      variant="small"
      color={alpha.white60}
      style={styles.hint}
      accessibilityLiveRegion="polite"
    >
      {"🔈 Can't hear it? Turn up your phone's sound."}
    </SlayText>
  );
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
  const [played, setPlayed] = useState(false);
  const play = (run: () => void) => () => {
    setPlayed(true);
    run();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <SlayPressable
          accessibilityRole="button"
          accessibilityLabel={`Play ${label}`}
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
          accessibilityLabel={`Play ${label} slowly`}
          haptic
          onPress={play(onPlaySlow)}
          style={({ pressed }) => [styles.small, pressed && styles.pressed]}
        >
          <SlayText variant="h2" accessible={false}>
            🐢
          </SlayText>
        </SlayPressable>
      </View>
      {played ? <VolumeHint /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  hint: { textAlign: "center" },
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
