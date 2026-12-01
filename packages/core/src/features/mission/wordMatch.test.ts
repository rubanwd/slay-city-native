import { describe, expect, it } from "vitest";

import { parseWordMatchContent } from "./types";
import {
  STAR_KIND,
  countCleared,
  createBoard,
  createContext,
  createRng,
  findGroups,
  findHint,
  findRuns,
  goalsMet,
  hasValidMove,
  isValidSwap,
  pickTargets,
  playMove,
  shuffleBoard,
  type WordMatchBoard,
  type WordMatchContext,
  type WordMatchSpecial,
} from "./wordMatch";

/**
 * Builds a board from rows of letters: A–F are word kinds 0–5, `*` is a star.
 * `specials` puts a power on a cell, keyed "row,col".
 */
function make(rows: string[], specials: Record<string, WordMatchSpecial> = {}): WordMatchBoard {
  let id = 1000;
  return rows.map((line, r) =>
    [...line].map((ch, c) => {
      if (ch === "*") return { id: id++, kind: STAR_KIND, special: "star" as const };
      return { id: id++, kind: ch.charCodeAt(0) - 65, special: specials[`${r},${c}`] ?? null };
    })
  );
}

/** A context whose refills never line up by themselves: kinds cycle 3,4,5,3,4,5… */
function quietContext(size: number): WordMatchContext {
  let n = 0;
  const kinds = [3, 4, 5];
  return {
    size,
    kinds: 6,
    rng: () => {
      const k = kinds[n++ % 3];
      return (k + 0.5) / 6;
    },
    nextId: (() => {
      let id = 1;
      return () => id++;
    })(),
  };
}

const kindsOf = (board: WordMatchBoard) =>
  board.map((row) =>
    row
      .map((t) => (t ? (t.kind === STAR_KIND ? "*" : String.fromCharCode(65 + t.kind)) : "."))
      .join("")
  );

describe("createBoard", () => {
  it("never starts with a line already made, and always has a move", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const ctx = createContext(4, createRng(seed));
      const board = createBoard(ctx);
      expect(board).toHaveLength(7);
      expect(board.every((row) => row.length === 7 && row.every(Boolean))).toBe(true);
      expect(findRuns(board)).toEqual([]);
      expect(hasValidMove(board)).toBe(true);
    }
  });

  it("only uses the kinds in play, with unique tile ids", () => {
    const board = createBoard(createContext(5, createRng(7)));
    const tiles = board.flat();
    expect(new Set(tiles.map((t) => t!.id)).size).toBe(49);
    expect(tiles.every((t) => t!.kind >= 0 && t!.kind < 5)).toBe(true);
  });

  it("is repeatable for the same seed", () => {
    const a = createBoard(createContext(4, createRng(42)));
    const b = createBoard(createContext(4, createRng(42)));
    expect(kindsOf(a)).toEqual(kindsOf(b));
  });

  it("refuses fewer than three kinds", () => {
    expect(() => createBoard(createContext(2, createRng(1)))).toThrow();
  });
});

describe("findRuns / findGroups", () => {
  it("finds horizontal and vertical lines of three or more", () => {
    const board = make(["AAAB", "BCDB", "CDCB", "DCDA"]);
    const runs = findRuns(board);
    expect(runs).toHaveLength(2);
    expect(runs.find((r) => r.dir === "h")?.cells).toHaveLength(3);
    expect(runs.find((r) => r.dir === "v")?.cells.map((c) => c.col)).toEqual([3, 3, 3]);
  });

  it("joins an L into one group that makes a bomb", () => {
    const board = make(["ABCD", "ACDB", "AAAC", "BCDA"]);
    const groups = findGroups(board);
    expect(groups).toHaveLength(1);
    expect(groups[0].cells).toHaveLength(5);
    expect(groups[0].creates).toBe("bomb");
  });

  it("makes a row blaster from four across, a column blaster from four down, a star from five", () => {
    expect(findGroups(make(["AAAAB", "BCDBC", "CDBCD", "DBCDB", "BCDBC"]))[0].creates).toBe("row");
    expect(findGroups(make(["ABCD", "ACDB", "ADBC", "ABCD"]))[0].creates).toBe("col");
    expect(findGroups(make(["AAAAA", "BCDBC", "CDBCD", "DBCDB", "BCDBC"]))[0].creates).toBe("star");
  });

  it("never counts stars as part of a line", () => {
    expect(findRuns(make(["A*A", "BCD", "CDB"]))).toEqual([]);
  });
});

describe("isValidSwap", () => {
  const board = make(["ABAD", "BACD", "CDBA", "DCAB"]);

  it("accepts a neighbour swap that lines up three", () => {
    // The A at (1,1) moving up to (0,1) makes A A A on row 0.
    expect(isValidSwap(board, { row: 1, col: 1 }, { row: 0, col: 1 })).toBe(true);
  });

  it("rejects a swap that makes no line, and anything not next door", () => {
    expect(isValidSwap(board, { row: 3, col: 0 }, { row: 3, col: 1 })).toBe(false);
    expect(isValidSwap(board, { row: 0, col: 0 }, { row: 1, col: 1 })).toBe(false);
    expect(isValidSwap(board, { row: 0, col: 0 }, { row: 0, col: 2 })).toBe(false);
    expect(isValidSwap(board, { row: 0, col: 3 }, { row: 0, col: 4 })).toBe(false);
  });

  it("always accepts a star, and two powers together", () => {
    expect(isValidSwap(make(["*B", "CD"]), { row: 0, col: 0 }, { row: 0, col: 1 })).toBe(true);
    const powers = make(["AB", "CD"], { "0,0": "row", "0,1": "bomb" });
    expect(isValidSwap(powers, { row: 0, col: 0 }, { row: 0, col: 1 })).toBe(true);
  });
});

describe("playMove", () => {
  it("returns null for an illegal move", () => {
    const board = make(["ABC", "BCA", "CAB"]);
    expect(playMove(board, { row: 0, col: 0 }, { row: 2, col: 2 }, quietContext(3))).toBeNull();
  });

  it("clears the line, drops the tiles above and refills from the top", () => {
    const board = make(["BCDE", "CDEB", "AABA", "DEBC"]);
    const result = playMove(board, { row: 2, col: 2 }, { row: 2, col: 3 }, quietContext(4))!;
    expect(result).not.toBeNull();
    const first = result.steps[0];
    expect(first.cleared.map((c) => c.tile.kind)).toEqual([0, 0, 0]);
    // Three columns lost one tile each: everything above falls one row, one new tile each.
    expect(first.added).toHaveLength(3);
    expect(first.added.every((a) => a.pos.row === 0 && a.fromRow === -1)).toBe(true);
    expect(first.fell.every((f) => f.to.row === f.from.row + 1)).toBe(true);
    expect(result.board.flat().every(Boolean)).toBe(true);
    expect(countCleared(result.steps, 6)[0]).toBeGreaterThanOrEqual(3);
  });

  it("leaves a star where the player made five in a row", () => {
    // Row 2 is A A B A A; bringing the A up from (3,2) fills the gap.
    const board = make(["BCDEB", "CDEBC", "AABAA", "DEADB", "EBCDE"]);
    const result = playMove(board, { row: 3, col: 2 }, { row: 2, col: 2 }, quietContext(5))!;
    const step = result.steps[0];
    expect(step.cleared).toHaveLength(4);
    expect(step.upgraded).toHaveLength(1);
    expect(step.upgraded[0].tile.special).toBe("star");
    expect(step.upgraded[0].pos).toEqual({ row: 2, col: 2 });
  });

  it("makes a row blaster for exactly four", () => {
    const board = make(["BCDEB", "CDEBC", "AABAC", "DEADB", "EBCDE"]);
    const result = playMove(board, { row: 3, col: 2 }, { row: 2, col: 2 }, quietContext(5))!;
    const step = result.steps[0];
    expect(step.cleared).toHaveLength(3);
    expect(step.upgraded[0].tile.special).toBe("row");
    expect(step.upgraded[0].pos).toEqual({ row: 2, col: 2 });
  });

  it("fires a row blaster caught in a line and clears its whole row", () => {
    const board = make(["BCDEB", "CDEBC", "AABDC", "DEADB", "EBCDE"], { "2,0": "row" });
    const result = playMove(board, { row: 3, col: 2 }, { row: 2, col: 2 }, quietContext(5))!;
    const step = result.steps[0];
    expect(step.blasts.map((b) => b.special)).toContain("row");
    const rowTwo = step.cleared.filter((c) => c.pos.row === 2);
    expect(rowTwo).toHaveLength(5);
  });

  it("a star swapped with a tile clears every tile of that word", () => {
    const board = make(["ABAB", "B*BA", "ABAB", "BABA"]);
    const aCount = board.flat().filter((t) => t!.kind === 0).length;
    const result = playMove(board, { row: 1, col: 1 }, { row: 0, col: 1 }, quietContext(4))!;
    const cleared = result.steps[0].cleared;
    expect(cleared.filter((c) => c.tile.kind === 1)).toHaveLength(
      board.flat().filter((t) => t!.kind === 1).length
    );
    expect(cleared.some((c) => c.tile.kind === STAR_KIND)).toBe(true);
    expect(cleared.filter((c) => c.tile.kind === 0)).toHaveLength(0);
    expect(aCount).toBeGreaterThan(0);
  });

  it("two stars clear the whole board", () => {
    const board = make(["**B", "CDE", "DEC"]);
    const result = playMove(board, { row: 0, col: 0 }, { row: 0, col: 1 }, quietContext(3))!;
    expect(result.steps[0].cleared).toHaveLength(9);
  });

  it("two blasters swapped together clear a cross", () => {
    const board = make(["BCDEB", "CDEBC", "DEBCD", "EBCDE", "BCDEB"], {
      "2,1": "row",
      "2,2": "col",
    });
    const result = playMove(board, { row: 2, col: 1 }, { row: 2, col: 2 }, quietContext(5))!;
    const cleared = result.steps[0].cleared.map((c) => `${c.pos.row},${c.pos.col}`);
    for (let i = 0; i < 5; i++) {
      expect(cleared).toContain(`2,${i}`);
      expect(cleared).toContain(`${i},2`);
    }
  });

  it("keeps going through cascades and always ends on a playable board", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const ctx = createContext(4, createRng(seed));
      let board = createBoard(ctx);
      for (let move = 0; move < 25; move++) {
        const hint = findHint(board);
        expect(hint).not.toBeNull();
        const result = playMove(board, hint![0], hint![1], ctx)!;
        expect(result).not.toBeNull();
        expect(result.steps.length).toBeGreaterThan(0);
        board = result.board;
        expect(board.flat().every(Boolean)).toBe(true);
        expect(findRuns(board)).toEqual([]);
        expect(hasValidMove(board)).toBe(true);
        const ids = board.flat().map((t) => t!.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });
});

describe("shuffleBoard", () => {
  it("keeps the same tiles and leaves no line", () => {
    const ctx = createContext(4, createRng(3));
    const board = createBoard(ctx);
    const shuffled = shuffleBoard(board, ctx);
    const ids = (b: WordMatchBoard) =>
      b
        .flat()
        .map((t) => t!.id)
        .sort((x, y) => x - y);
    expect(ids(shuffled)).toEqual(ids(board));
    expect(findRuns(shuffled)).toEqual([]);
    expect(hasValidMove(shuffled)).toBe(true);
  });
});

describe("goals", () => {
  it("picks distinct targets", () => {
    const targets = pickTargets(5, 3, createRng(9));
    expect(new Set(targets).size).toBe(3);
    expect(targets.every((t) => t >= 0 && t < 5)).toBe(true);
    expect(pickTargets(2, 5, createRng(9))).toHaveLength(2);
  });

  it("is met once every goal word has enough tiles", () => {
    const goals = [
      { kind: 0, need: 3 },
      { kind: 2, need: 2 },
    ];
    expect(goalsMet(goals, [3, 0, 1])).toBe(false);
    expect(goalsMet(goals, [4, 0, 2])).toBe(true);
  });
});

describe("parseWordMatchContent", () => {
  const words = [
    { word: "Doctor", translation: "лікар", emoji: "🧑‍⚕️" },
    { word: "Nurse", translation: "медсестра", emoji: "💉" },
    { word: "Teacher", translation: "вчитель", emoji: "🧑‍🏫" },
    { word: "Cook", translation: "кухар", emoji: "🧑‍🍳" },
    { word: "Pilot", translation: "пілот", emoji: "🧑‍✈️" },
  ];

  it("parses a full picture board with defaults", () => {
    const content = parseWordMatchContent({ words });
    expect(content).toMatchObject({ goalMode: "word", targetCount: 3, perTarget: 10, moves: 20 });
    expect(content?.words).toHaveLength(5);
  });

  it("leaves two words out of the goals by default", () => {
    expect(parseWordMatchContent({ words: words.slice(0, 4) })?.targetCount).toBe(2);
  });

  it("clamps the numbers and keeps at least one word out of the goals", () => {
    const content = parseWordMatchContent({
      words: words.slice(0, 4),
      targetCount: 9,
      perTarget: 100,
      moves: 1,
    });
    expect(content).toMatchObject({ targetCount: 3, perTarget: 20, moves: 5 });
  });

  it("drops repeated words and words sharing a picture", () => {
    const content = parseWordMatchContent({
      words: [...words, { word: "doctor", emoji: "🐶" }, { word: "Vet", emoji: "💉" }],
    });
    expect(content?.words.map((w) => w.word)).toEqual([
      "Doctor",
      "Nurse",
      "Teacher",
      "Cook",
      "Pilot",
    ]);
  });

  it("falls back to an English-word board when pictures are missing", () => {
    const content = parseWordMatchContent({
      goalMode: "listen",
      words: words.map(({ word, translation }) => ({ word, translation })),
    });
    expect(content?.goalMode).toBe("translation");
  });

  it("caps the board at six words and rejects fewer than four", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ word: `w${i}`, emoji: `${i}️⃣` }));
    expect(parseWordMatchContent({ words: many })?.words).toHaveLength(6);
    expect(parseWordMatchContent({ words: words.slice(0, 3) })).toBeNull();
    expect(parseWordMatchContent({ words: "nope" })).toBeNull();
    expect(parseWordMatchContent(null)).toBeNull();
  });
});
