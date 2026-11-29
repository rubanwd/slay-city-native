import { describe, expect, it } from "vitest";

import {
  MAX_ROLE_PLAY_NODES,
  parseCrosswordContent,
  parseErrorDetectiveContent,
  parseFillBlankContent,
  parseFlashcardsContent,
  parseListenCatchContent,
  parseMatchingContent,
  parseMemoryCardsContent,
  parseRolePlayContent,
  parseStorySequencingContent,
  parseWordSearchContent,
  ROLE_PLAY_RETRY_LINE,
} from "./types";

/**
 * These cover the guarantees the task components rely on to be finishable at
 * all: authored content is untrusted JSONB, and a parser that passes a
 * contradiction through leaves the student on a task they cannot complete.
 */

describe("parseMatchingContent", () => {
  it("numbers pairs itself, so duplicate authored ids can't collide", () => {
    const parsed = parseMatchingContent({
      prompt: "Match",
      pairs: [
        { id: "same", word: "Cat", match: "кіт" },
        { id: "same", word: "Dog", match: "собака" },
      ],
    });
    expect(parsed?.pairs.map((p) => p.id)).toEqual(["0", "1"]);
  });
});

describe("parseMemoryCardsContent", () => {
  it("numbers pairs itself", () => {
    const parsed = parseMemoryCardsContent({
      pairs: [
        { id: "x", word: "Sun", match: "сонце" },
        { id: "x", word: "Moon", match: "місяць" },
      ],
    });
    expect(parsed?.pairs.map((p) => p.id)).toEqual(["0", "1"]);
  });
});

describe("parseFlashcardsContent / parseStorySequencingContent", () => {
  it("gives every card and step a unique id", () => {
    const cards = parseFlashcardsContent({
      cards: [
        { id: "1", front: "a", back: "b" },
        { id: "1", front: "c", back: "d" },
      ],
    });
    expect(cards?.cards.map((c) => c.id)).toEqual(["0", "1"]);

    const steps = parseStorySequencingContent({
      steps: [
        { id: "s", text: "First" },
        { id: "s", text: "Then" },
      ],
    });
    expect(steps?.steps.map((s) => s.id)).toEqual(["0", "1"]);
  });
});

describe("parseFillBlankContent", () => {
  it("slots the answer into options that left it out", () => {
    const parsed = parseFillBlankContent({
      sentence: "I see the ____.",
      answer: "cat",
      options: ["dog", "bird", "fish"],
    });
    expect(parsed?.options).toContain("cat");
    expect(parsed?.options).toHaveLength(4);
  });

  it("leaves options that already hold the answer alone, whatever the case", () => {
    const parsed = parseFillBlankContent({
      sentence: "I see the ____.",
      answer: "cat",
      options: ["Cat", "dog"],
    });
    expect(parsed?.options).toEqual(["Cat", "dog"]);
  });

  it("keeps a typed-answer task (fewer than two options) as typed", () => {
    const parsed = parseFillBlankContent({ sentence: "___", answer: "cat", options: [] });
    expect(parsed?.options).toEqual([]);
  });
});

describe("parseWordSearchContent", () => {
  it("drops repeated words, which could never all be crossed off", () => {
    const parsed = parseWordSearchContent({ words: ["CAT", "cat", "DOG"], size: 6 });
    expect(parsed?.words).toEqual(["CAT", "DOG"]);
  });
});

describe("parseCrosswordContent", () => {
  it("drops an entry placed far outside a playable grid", () => {
    const parsed = parseCrosswordContent({
      entries: [
        { answer: "CAT", clue: "Pet", row: 0, col: 0, direction: "across" },
        { answer: "DOG", clue: "Pet", row: 900, col: 0, direction: "across" },
      ],
    });
    expect(parsed?.entries.map((e) => e.answer)).toEqual(["CAT"]);
  });

  it("drops a crossing whose letter contradicts one already placed", () => {
    const parsed = parseCrosswordContent({
      entries: [
        { answer: "CAT", clue: "Pet", row: 0, col: 0, direction: "across" },
        // Would need a D where the CAT above puts an A.
        { answer: "DOG", clue: "Pet", row: 0, col: 1, direction: "down" },
      ],
    });
    expect(parsed?.entries.map((e) => e.answer)).toEqual(["CAT"]);
  });

  it("keeps a crossing that agrees", () => {
    const parsed = parseCrosswordContent({
      entries: [
        { answer: "CAT", clue: "Pet", row: 0, col: 0, direction: "across" },
        { answer: "ANT", clue: "Bug", row: 0, col: 1, direction: "down" },
      ],
    });
    expect(parsed?.entries).toHaveLength(2);
  });

  it("returns null when nothing survives", () => {
    expect(parseCrosswordContent({ entries: [{ answer: "A", clue: "letter", row: 0, col: 0 }] })).toBeNull();
  });
});

describe("parseListenCatchContent", () => {
  it("splits the sentence into answer words, single-spaced", () => {
    const parsed = parseListenCatchContent({ sentence: "  Where   is the cat? " });
    expect(parsed?.words).toEqual(["Where", "is", "the", "cat?"]);
    expect(parsed?.sentence).toBe("Where is the cat?");
    expect(parsed?.prompt).toBe("Listen and build what you hear");
  });

  it("drops distractors that are answer words or repeats, and keeps four at most", () => {
    const parsed = parseListenCatchContent({
      sentence: "I like the dog.",
      distractors: ["dog", "Like", "cat", "cat", "a", "an", "his", "her"],
    });
    expect(parsed?.distractors).toEqual(["cat", "a", "an", "his"]);
  });

  it("rejects a sentence too short or too long to build", () => {
    expect(parseListenCatchContent({ sentence: "Hello" })).toBeNull();
    expect(parseListenCatchContent({ sentence: Array(15).fill("word").join(" ") })).toBeNull();
    expect(parseListenCatchContent({})).toBeNull();
  });

  it("accepts the snake_case audio key", () => {
    expect(parseListenCatchContent({ sentence: "Good morning", audio_url: "a.mp3" })?.audioUrl).toBe("a.mp3");
  });
});

describe("parseErrorDetectiveContent", () => {
  const base = { sentence: "She don't like apples.", errorIndex: 1, correction: "doesn't" };

  it("keeps the authored sentence and slots the fix into the options", () => {
    const parsed = parseErrorDetectiveContent({ ...base, options: ["isn't", "not"] });
    expect(parsed?.words).toEqual(["She", "don't", "like", "apples."]);
    expect(parsed?.options).toContain("doesn't");
    expect(parsed?.options).toHaveLength(3);
  });

  it("finds the wrong word by text when no index is given", () => {
    const parsed = parseErrorDetectiveContent({
      sentence: "Yesterday I goed home.",
      errorWord: "goed",
      correction: "went",
    });
    expect(parsed?.errorIndex).toBe(2);
    expect(parsed?.options).toEqual([]);
  });

  it("rejects a fix that is the same word as the mistake", () => {
    expect(parseErrorDetectiveContent({ ...base, correction: "Don't" })).toBeNull();
  });

  it("rejects an index outside the sentence and a missing fix", () => {
    expect(parseErrorDetectiveContent({ ...base, errorIndex: 4 })).toBeNull();
    expect(parseErrorDetectiveContent({ ...base, errorIndex: 1.5 })).toBeNull();
    expect(parseErrorDetectiveContent({ ...base, correction: " " })).toBeNull();
    expect(parseErrorDetectiveContent({ sentence: base.sentence, errorWord: "pears", correction: "x" })).toBeNull();
  });
});

describe("parseRolePlayContent", () => {
  const nodes = [
    {
      id: "hi",
      line: "Hi! What would you like?",
      replies: [
        { text: "A tea, please.", next: "bye" },
        { text: "Tea.", ok: false, feedback: "Say please!" },
        { text: "Whatever.", correct: false },
      ],
    },
    { id: "bye", line: "Here you go!" },
  ];

  it("keys nodes by id and fills in the defaults", () => {
    const parsed = parseRolePlayContent({ nodes });
    expect(parsed?.startId).toBe("hi");
    expect(parsed?.character).toBe("Friend");
    expect(parsed?.nodes.bye.replies).toEqual([]);
    expect(parsed?.nodes.hi.replies[1]).toEqual({ text: "Tea.", ok: false, next: null, feedback: "Say please!" });
    expect(parsed?.nodes.hi.replies[2].feedback).toBe(ROLE_PLAY_RETRY_LINE);
  });

  it("treats a reply as fitting unless it says otherwise", () => {
    expect(parseRolePlayContent({ nodes })?.nodes.hi.replies[0].ok).toBe(true);
  });

  it("rejects a reply that points at a node that doesn't exist", () => {
    const broken = [{ ...nodes[0], replies: [{ text: "A tea", next: "nowhere" }] }, nodes[1]];
    expect(parseRolePlayContent({ nodes: broken })).toBeNull();
  });

  it("rejects a node where every reply is wrong", () => {
    const stuck = [{ id: "hi", line: "Hi!", replies: [{ text: "No", ok: false }] }];
    expect(parseRolePlayContent({ nodes: stuck })).toBeNull();
  });

  it("rejects a conversation that can loop forever", () => {
    const loop = [
      { id: "a", line: "A", replies: [{ text: "go", next: "b" }] },
      { id: "b", line: "B", replies: [{ text: "back", next: "a" }] },
    ];
    expect(parseRolePlayContent({ nodes: loop })).toBeNull();
  });

  it("allows two paths that meet again", () => {
    const diamond = [
      { id: "a", line: "A", replies: [{ text: "left", next: "b" }, { text: "right", next: "c" }] },
      { id: "b", line: "B", replies: [{ text: "on", next: "d" }] },
      { id: "c", line: "C", replies: [{ text: "on", next: "d" }] },
      { id: "d", line: "D" },
    ];
    expect(parseRolePlayContent({ nodes: diamond })).not.toBeNull();
  });

  it("rejects duplicate ids, an unknown start and oversized content", () => {
    expect(parseRolePlayContent({ nodes: [nodes[1], nodes[1]] })).toBeNull();
    expect(parseRolePlayContent({ nodes, start: "missing" })).toBeNull();
    const many = Array.from({ length: MAX_ROLE_PLAY_NODES + 1 }, (_, i) => ({ id: `n${i}`, line: "Hi" }));
    expect(parseRolePlayContent({ nodes: many })).toBeNull();
    expect(parseRolePlayContent({ nodes: [] })).toBeNull();
  });
});
