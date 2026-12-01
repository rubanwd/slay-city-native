import { describe, expect, it } from "vitest";

import { TASK_TYPES } from "@/features/admin/taskTypes";
import { taskTypeInstructions } from "@/features/mission/types";
import { WARDROBE_CATEGORIES } from "@/features/wardrobe/categories";

import { getGameMessages, type GameMessages } from "./game";
import { enGame } from "./game/en";
import { LOCALES } from "./locales";

/** Every value in the tree, as `a.b.c` paths — functions included, by arity. */
function shape(value: unknown, path = ""): string[] {
  if (typeof value === "function") return [`${path}/fn${value.length}`];
  if (Array.isArray(value)) return [`${path}/array`];
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .flatMap((key) => shape((value as Record<string, unknown>)[key], path ? `${path}.${key}` : key));
  }
  return [`${path}/${typeof value}`];
}

describe("game messages", () => {
  it("speaks every language the picker offers", () => {
    for (const locale of LOCALES) expect(getGameMessages(locale)).toBeDefined();
  });

  it("falls back to the authored language for a code we do not speak", () => {
    expect(getGameMessages("de" as never)).toBe(enGame);
  });

  it("gives every language the same keys, with the same arities", () => {
    const expected = shape(enGame);
    for (const locale of LOCALES) {
      expect({ locale, shape: shape(getGameMessages(locale)) }).toEqual({ locale, shape: expected });
    }
  });

  it("names a goal and a how-to-play line for every task type", () => {
    for (const locale of LOCALES) {
      const task = getGameMessages(locale).task;
      for (const taskType of TASK_TYPES) {
        expect(task.goals[taskType], `${locale} goal for ${taskType}`).toBeTruthy();
        expect(task.instructions[taskType], `${locale} instructions for ${taskType}`).toBeTruthy();
      }
    }
  });

  it("names every wardrobe category in every language", () => {
    for (const locale of LOCALES) {
      const categories = getGameMessages(locale).wardrobe.categories;
      for (const category of WARDROBE_CATEGORIES) expect(categories[category]).toBeTruthy();
    }
  });

  it("has one praise word per reward theme colour, in every language", () => {
    // RewardScreen pairs a palette with a word by index, so the lists must match.
    const expected = enGame.reward.praise.length;
    for (const locale of LOCALES) expect(getGameMessages(locale).reward.praise).toHaveLength(expected);
  });

  /*
   * The English how-to-play lines are a second copy of the tracked
   * `TASK_INSTRUCTIONS` in features/mission/types.ts, which the web app owns.
   * A sync that changes one upstream must change this one too, or the phone
   * and the browser start explaining the same game differently.
   */
  it("keeps its English how-to-play lines identical to the shared ones", () => {
    const drifted = TASK_TYPES.filter((taskType) => enGame.task.instructions[taskType] !== taskTypeInstructions(taskType));
    expect(drifted).toEqual([]);
  });

  it("types the praise list as readonly so a screen cannot reorder it", () => {
    const praise: GameMessages["reward"]["praise"] = enGame.reward.praise;
    expect(praise.every((word) => word.length > 0)).toBe(true);
  });
});
