import { StyleSheet } from "react-native";

import { alpha, colors } from "@slay/tokens";

import { AppContainer, Section } from "~/components/layout";
import { SlayText } from "~/components/ui";
import { useGameMessages } from "~/lib/locale";

import { SignOutButton } from "./SignOutButton";

/**
 * Where `roleHome("admin")` lands. The admin console is web-only (CLAUDE.md),
 * so an admin who signs in on the phone is told where to go instead.
 */
export function AdminNotice() {
  const t = useGameMessages().auth;
  return (
    <AppContainer style={styles.center}>
      <Section py="sm">
        <SlayText variant="label" color={colors.neonPink}>
          {t.adminBadge}
        </SlayText>
        <SlayText variant="h1">{t.adminTitle}</SlayText>
        <SlayText variant="body" color={alpha.white60}>
          {t.adminBody}
        </SlayText>
        <SignOutButton />
      </Section>
    </AppContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: "center",
  },
});
