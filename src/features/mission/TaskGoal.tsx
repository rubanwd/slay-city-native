import { StyleSheet, View } from "react-native";

import { taskTypeInstructions, type MissionTaskType } from "@slay/core";
import { alpha, colors, radii, withAlpha } from "@slay/tokens";

import { SlayText } from "~/components/ui";

import { TASK_GOALS } from "./taskGoals";
import { PopIn } from "./tasks/Feedback";

/**
 * The banner above every task: what to do, in a few big words, with the game's
 * icon, and the how-to-play line under it — so a student never has to find
 * the "i" button to learn what the screen wants. Pops in as each task starts.
 * `compact` drops the how-to line, for the games that need the whole screen.
 */
export function TaskGoal({ taskType, compact = false }: { taskType: MissionTaskType; compact?: boolean }) {
  const goal = TASK_GOALS[taskType];
  if (!goal) return null;
  const howTo = compact ? "" : taskTypeInstructions(taskType);

  return (
    <PopIn style={styles.card}>
      <View style={styles.icon} accessible={false}>
        <SlayText variant="h3">{goal.icon}</SlayText>
      </View>
      <View style={styles.text}>
        <SlayText variant="h3" weight="900" accessibilityRole="header">
          {goal.title}
        </SlayText>
        {howTo ? (
          <SlayText variant="small" color={alpha.white70}>
            {howTo}
          </SlayText>
        ) : null}
      </View>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: withAlpha(colors.purple, 0.6),
    backgroundColor: withAlpha(colors.purple, 0.15),
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha.white10,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
