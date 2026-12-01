import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { loadPlacementScreen } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { useGameMessages } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { PlacementTest } from "./PlacementTest";

/** `/placement-test`: loads the questions, levels and mascot (`loadPlacementScreen`), then the test. */
export function PlacementLoader() {
  const messages = useGameMessages();
  const t = messages.placement;
  const router = useRouter();
  // Fresh questions every visit: the set is what an admin last published.
  const screen = useQuery({ queryKey: ["placement"], queryFn: () => loadPlacementScreen(supabase), gcTime: 0 });

  if (screen.isPending) {
    return (
      <AppContainer>
        <FullScreenLoader label={t.loading} />
      </AppContainer>
    );
  }

  if (screen.isError) {
    return (
      <AppContainer style={styles.center}>
        <View style={styles.message}>
          <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
            {t.loadFailed}
          </SlayText>
          <SlayButton loading={screen.isFetching} onPress={() => screen.refetch()}>
            {messages.common.tryAgain}
          </SlayButton>
          <SlayButton variant="ghost" onPress={() => router.navigate("/profile")}>
            {t.backToProfile}
          </SlayButton>
        </View>
      </AppContainer>
    );
  }

  return <PlacementTest {...screen.data} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  message: { width: "100%", gap: 16 },
  centerText: { textAlign: "center" },
});
