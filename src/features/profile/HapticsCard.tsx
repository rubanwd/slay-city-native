import { StyleSheet, Switch, View } from "react-native";

import { getGameMessages, type Locale } from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayText } from "~/components/ui";
import { setHapticsEnabled, useHapticsEnabled } from "~/lib/haptics";

/**
 * The global haptics switch (WP-6.3): one toggle on every role's profile,
 * stored on the device, that silences every pattern in `~/lib/haptics`.
 */
export function HapticsCard({ locale }: { locale: Locale }) {
  const enabled = useHapticsEnabled();
  // Takes the locale as a prop: every role's profile shows this card, and each
  // resolves its own language (a parent's follows the phone, a student's does not).
  const strings = getGameMessages(locale).profile;

  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <SlayText variant="label" color={alpha.white50}>
          {strings.hapticsTitle}
        </SlayText>
        <SlayText variant="small" color={alpha.white50}>
          {strings.hapticsHint}
        </SlayText>
      </View>
      <Switch
        accessibilityLabel={strings.hapticsTitle}
        value={enabled}
        onValueChange={(value) => void setHapticsEnabled(value)}
        trackColor={{ false: alpha.white15, true: withAlpha(colors.limeGreen, 0.5) }}
        thumbColor={enabled ? colors.limeGreen : colors.white}
        ios_backgroundColor={alpha.white15}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: alpha.white10,
    backgroundColor: colors.surface,
    padding: 16,
  },
  text: { flex: 1, gap: 4 },
});
