import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, StyleSheet, View } from "react-native";

import { loadMapScreen, resetLocationProgress, restartMyLevel } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { useSession } from "~/hooks/useSession";
import { useBootHold } from "~/lib/boot";
import { useGameMessages } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { CityMap, type MapArrival } from "./CityMap";

export const MAP_QUERY_KEY = "map";

type ResetResult = { ok: true } | { ok: false; error: string };

function confirm(cancel: string, title: string, message: string, action: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancel, style: "cancel", onPress: () => resolve(false) },
      { text: action, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

/**
 * The student map with its data: `loadMapScreen` from `@slay/data` (the web
 * page's queries), restart and replay through their RPC wrappers. Both resets
 * ask first, with the web's wording, and refetch the map afterwards — the
 * mobile `revalidatePath`.
 */
export function MapScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const messages = useGameMessages();
  const t = messages.map;
  const { session } = useSession();
  const params = useLocalSearchParams<{ focus?: string; milestone?: MapArrival["milestone"]; name?: string }>();

  const map = useQuery({
    queryKey: [MAP_QUERY_KEY, session?.user.id],
    queryFn: () => loadMapScreen(supabase),
    enabled: Boolean(session),
  });

  const reset = useMutation({
    mutationFn: (run: () => Promise<ResetResult>) => run(),
    onSuccess: (result) => {
      if (!result.ok) Alert.alert(messages.common.somethingWrong, result.error);
      return queryClient.invalidateQueries({ queryKey: [MAP_QUERY_KEY] });
    },
    onError: (error) => Alert.alert(messages.common.somethingWrong, error.message),
  });

  // At start-up the app's one loader covers this; afterwards it is the screen's own.
  useBootHold(map.isPending, t.loading);

  if (map.isPending) {
    return (
      <AppContainer edges={["top"]}>
        <FullScreenLoader label={t.loading} />
      </AppContainer>
    );
  }

  if (map.isError) {
    return (
      <AppContainer edges={["top"]} style={styles.center}>
        <View style={styles.error}>
          <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
            {t.loadFailed}
          </SlayText>
          <SlayButton loading={map.isFetching} onPress={() => map.refetch()}>
            {messages.common.tryAgain}
          </SlayButton>
        </View>
      </AppContainer>
    );
  }

  return (
    <AppContainer edges={["top"]} flush>
      <CityMap
        {...map.data}
        arrival={params}
        restarting={reset.isPending}
        onStartMission={(missionId) => router.push({ pathname: "/mission/[missionId]", params: { missionId } })}
        onRestartLocation={async (locationId, name) => {
          if (await confirm(messages.common.cancel, t.restartTitle(name), t.restartBody, t.restartAction)) {
            reset.mutate(() => resetLocationProgress(supabase, locationId));
          }
        }}
        onReplayLevel={async (levelName) => {
          if (
            await confirm(
              messages.common.cancel,
              t.replayTitle(levelName),
              t.replayBody,
              t.replayAction,
            )
          ) {
            reset.mutate(() => restartMyLevel(supabase));
          }
        }}
      />
    </AppContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    width: "100%",
    gap: 16,
  },
  centerText: {
    textAlign: "center",
  },
});
