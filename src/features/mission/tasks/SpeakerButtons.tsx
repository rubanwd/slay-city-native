import { StyleSheet, View } from "react-native";

import { alpha, colors, withAlpha } from "@slay/tokens";

import { SlayPressable, SlayText } from "~/components/ui";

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
  return (
    <View style={styles.row}>
      <SlayPressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${label}`}
        haptic
        onPress={onPlay}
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
        onPress={onPlaySlow}
        style={({ pressed }) => [styles.small, pressed && styles.pressed]}
      >
        <SlayText variant="h2" accessible={false}>
          🐢
        </SlayText>
      </SlayPressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
