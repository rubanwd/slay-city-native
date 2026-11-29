import { describe, expect, it } from "vitest";

import {
  chooseRolePlayReply,
  errorDetectiveFixedWords,
  isErrorFix,
  isListenCatchSolved,
  isRolePlayOver,
  listenCatchTiles,
  startRolePlay,
} from "./languageTasks";
import {
  parseErrorDetectiveContent,
  parseListenCatchContent,
  parseRolePlayContent,
  type ErrorDetectiveContent,
  type ListenCatchContent,
  type RolePlayContent,
} from "./types";

function listen(sentence: string, distractors: string[] = []): ListenCatchContent {
  const parsed = parseListenCatchContent({ sentence, distractors });
  if (!parsed) throw new Error("fixture did not parse");
  return parsed;
}

describe("listenCatchTiles", () => {
  it("lays out every word and distractor once, never already in order", () => {
    const content = listen("I can see a big red bus", ["car", "blue"]);
    for (let run = 0; run < 50; run++) {
      const tiles = listenCatchTiles(content);
      expect(tiles.map((t) => t.text).sort()).toEqual(
        [...content.words, ...content.distractors].sort()
      );
      const firstWords = tiles
        .slice(0, content.words.length)
        .map((t) => t.text)
        .join(" ");
      expect(firstWords).not.toBe(content.sentence);
    }
  });
});

describe("isListenCatchSolved", () => {
  const content = listen("the cat and the dog");
  const tiles = content.words.map((text, id) => ({ id, text }));

  it("accepts the sentence in order, either copy of a repeated word included", () => {
    expect(isListenCatchSolved(content, tiles, [0, 1, 2, 3, 4])).toBe(true);
    expect(isListenCatchSolved(content, tiles, [3, 1, 2, 0, 4])).toBe(true);
  });

  it("rejects the wrong order and a partial answer", () => {
    expect(isListenCatchSolved(content, tiles, [1, 0, 2, 3, 4])).toBe(false);
    expect(isListenCatchSolved(content, tiles, [0, 1, 2])).toBe(false);
  });
});

function detective(raw: Record<string, string | number>): ErrorDetectiveContent {
  const parsed = parseErrorDetectiveContent(raw);
  if (!parsed) throw new Error("fixture did not parse");
  return parsed;
}

describe("Error Detective", () => {
  it("accepts the fix whatever its case or edge punctuation", () => {
    const content = detective({
      sentence: "She don't like it.",
      errorIndex: 1,
      correction: "doesn't",
    });
    expect(isErrorFix(content, "Doesn't")).toBe(true);
    expect(isErrorFix(content, " doesn't. ")).toBe(true);
    expect(isErrorFix(content, "dont")).toBe(false);
    expect(isErrorFix(content, "")).toBe(false);
  });

  it("carries the wrong word's punctuation over to a bare fix", () => {
    const content = detective({ sentence: "Yesterday I goed.", errorIndex: 2, correction: "went" });
    expect(errorDetectiveFixedWords(content)).toEqual(["Yesterday", "I", "went."]);
  });

  it("uses an authored fix with its own punctuation as written", () => {
    const content = detective({ sentence: "Is it your?", errorIndex: 2, correction: "yours?" });
    expect(errorDetectiveFixedWords(content)).toEqual(["Is", "it", "yours?"]);
  });
});

function rolePlay(): RolePlayContent {
  const parsed = parseRolePlayContent({
    character: "Barista",
    nodes: [
      {
        id: "hi",
        line: "Hi! What would you like?",
        translation: "Привіт!",
        replies: [
          { text: "A tea, please.", next: "size" },
          { text: "Tea.", ok: false, feedback: "Say please!" },
          { text: "Nothing, bye!", next: null },
        ],
      },
      { id: "size", line: "Small or large?", replies: [{ text: "Small.", next: "end" }] },
      { id: "end", line: "Here you go!" },
    ],
  });
  if (!parsed) throw new Error("fixture did not parse");
  return parsed;
}

describe("role play", () => {
  it("opens with the character's first line", () => {
    const state = startRolePlay(rolePlay());
    expect(state.nodeId).toBe("hi");
    expect(state.transcript).toEqual([
      { from: "character", text: "Hi! What would you like?", translation: "Привіт!", ok: true },
    ]);
  });

  it("answers a reply that doesn't fit, counts it, and keeps the same choices", () => {
    const content = rolePlay();
    const state = chooseRolePlayReply(content, startRolePlay(content), 1);
    expect(state.nodeId).toBe("hi");
    expect(state.misses).toBe(1);
    expect(state.transcript.slice(-2).map((l) => [l.from, l.text, l.ok])).toEqual([
      ["student", "Tea.", false],
      ["character", "Say please!", true],
    ]);
  });

  it("walks to the end node and finishes there", () => {
    const content = rolePlay();
    let state = startRolePlay(content);
    state = chooseRolePlayReply(content, state, 0);
    expect(state.nodeId).toBe("size");
    state = chooseRolePlayReply(content, state, 0);
    expect(isRolePlayOver(state)).toBe(true);
    expect(state.transcript.at(-1)?.text).toBe("Here you go!");
    expect(chooseRolePlayReply(content, state, 0)).toBe(state);
  });

  it("ends right away on a fitting reply that leads nowhere", () => {
    const content = rolePlay();
    const state = chooseRolePlayReply(content, startRolePlay(content), 2);
    expect(isRolePlayOver(state)).toBe(true);
    expect(state.transcript.at(-1)).toMatchObject({ from: "student", text: "Nothing, bye!" });
  });

  it("ignores an index with no reply behind it", () => {
    const content = rolePlay();
    const state = startRolePlay(content);
    expect(chooseRolePlayReply(content, state, 7)).toBe(state);
  });
});
