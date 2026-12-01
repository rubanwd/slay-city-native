import { View } from "react-native";

import type { AntonymMatchContent } from "@slay/core";

import { useGameMessages } from "~/lib/locale";

import type { TaskProps } from "../taskContract";
import { ChoiceTask } from "./ChoiceTask";
import { TaskHint, TaskWord } from "./TaskText";

/** Port of upstream's `AntonymMatchTask`: tap the option that means the opposite. */
export function AntonymMatchTask({ content, onComplete, actionLabel }: TaskProps<AntonymMatchContent>) {
  const t = useGameMessages().task;
  return (
    <ChoiceTask
      layout="grid"
      options={content.options}
      correctIndex={content.correctIndex}
      successText={t.antonymSuccess}
      onComplete={onComplete}
      actionLabel={actionLabel}
      header={() => (
        <View>
          <TaskHint>{t.antonymPrompt}</TaskHint>
          <TaskWord>{content.word}</TaskWord>
        </View>
      )}
    />
  );
}
