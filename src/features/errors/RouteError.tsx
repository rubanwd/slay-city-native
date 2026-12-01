import { Image } from "expo-image";
import { useRouter, type ErrorBoundaryProps } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { getGameMessages, type Locale } from "@slay/core";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { SlayButton, SlayText } from "~/components/ui";
import { reportError } from "~/lib/errorReporting";

export interface RouteErrorProps extends ErrorBoundaryProps {
  /** Which route group caught it — sent with the report. */
  where: string;
  locale?: Locale;
}

/**
 * What a route group shows instead of a crashed screen (WP-6.7): the snake,
 * a plain apology, Try again (re-renders the route) and Go home. The error is
 * reported once, when the screen appears.
 */
export function RouteError({ error, retry, where, locale = "en" }: RouteErrorProps) {
  const router = useRouter();
  // Takes the locale as a prop rather than reading the hook: a route group's
  // error boundary may be the thing that rendered because a provider threw.
  const strings = getGameMessages(locale).boot;
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    reportError(error, { where });
  }, [error, where]);

  return (
    <AppContainer style={styles.center}>
      <View style={styles.body} accessibilityRole="alert">
        <Image source={require("../../../assets/mascot/slay-base.webp")} style={styles.mascot} contentFit="contain" />
        <SlayText variant="h2" weight="900" accessibilityRole="header" style={styles.text}>
          {strings.crashTitle}
        </SlayText>
        <SlayText variant="body" color={alpha.white70} style={styles.text}>
          {strings.crashBody}
        </SlayText>
      </View>
      <View style={styles.actions}>
        <SlayButton
          variant="green"
          size="lg"
          loading={retrying}
          onPress={() => {
            setRetrying(true);
            void retry().finally(() => setRetrying(false));
          }}
        >
          {strings.crashRetry}
        </SlayButton>
        <SlayButton variant="ghost" onPress={() => router.replace("/")}>
          {strings.crashHome}
        </SlayButton>
      </View>
    </AppContainer>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: "center", gap: 32 },
  body: { alignItems: "center", gap: 12 },
  mascot: { width: 96, height: 96, opacity: 0.8 },
  text: { textAlign: "center" },
  actions: { gap: 12 },
});
