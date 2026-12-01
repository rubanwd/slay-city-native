import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { loadHomeworkList, loadHomeworkTopic } from "@slay/data";
import { alpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { FullScreenLoader, SlayButton, SlayText } from "~/components/ui";
import { useGameMessages } from "~/lib/locale";
import { supabase } from "~/lib/supabase";

import { HomeworkScreen } from "./HomeworkScreen";
import { HomeworkTopicScreen } from "./HomeworkTopicScreen";
import { HOMEWORK_QUERY_KEY } from "./queryKeys";

function Centered({ children }: { children: ReactNode }) {
  return (
    <AppContainer style={styles.center}>
      <View style={styles.message}>{children}</View>
    </AppContainer>
  );
}

function Failed({ text, onRetry, retrying }: { text: string; onRetry?: () => void; retrying?: boolean }) {
  const messages = useGameMessages();
  const router = useRouter();
  return (
    <Centered>
      <SlayText variant="body" color={alpha.white60} style={styles.centerText}>
        {text}
      </SlayText>
      {onRetry ? (
        <SlayButton loading={retrying} onPress={onRetry}>
          {messages.common.tryAgain}
        </SlayButton>
      ) : null}
      <SlayButton variant="ghost" onPress={() => router.navigate("/homework")}>
        {messages.homework.backToHomework}
      </SlayButton>
    </Centered>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <AppContainer>
      <FullScreenLoader label={label} />
    </AppContainer>
  );
}

/** `/homework`: loads the list (`loadHomeworkList`); pull to refresh. */
export function HomeworkListLoader() {
  const t = useGameMessages().homework;
  const list = useQuery({ queryKey: [HOMEWORK_QUERY_KEY, "list"], queryFn: () => loadHomeworkList(supabase) });

  if (list.isPending) return <Loading label={t.loading} />;
  if (list.isError) {
    return (
      <Failed
        text={t.loadFailed}
        onRetry={() => list.refetch()}
        retrying={list.isFetching}
      />
    );
  }
  return (
    <HomeworkScreen
      groupNames={list.data.groupNames}
      topics={list.data.topics}
      refreshing={list.isRefetching}
      onRefresh={() => list.refetch()}
    />
  );
}

/** `/homework/[topicId]`: loads one topic (`loadHomeworkTopic`). */
export function HomeworkTopicLoader({ topicId }: { topicId: string }) {
  const t = useGameMessages().homework;
  const topic = useQuery({
    queryKey: [HOMEWORK_QUERY_KEY, "topic", topicId],
    queryFn: () => loadHomeworkTopic(supabase, topicId),
    // A topic keeps the cards and test it opened with; a refetch mid-flow
    // could reorder them under the student. The chat keeps itself fresh.
    staleTime: Infinity,
  });

  if (topic.isPending) return <Loading label={t.loadingTopic} />;
  if (topic.isError) {
    return (
      <Failed
        text={t.loadTopicFailed}
        onRetry={() => topic.refetch()}
        retrying={topic.isFetching}
      />
    );
  }
  if (!topic.data) return <Failed text={t.topicUnavailable} />;
  return <HomeworkTopicScreen {...topic.data} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  message: { width: "100%", gap: 16 },
  centerText: { textAlign: "center" },
});
