import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { loadMission } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { useGameMessages } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { MissionScreen } from "./MissionScreen";

/** `/mission/[missionId]`: loads the mission (`loadMission`) and runs it. */
export function MissionLoader({ missionId }: { missionId: string }) {
  const messages = useGameMessages();
  const t = messages.mission;
  const router = useRouter();
  const mission = useQuery({
    queryKey: ["mission", missionId],
    queryFn: () => loadMission(supabase, missionId),
    // A mission run keeps the content it started with; a refetch mid-run
    // could reorder the tasks under the player.
    staleTime: Infinity,
  });

  if (mission.isPending) {
    return (
      <AppContainer>
        <FullScreenLoader label={t.loading} />
      </AppContainer>
    );
  }

  if (mission.isError || !mission.data) {
    return (
      <AppContainer style={styles.center}>
        <View style={styles.message}>
          <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
            {mission.isError ? t.loadFailed : t.unavailable}
          </SlayText>
          {mission.isError ? (
            <SlayButton loading={mission.isFetching} onPress={() => mission.refetch()}>
              {messages.common.tryAgain}
            </SlayButton>
          ) : null}
          <SlayButton variant="ghost" onPress={() => router.replace("/map")}>
            {t.backToMap}
          </SlayButton>
        </View>
      </AppContainer>
    );
  }

  return <MissionScreen {...mission.data} />;
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    width: "100%",
    gap: 16,
  },
  centerText: {
    textAlign: "center",
  },
});
