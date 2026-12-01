import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";

import { loadProfile } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { SignOutButton } from "~/features/auth";
import { useGameMessages } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { ProfileScreen } from "./ProfileScreen";
import { PROFILE_QUERY_KEY } from "./queryKeys";

/**
 * `/profile`: loads the profile (`loadProfile`). If it can't, Log Out is still
 * offered — the profile is where a student goes to sign out, and that must
 * never depend on the network.
 */
export function ProfileLoader() {
  const messages = useGameMessages();
  const t = messages.profile;
  const profile = useQuery({ queryKey: [PROFILE_QUERY_KEY], queryFn: () => loadProfile(supabase) });

  if (profile.isPending) {
    return (
      <AppContainer>
        <FullScreenLoader label={t.loading} />
      </AppContainer>
    );
  }

  if (profile.isError) {
    return (
      <AppContainer style={styles.center}>
        <View style={styles.message}>
          <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
            {t.loadFailed}
          </SlayText>
          <SlayButton loading={profile.isFetching} onPress={() => profile.refetch()}>
            {messages.common.tryAgain}
          </SlayButton>
          <SignOutButton />
        </View>
      </AppContainer>
    );
  }

  return <ProfileScreen {...profile.data} refreshing={profile.isRefetching} onRefresh={() => profile.refetch()} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  message: { width: "100%", gap: 16 },
  centerText: { textAlign: "center" },
});
