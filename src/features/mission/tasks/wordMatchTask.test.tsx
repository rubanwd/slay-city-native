import { act, fireEvent, render, screen } from "@testing-library/react";
import * as Speech from "expo-speech";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TaskRunner } from "../TaskRunner";

vi.mock("expo-speech", () => ({ speak: vi.fn(), stop: vi.fn() }));
vi.mock("~/lib/audio-adapter", () => ({
  audioAdapter: { createSoundPlayer: vi.fn(), ensureAudioMode: vi.fn(() => Promise.resolve()) },
}));

afterEach(() => {
  vi.clearAllMocks();
});

const JOBS = [
  { word: "Doctor", translation: "лікар", emoji: "🩺" },
  { word: "Nurse", translation: "медсестра", emoji: "💉" },
  { word: "Teacher", translation: "вчитель", emoji: "🧑‍🏫" },
  { word: "Driver", translation: "водій", emoji: "🚌" },
  { word: "Cook", translation: "кухар", emoji: "🧑‍🍳" },
];

function run(content: Record<string, unknown>) {
  const onComplete = vi.fn();
  const onSkip = vi.fn();
  render(
    <TaskRunner
      taskType="word_match"
      content={content as never}
      onComplete={onComplete}
      onSkip={onSkip}
      actionLabel="Next"
    />
  );
  // react-native-web reports layout through a ResizeObserver, which jsdom
  // lacks — call the handler directly so the board measures and draws.
  const nodes = [...document.querySelectorAll("div")].filter(
    (node) =>
      typeof (node as unknown as Record<string, unknown>).__reactLayoutHandler === "function"
  ) as unknown as { __reactLayoutHandler: (event: object) => void }[];
  act(() =>
    nodes.forEach((node) =>
      node.__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 358, height: 0 } } })
    )
  );
  return { onComplete, onSkip };
}

const englishGoals = () => JOBS.filter((w) => screen.queryAllByText(w.word).length > 0);

describe("word_match", () => {
  it("shows three English goals of ten, twenty moves, and a locked finish button", () => {
    run({ words: JOBS });
    expect(englishGoals()).toHaveLength(3);
    expect(screen.getAllByText("10")).toHaveLength(3);
    expect(screen.getByText("20")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" }).getAttribute("aria-disabled")).toBe("true");
  });

  it("never names the picture goals in Ukrainian — the student has to know the English", () => {
    run({ words: JOBS });
    for (const word of JOBS) expect(screen.queryByText(word.translation)).toBeNull();
  });

  it("gives translated goals over English-word tiles", () => {
    run({ goalMode: "translation", words: JOBS });
    const shown = JOBS.filter((w) => screen.queryByText(w.translation));
    expect(shown).toHaveLength(3);
    // Every English word is on the board as a tile.
    for (const word of JOBS) expect(screen.getAllByText(word.word).length).toBeGreaterThan(0);
  });

  it("only speaks the goals in listen mode", async () => {
    run({ goalMode: "listen", words: JOBS });
    expect(englishGoals()).toHaveLength(0);
    const speakers = screen.getAllByRole("button", { name: "Hear the word" });
    expect(speakers).toHaveLength(3);
    await act(async () => fireEvent.click(speakers[0]));
    const [said] = vi.mocked(Speech.speak).mock.calls[0];
    expect(JOBS.map((w) => w.word)).toContain(said);
  });

  it("describes the board for a screen reader", () => {
    run({ words: JOBS });
    expect(screen.getByLabelText("Word Match board")).toBeTruthy();
  });

  it("shows the skip card for a board with too few words", () => {
    const { onSkip } = run({ words: JOBS.slice(0, 3) });
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(onSkip).toHaveBeenCalled();
  });
});
