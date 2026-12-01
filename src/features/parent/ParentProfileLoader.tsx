import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";

import { getGameMessages, getMessages } from "@slay/core";
import { loadParentProfile } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { SignOutButton } from "~/features/auth";
import { useLocalePreference, useParentLocale } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { ParentProfileScreen } from "./ParentProfileScreen";

/** `/parent/profile`: the parent's account (`loadParentProfile`) in their language. */
export function ParentProfileLoader() {
  const { locale, detected, manual } = useParentLocale();
  const native = getGameMessages(locale);
  const { choose } = useLocalePreference();
  // Under ["profile", …] so the rename card's refresh reaches it too.
  const profile = useQuery({ queryKey: ["profile", "parent"], queryFn: () => loadParentProfile(supabase) });

  if (profile.isPending) {
    return (
      <AppContainer>
        <FullScreenLoader label={getMessages(locale).common.loading} mascot={false} />
      </AppContainer>
    );
  }
  if (profile.isError) {
    return (
      <AppContainer style={styles.center}>
        <View style={styles.message}>
          <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
            {native.parent.profileFailed}
          </SlayText>
          <SlayButton loading={profile.isFetching} onPress={() => profile.refetch()}>
            {native.common.tryAgain}
          </SlayButton>
          <SignOutButton />
        </View>
      </AppContainer>
    );
  }

  return <ParentProfileScreen {...profile.data} locale={locale} manualLocale={manual} detectedLocale={detected} onChooseLocale={choose} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  message: { width: "100%", gap: 16 },
  centerText: { textAlign: "center" },
});
