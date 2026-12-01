import { View } from "react-native";

import type { RhymeMatchContent } from "@slay/core";

import { useGameMessages } from "~/lib/locale";

import type { TaskProps } from "../taskContract";
import { ChoiceTask } from "./ChoiceTask";
import { TaskHint, TaskWord } from "./TaskText";

/** Port of upstream's `RhymeMatchTask`: tap the word that rhymes with the target. */
export function RhymeMatchTask({ content, onComplete, actionLabel }: TaskProps<RhymeMatchContent>) {
  const t = useGameMessages().task;
  return (
    <ChoiceTask
      layout="grid"
      options={content.options}
      correctIndex={content.correctIndex}
      successText={t.rhymeSuccess}
      onComplete={onComplete}
      actionLabel={actionLabel}
      header={() => (
        <View>
          <TaskHint>{content.prompt}</TaskHint>
          <TaskWord>{content.targetWord}</TaskWord>
        </View>
      )}
    />
  );
}
