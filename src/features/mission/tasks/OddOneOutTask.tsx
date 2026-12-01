import type { OddOneOutContent } from "@slay/core";

import { useGameMessages } from "~/lib/locale";

import type { TaskProps } from "../taskContract";
import { ChoiceTask } from "./ChoiceTask";
import { TaskPrompt } from "./TaskText";

/** Port of upstream's `OddOneOutTask`: tap the word that doesn't belong. */
export function OddOneOutTask({ content, onComplete, actionLabel }: TaskProps<OddOneOutContent>) {
  const t = useGameMessages().task;
  return (
    <ChoiceTask
      layout="grid"
      options={content.words}
      correctIndex={content.oddIndex}
      successText={t.oddOneOutSuccess}
      failText={t.oddOneOutFail}
      onComplete={onComplete}
      actionLabel={actionLabel}
      header={() => <TaskPrompt>{content.prompt}</TaskPrompt>}
    />
  );
}
