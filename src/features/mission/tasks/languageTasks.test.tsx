import { act, fireEvent, render, screen } from "@testing-library/react";
import * as Speech from "expo-speech";
import { afterEach, describe, expect, it, vi } from "vitest";

import { audioAdapter } from "~/lib/audio-adapter";

import { TaskRunner } from "../TaskRunner";
import { speechLanguage } from "../useSpeaker";

vi.mock("expo-speech", () => ({ speak: vi.fn(), stop: vi.fn() }));
const volume = vi.hoisted(() => ({ current: null as number | null }));
vi.mock("~/lib/device-volume", () => ({ getMediaVolume: () => volume.current }));
vi.mock("~/lib/audio-adapter", () => ({
  audioAdapter: { createSoundPlayer: vi.fn(), ensureAudioMode: vi.fn(() => Promise.resolve()) },
}));

afterEach(() => {
  vi.clearAllMocks();
  volume.current = null;
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const isDisabled = (name: string | RegExp) => button(name).getAttribute("aria-disabled") === "true";
/** Presses the first enabled tile with this exact label — a pool tile, not one already in the tray. */
const tapTile = (label: string) => {
  const tile = screen.getAllByRole("button", { name: label }).find((el) => el.getAttribute("aria-disabled") !== "true");
  if (!tile) throw new Error(`no free tile "${label}"`);
  fireEvent.click(tile);
};

function run(taskType: Parameters<typeof TaskRunner>[0]["taskType"], content: Parameters<typeof TaskRunner>[0]["content"]) {
  const onComplete = vi.fn();
  const onSkip = vi.fn();
  render(<TaskRunner taskType={taskType} content={content} onComplete={onComplete} onSkip={onSkip} actionLabel="Next" />);
  return { onComplete, onSkip };
}

describe("listen_catch", () => {
  const content = { sentence: "I like red apples", distractors: ["green"], translation: "Я люблю червоні яблука" };

  it("never shows the sentence before it is solved", () => {
    run("listen_catch", content);
    expect(screen.queryByText("I like red apples")).toBeNull();
    expect(screen.queryByText(/Hint/)).toBeNull();
  });

  it("speaks the sentence, and slower from the turtle (AC: slow playback)", async () => {
    run("listen_catch", content);
    await act(async () => press("Play the sentence"));
    expect(audioAdapter.ensureAudioMode).toHaveBeenCalledWith("speech");
    const [normal] = vi.mocked(Speech.speak).mock.calls;
    expect(normal[0]).toBe("I like red apples");

    await act(async () => press("Play the sentence slowly"));
    const slow = vi.mocked(Speech.speak).mock.calls[1];
    expect(slow[1]?.rate).toBeLessThan(normal[1]?.rate ?? 0);
  });

  it("tells the student to turn the sound up once they have tapped a speaker", async () => {
    run("listen_catch", content);
    expect(screen.queryByText(/Can't hear it/)).toBeNull();
    await act(async () => press("Play the sentence slowly"));
    expect(screen.getByText("🔈 Can't hear it? Turn up your phone's sound.")).toBeTruthy();
  });

  it("warns straight away, before any tap, when the phone's sound is off", () => {
    volume.current = 0;
    run("listen_catch", content);
    expect(screen.getByText("🔇 Your sound is off. Turn it up to hear the sentence.")).toBeTruthy();
  });

  it("nudges the student when the sound is very low", () => {
    volume.current = 0.05;
    run("listen_catch", content);
    expect(screen.getByText("🔈 Your sound is very low — turn it up.")).toBeTruthy();
  });

  it("says nothing about the sound when it is up, even after a tap", async () => {
    volume.current = 0.6;
    run("listen_catch", content);
    await act(async () => press("Play the sentence"));
    expect(screen.queryByText(/sound/)).toBeNull();
  });

  it("drops the warning on the next tap once the sound is turned up", async () => {
    volume.current = 0;
    run("listen_catch", content);
    volume.current = 0.5;
    await act(async () => press("Play the sentence"));
    expect(screen.queryByText(/Your sound is off/)).toBeNull();
  });

  it("asks Android for a valid language code, not the BCP 47 tag it can't read", () => {
    expect(speechLanguage("android")).toBe("en");
    expect(speechLanguage("ios")).toBe("en-US");
    expect(speechLanguage("web")).toBe("en-US");
  });

  it("shows the sentence when the phone can't speak it, so the task isn't stuck", async () => {
    vi.mocked(Speech.speak).mockImplementation((_text, options) => options?.onError?.(new Error("no voice")));
    run("listen_catch", content);
    expect(screen.queryByText(/can't play the sentence/)).toBeNull();
    await act(async () => press("Play the sentence"));
    expect(screen.getByText("🔇 This phone can't play the sentence — read it instead: “I like red apples”")).toBeTruthy();
    vi.mocked(Speech.speak).mockReset();
  });

  it("finishes once the words are tapped in the order heard", () => {
    const { onComplete } = run("listen_catch", content);
    expect(isDisabled("Next")).toBe(true);
    ["I", "like", "red", "apples"].forEach(tapTile);
    expect(screen.getByText("Perfect listening! 🎧")).toBeTruthy();
    expect(screen.getByText("I like red apples")).toBeTruthy();
    press("Next");
    expect(onComplete).toHaveBeenCalledWith(undefined);
  });

  it("empties the tray on a wrong answer, and gives the text as a hint after two", () => {
    run("listen_catch", content);
    ["like", "I", "red", "apples"].forEach(tapTile);
    expect(screen.getByText("Not quite — listen again!")).toBeTruthy();
    expect(screen.queryByText(/Hint/)).toBeNull();

    ["I", "like", "green", "apples"].forEach(tapTile);
    expect(screen.getByText("Hint: “I like red apples”")).toBeTruthy();
    expect(isDisabled("Next")).toBe(true);
  });

  it("plays the skip card for a sentence too short to build", () => {
    run("listen_catch", { sentence: "Hello" });
    expect(screen.getByText(/isn.t available yet/)).toBeTruthy();
  });
});

describe("error_detective", () => {
  const content = {
    sentence: "She don't like apples.",
    errorIndex: 1,
    correction: "doesn't",
    options: ["isn't", "not"],
    explanation: "With he, she or it we say doesn't.",
  };

  it("finds the wrong word, then takes the fix from the options", () => {
    const { onComplete } = run("error_detective", content);
    expect(screen.getByText("🔍 Tap the wrong word")).toBeTruthy();
    press("don't");
    expect(screen.getByText("✏️ Now fix it")).toBeTruthy();

    press("isn't");
    expect(isDisabled("isn't")).toBe(true);
    expect(isDisabled("Next")).toBe(true);

    press("doesn't");
    expect(screen.getByText("Case closed! 🎉")).toBeTruthy();
    expect(screen.getByText("With he, she or it we say doesn't.")).toBeTruthy();
    press("Next");
    expect(onComplete).toHaveBeenCalledWith(undefined);
  });

  it("praises a clean solve, and reads the fixed sentence aloud", async () => {
    run("error_detective", content);
    press("don't");
    press("doesn't");
    expect(screen.getByText("Sharp eyes, detective! 🕵️")).toBeTruthy();
    await act(async () => press("🔊 Hear it right"));
    expect(Speech.speak).toHaveBeenCalledWith("She doesn't like apples.", expect.anything());
  });

  it("points the wrong word out after two misses", () => {
    run("error_detective", content);
    press("She");
    expect(screen.getByText("That word is fine — keep looking!")).toBeTruthy();
    press("like");
    expect(screen.getByText("Look closely at the outlined word.")).toBeTruthy();
  });

  it("takes a typed fix when no options are authored, forgiving case", () => {
    run("error_detective", { sentence: "Yesterday I goed home.", errorWord: "goed", correction: "went" });
    press("goed");
    const field = screen.getByLabelText("The right word");
    fireEvent.change(field, { target: { value: "wented" } });
    press("Check");
    expect(screen.getByText("Not quite — try another word.")).toBeTruthy();

    fireEvent.change(field, { target: { value: "Went" } });
    press("Check");
    expect(screen.getByText("Case closed! 🎉")).toBeTruthy();
    expect(screen.getByRole("button", { name: "went" })).toBeTruthy();
  });
});

describe("role_play", () => {
  const content = {
    character: "Barista",
    scene: "At the café",
    nodes: [
      {
        id: "hi",
        line: "Hi! What would you like?",
        translation: "Привіт!",
        replies: [
          { text: "A tea, please.", next: "size" },
          { text: "Tea.", ok: false, feedback: "Say please!" },
        ],
      },
      { id: "size", line: "Small or large?", replies: [{ text: "Small, please.", next: "end" }] },
      { id: "end", line: "Here you go!" },
    ],
  };

  it("opens with the character's line and its translation", () => {
    run("role_play", content);
    expect(screen.getByText("📍 At the café")).toBeTruthy();
    expect(button("Hear: Hi! What would you like?")).toBeTruthy();
    expect(screen.getByText("Привіт!")).toBeTruthy();
    expect(isDisabled("Next")).toBe(true);
  });

  it("answers a reply that doesn't fit and keeps the same choices", async () => {
    run("role_play", content);
    await act(async () => press("Tea."));
    expect(button("Hear: Say please!")).toBeTruthy();
    expect(screen.getByText("Try a different reply.")).toBeTruthy();
    expect(button("A tea, please.")).toBeTruthy();
    expect(Speech.speak).toHaveBeenCalledWith("Say please!", expect.anything());
  });

  it("walks the conversation to its end, then lets the student move on", async () => {
    const { onComplete } = run("role_play", content);
    await act(async () => press("A tea, please."));
    expect(button("Hear: Small or large?")).toBeTruthy();
    await act(async () => press("Small, please."));
    expect(button("Hear: Here you go!")).toBeTruthy();
    expect(screen.getByText("Perfect conversation! ⭐")).toBeTruthy();
    press("Next");
    expect(onComplete).toHaveBeenCalledWith(undefined);
  });

  it("reads a bubble again when it is tapped", async () => {
    run("role_play", content);
    await act(async () => press("Hear: Hi! What would you like?"));
    expect(Speech.speak).toHaveBeenCalledWith("Hi! What would you like?", expect.anything());
  });

  it("plays the skip card for a conversation that could loop forever", () => {
    const { onSkip } = run("role_play", {
      nodes: [
        { id: "a", line: "A", replies: [{ text: "go", next: "b" }] },
        { id: "b", line: "B", replies: [{ text: "back", next: "a" }] },
      ],
    });
    press("Skip");
    expect(onSkip).toHaveBeenCalled();
  });
});
