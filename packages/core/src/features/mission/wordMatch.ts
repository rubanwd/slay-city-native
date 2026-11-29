/**
 * Board rules for the Word Match task — a match-three board whose tiles are
 * the words of a mission. Kept free of React (and of any platform API) so the
 * web and the native app play by exactly the same rules, and so every rule is
 * unit-testable.
 *
 * The model is a square grid of tiles. Each tile has a `kind` — the index of
 * the word it shows — and optionally a power (`special`). A player swaps two
 * neighbouring tiles; a swap that lines up three or more of a kind is kept,
 * anything else is undone. A kept swap resolves into a list of `steps`, one per
 * cascade wave: what was cleared, what fell, what dropped in from above. The
 * UI only animates those steps; it never decides anything itself.
 *
 * Powers:
 *   - four in a row      → a "row" (horizontal match) or "col" (vertical) blaster
 *                          that clears its whole line when it goes off;
 *   - an L or T shape    → a "bomb" that clears the 3×3 around it;
 *   - five in a line     → a "star" with no word of its own: swapped with any
 *                          tile it clears every tile of that tile's word.
 * Two powers swapped together always fire, even without a match.
 */

/** Side length of the board, in tiles. */
export const WORD_MATCH_SIZE = 7;

/** Kind carried by a star tile, which belongs to no word. */
export const STAR_KIND = -1;

export type WordMatchSpecial = "row" | "col" | "bomb" | "star";

export interface WordMatchTile {
  /** Stable identity for the UI to animate the same tile from cell to cell. */
  id: number;
  /** Index of the word the tile shows, or `STAR_KIND`. */
  kind: number;
  special: WordMatchSpecial | null;
}

export interface Pos {
  row: number;
  col: number;
}

/** `board[row][col]`; `null` only transiently, while a step is being resolved. */
export type WordMatchBoard = (WordMatchTile | null)[][];

/** A random source returning floats in [0, 1) — `Math.random` or a seeded one. */
export type Rng = () => number;

export interface WordMatchContext {
  size: number;
  /** How many different words (tile kinds) are in play. */
  kinds: number;
  rng: Rng;
  /** Hands out a fresh tile id on every call. */
  nextId: () => number;
}

export interface PlacedTile {
  tile: WordMatchTile;
  pos: Pos;
}

/** One wave of a resolved move: clear, power up, fall, refill. */
export interface WordMatchStep {
  /** Tiles removed this wave, with where they were. */
  cleared: PlacedTile[];
  /** Tiles that stayed in place but turned into a power. */
  upgraded: PlacedTile[];
  /** Powers that went off this wave (for effects), with where they were. */
  blasts: { pos: Pos; special: WordMatchSpecial }[];
  /** Surviving tiles that fell to a lower cell. */
  fell: { id: number; from: Pos; to: Pos }[];
  /** New tiles. `fromRow` is the (negative) row they start falling from. */
  added: { tile: WordMatchTile; pos: Pos; fromRow: number }[];
  /** The board once the wave has settled. */
  board: WordMatchBoard;
}

export interface WordMatchMoveResult {
  /** The board straight after the swap, before anything is cleared. */
  swapped: WordMatchBoard;
  steps: WordMatchStep[];
  /** Set when the settled board had no move left and had to be reshuffled. */
  shuffled: WordMatchBoard | null;
  /** The board the player continues from. */
  board: WordMatchBoard;
}

/* ── Randomness ──────────────────────────────────────────────────────────── */

/** A small seeded generator (mulberry32), so tests and replays are repeatable. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a function that hands out 1, 2, 3, … (or from `start`). */
export function createIdSource(start = 1): () => number {
  let next = start;
  return () => next++;
}

export function createContext(
  kinds: number,
  rng: Rng = Math.random,
  size: number = WORD_MATCH_SIZE
): WordMatchContext {
  return { size, kinds, rng, nextId: createIdSource() };
}

function randomInt(rng: Rng, max: number): number {
  return Math.min(max - 1, Math.floor(rng() * max));
}

/** Picks `count` distinct indices out of `0..total-1`, in random order. */
export function pickTargets(total: number, count: number, rng: Rng = Math.random): number[] {
  const all = Array.from({ length: total }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, Math.max(0, Math.min(count, total)));
}

/* ── Board helpers ───────────────────────────────────────────────────────── */

export function cloneBoard(board: WordMatchBoard): WordMatchBoard {
  return board.map((row) => row.slice());
}

export function tileAt(board: WordMatchBoard, pos: Pos): WordMatchTile | null {
  return board[pos.row]?.[pos.col] ?? null;
}

export function isAdjacent(a: Pos, b: Pos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

const posKey = (pos: Pos) => `${pos.row},${pos.col}`;

function fromKey(key: string): Pos {
  const [row, col] = key.split(",").map(Number);
  return { row, col };
}

function inBounds(board: WordMatchBoard, pos: Pos): boolean {
  return pos.row >= 0 && pos.row < board.length && pos.col >= 0 && pos.col < board.length;
}

function newTile(ctx: WordMatchContext, kind: number, special: WordMatchSpecial | null = null) {
  return { id: ctx.nextId(), kind, special };
}

/** Kind of the tile at `pos` if it can take part in a line, otherwise null. */
function lineKind(board: WordMatchBoard, row: number, col: number): number | null {
  const tile = board[row]?.[col];
  return tile && tile.kind !== STAR_KIND ? tile.kind : null;
}

/* ── Matching ────────────────────────────────────────────────────────────── */

export interface WordMatchRun {
  kind: number;
  dir: "h" | "v";
  cells: Pos[];
}

/** Every straight line of three or more same-kind tiles. */
export function findRuns(board: WordMatchBoard): WordMatchRun[] {
  const size = board.length;
  const runs: WordMatchRun[] = [];
  for (let row = 0; row < size; row++) {
    let start = 0;
    for (let col = 1; col <= size; col++) {
      const kind = lineKind(board, row, start);
      if (col < size && kind !== null && lineKind(board, row, col) === kind) continue;
      if (kind !== null && col - start >= 3) {
        const cells = [];
        for (let c = start; c < col; c++) cells.push({ row, col: c });
        runs.push({ kind, dir: "h", cells });
      }
      start = col;
    }
  }
  for (let col = 0; col < size; col++) {
    let start = 0;
    for (let row = 1; row <= size; row++) {
      const kind = lineKind(board, start, col);
      if (row < size && kind !== null && lineKind(board, row, col) === kind) continue;
      if (kind !== null && row - start >= 3) {
        const cells = [];
        for (let r = start; r < row; r++) cells.push({ row: r, col });
        runs.push({ kind, dir: "v", cells });
      }
      start = row;
    }
  }
  return runs;
}

export interface WordMatchGroup {
  kind: number;
  cells: Pos[];
  runs: WordMatchRun[];
  /** The power this group leaves behind, if it was big enough. */
  creates: WordMatchSpecial | null;
}

/** Joins runs that share a tile (an L, a T, a +) into one group. */
export function findGroups(board: WordMatchBoard): WordMatchGroup[] {
  const runs = findRuns(board);
  const parent = runs.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const owner = new Map<string, number>();
  runs.forEach((run, i) => {
    for (const cell of run.cells) {
      const key = posKey(cell);
      const other = owner.get(key);
      if (other === undefined) owner.set(key, i);
      else parent[root(i)] = root(other);
    }
  });

  const byRoot = new Map<number, WordMatchRun[]>();
  runs.forEach((run, i) => {
    const r = root(i);
    byRoot.set(r, [...(byRoot.get(r) ?? []), run]);
  });

  return [...byRoot.values()].map((groupRuns) => {
    const seen = new Set<string>();
    const cells: Pos[] = [];
    for (const run of groupRuns) {
      for (const cell of run.cells) {
        if (seen.has(posKey(cell))) continue;
        seen.add(posKey(cell));
        cells.push(cell);
      }
    }
    const longest = Math.max(...groupRuns.map((run) => run.cells.length));
    const hasBoth = groupRuns.some((r) => r.dir === "h") && groupRuns.some((r) => r.dir === "v");
    let creates: WordMatchSpecial | null = null;
    if (longest >= 5) creates = "star";
    else if (hasBoth) creates = "bomb";
    else if (longest === 4) creates = groupRuns[0].dir === "h" ? "row" : "col";
    return { kind: groupRuns[0].kind, cells, runs: groupRuns, creates };
  });
}

/** True when the tile at `pos` sits in a line of three or more. */
function matchesThrough(board: WordMatchBoard, pos: Pos): boolean {
  const kind = lineKind(board, pos.row, pos.col);
  if (kind === null) return false;
  const count = (dr: number, dc: number) => {
    let n = 0;
    let r = pos.row + dr;
    let c = pos.col + dc;
    while (lineKind(board, r, c) === kind) {
      n++;
      r += dr;
      c += dc;
    }
    return n;
  };
  return count(0, -1) + count(0, 1) >= 2 || count(-1, 0) + count(1, 0) >= 2;
}

function swapCells(board: WordMatchBoard, a: Pos, b: Pos): void {
  const t = board[a.row][a.col];
  board[a.row][a.col] = board[b.row][b.col];
  board[b.row][b.col] = t;
}

/** Whether swapping `a` and `b` is a legal move (without performing it). */
export function isValidSwap(board: WordMatchBoard, a: Pos, b: Pos): boolean {
  if (!inBounds(board, a) || !inBounds(board, b) || !isAdjacent(a, b)) return false;
  const ta = tileAt(board, a);
  const tb = tileAt(board, b);
  if (!ta || !tb) return false;
  if (ta.special === "star" || tb.special === "star") return true;
  if (ta.special && tb.special) return true;
  const next = cloneBoard(board);
  swapCells(next, a, b);
  return matchesThrough(next, a) || matchesThrough(next, b);
}

/** A legal move, preferring ordinary matches over firing powers; null if none. */
export function findHint(board: WordMatchBoard): [Pos, Pos] | null {
  let fallback: [Pos, Pos] | null = null;
  const size = board.length;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const a = { row, col };
        const b = { row: row + dr, col: col + dc };
        if (!isValidSwap(board, a, b)) continue;
        const next = cloneBoard(board);
        swapCells(next, a, b);
        if (matchesThrough(next, a) || matchesThrough(next, b)) return [a, b];
        fallback ??= [a, b];
      }
    }
  }
  return fallback;
}

export function hasValidMove(board: WordMatchBoard): boolean {
  return findHint(board) !== null;
}

/* ── Board creation & reshuffling ────────────────────────────────────────── */

function fillWithoutMatches(ctx: WordMatchContext, tiles?: WordMatchTile[]): WordMatchBoard {
  const { size } = ctx;
  const board: WordMatchBoard = Array.from({ length: size }, () => Array(size).fill(null));
  const pool = tiles?.slice();
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const blocked = new Set<number>();
      const left = lineKind(board, row, col - 1);
      if (left !== null && lineKind(board, row, col - 2) === left) blocked.add(left);
      const up = lineKind(board, row - 1, col);
      if (up !== null && lineKind(board, row - 2, col) === up) blocked.add(up);

      if (pool) {
        // Reshuffle: take a random remaining tile that does not complete a line.
        const options = pool
          .map((tile, i) => ({ tile, i }))
          .filter(({ tile }) => tile.kind === STAR_KIND || !blocked.has(tile.kind));
        const choice = options.length
          ? options[randomInt(ctx.rng, options.length)]
          : { tile: pool[0], i: 0 };
        pool.splice(choice.i, 1);
        board[row][col] = choice.tile;
      } else {
        const kinds = Array.from({ length: ctx.kinds }, (_, k) => k).filter((k) => !blocked.has(k));
        board[row][col] = newTile(ctx, kinds[randomInt(ctx.rng, kinds.length)]);
      }
    }
  }
  return board;
}

/** A fresh board with no line already made and at least one legal move. */
export function createBoard(ctx: WordMatchContext): WordMatchBoard {
  if (ctx.kinds < 3) throw new Error("Word Match needs at least three kinds of tile");
  for (let attempt = 0; attempt < 100; attempt++) {
    const board = fillWithoutMatches(ctx);
    if (hasValidMove(board)) return board;
  }
  // Practically unreachable with 3+ kinds on a 7×7 board; keep the last try.
  return fillWithoutMatches(ctx);
}

/** The same tiles rearranged so there is no line and at least one move. */
export function shuffleBoard(board: WordMatchBoard, ctx: WordMatchContext): WordMatchBoard {
  const tiles = board.flat().filter((t): t is WordMatchTile => t !== null);
  for (let attempt = 0; attempt < 50; attempt++) {
    const next = fillWithoutMatches(ctx, tiles);
    if (findRuns(next).length === 0 && hasValidMove(next)) return next;
  }
  return createBoard(ctx);
}

/* ── Resolving a move ────────────────────────────────────────────────────── */

/** Cells a power clears when it goes off at `pos`. */
function blastArea(board: WordMatchBoard, pos: Pos, special: WordMatchSpecial, radius = 1): Pos[] {
  const size = board.length;
  const cells: Pos[] = [];
  if (special === "row") for (let c = 0; c < size; c++) cells.push({ row: pos.row, col: c });
  else if (special === "col") for (let r = 0; r < size; r++) cells.push({ row: r, col: pos.col });
  else if (special === "bomb") {
    for (let r = pos.row - radius; r <= pos.row + radius; r++) {
      for (let c = pos.col - radius; c <= pos.col + radius; c++) {
        if (inBounds(board, { row: r, col: c })) cells.push({ row: r, col: c });
      }
    }
  }
  return cells;
}

/** Every cell holding a tile of `kind`. */
function cellsOfKind(board: WordMatchBoard, kind: number): Pos[] {
  const cells: Pos[] = [];
  board.forEach((row, r) =>
    row.forEach((tile, c) => {
      if (tile && tile.kind === kind) cells.push({ row: r, col: c });
    })
  );
  return cells;
}

/** The word kind with the most tiles on the board — what a stray star clears. */
function commonestKind(board: WordMatchBoard): number {
  const counts = new Map<number, number>();
  for (const tile of board.flat()) {
    if (tile && tile.kind !== STAR_KIND) counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
  }
  let best = 0;
  let bestCount = -1;
  for (const [kind, count] of counts) {
    if (count > bestCount || (count === bestCount && kind < best)) {
      best = kind;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Clears `initial` (plus whatever the powers caught in it set off), leaves
 * `upgrades` standing as new powers, then lets everything fall and refills
 * the gaps. Mutates `board` into the settled state and describes the wave.
 */
function runWave(
  board: WordMatchBoard,
  ctx: WordMatchContext,
  initial: Pos[],
  upgrades: { pos: Pos; special: WordMatchSpecial; kind: number }[],
  alreadyFired: Set<number> = new Set()
): WordMatchStep {
  const protectedKeys = new Set(upgrades.map((u) => posKey(u.pos)));
  const toClear = new Set<string>();
  const queue: string[] = [];
  const enqueue = (pos: Pos) => {
    const key = posKey(pos);
    if (protectedKeys.has(key) || toClear.has(key) || !tileAt(board, pos)) return;
    toClear.add(key);
    queue.push(key);
  };
  initial.forEach(enqueue);

  // Chain reaction: a power caught in the clear goes off too.
  const blasts: WordMatchStep["blasts"] = [];
  const fired = new Set(alreadyFired);
  while (queue.length) {
    const pos = fromKey(queue.shift()!);
    const tile = tileAt(board, pos);
    if (!tile?.special || fired.has(tile.id)) continue;
    fired.add(tile.id);
    blasts.push({ pos, special: tile.special });
    const area =
      tile.special === "star"
        ? cellsOfKind(board, commonestKind(board))
        : blastArea(board, pos, tile.special);
    area.forEach(enqueue);
  }

  const cleared: PlacedTile[] = [];
  for (const key of toClear) {
    const pos = fromKey(key);
    cleared.push({ tile: tileAt(board, pos)!, pos });
    board[pos.row][pos.col] = null;
  }

  const upgraded: PlacedTile[] = upgrades.map(({ pos, special, kind }) => {
    const old = tileAt(board, pos);
    const tile: WordMatchTile = {
      id: old?.id ?? ctx.nextId(),
      kind: special === "star" ? STAR_KIND : kind,
      special,
    };
    board[pos.row][pos.col] = tile;
    return { tile, pos };
  });

  const { fell, added } = settle(board, ctx);
  return { cleared, upgraded, blasts, fell, added, board: cloneBoard(board) };
}

/** Gravity and refill, in place. */
function settle(board: WordMatchBoard, ctx: WordMatchContext) {
  const size = board.length;
  const fell: WordMatchStep["fell"] = [];
  const added: WordMatchStep["added"] = [];
  for (let col = 0; col < size; col++) {
    let write = size - 1;
    for (let row = size - 1; row >= 0; row--) {
      const tile = board[row][col];
      if (!tile) continue;
      if (write !== row) {
        board[write][col] = tile;
        board[row][col] = null;
        fell.push({ id: tile.id, from: { row, col }, to: { row: write, col } });
      }
      write--;
    }
    const missing = write + 1;
    for (let row = write; row >= 0; row--) {
      const tile = newTile(ctx, randomInt(ctx.rng, ctx.kinds));
      board[row][col] = tile;
      added.push({ tile, pos: { row, col }, fromRow: row - missing });
    }
  }
  return { fell, added };
}

/**
 * Picks where a group's new power appears: the tile the player moved if it is
 * in the group, else the crossing of an L/T, else the middle of the longest
 * line. A cell already holding a power is skipped — that power goes off
 * instead. Null when every cell of the group is a power.
 */
function upgradeCell(board: WordMatchBoard, group: WordMatchGroup, preferred: Pos[]): Pos | null {
  const free = (p: Pos) => !tileAt(board, p)?.special;
  const inGroup = (p: Pos) => group.cells.some((c) => posKey(c) === posKey(p));
  const moved = preferred.find((p) => inGroup(p) && free(p));
  if (moved) return moved;
  if (group.creates === "bomb") {
    const counts = new Map<string, number>();
    group.runs.forEach((run) =>
      run.cells.forEach((c) => counts.set(posKey(c), (counts.get(posKey(c)) ?? 0) + 1))
    );
    const crossing = [...counts].find(([key, n]) => n > 1 && free(fromKey(key)));
    if (crossing) return fromKey(crossing[0]);
  }
  const longest = group.runs.reduce((x, y) => (y.cells.length > x.cells.length ? y : x));
  const middle = longest.cells[Math.floor(longest.cells.length / 2)];
  if (free(middle)) return middle;
  return group.cells.find(free) ?? null;
}

/** Resolves every line on the board, wave by wave, until it settles. */
function cascade(
  board: WordMatchBoard,
  ctx: WordMatchContext,
  preferred: Pos[],
  steps: WordMatchStep[]
): void {
  for (let guard = 0; guard < 100; guard++) {
    const groups = findGroups(board);
    if (groups.length === 0) return;
    const clear: Pos[] = [];
    const upgrades: { pos: Pos; special: WordMatchSpecial; kind: number }[] = [];
    for (const group of groups) {
      clear.push(...group.cells);
      const pos = group.creates ? upgradeCell(board, group, preferred) : null;
      if (group.creates && pos) upgrades.push({ pos, special: group.creates, kind: group.kind });
    }
    steps.push(runWave(board, ctx, clear, upgrades));
    preferred = [];
  }
}

/**
 * Plays the swap of `a` and `b`. Returns null when the move is not legal (the
 * UI then swaps the tiles back); otherwise every wave it set off.
 */
export function playMove(
  board: WordMatchBoard,
  a: Pos,
  b: Pos,
  ctx: WordMatchContext
): WordMatchMoveResult | null {
  if (!isValidSwap(board, a, b)) return null;
  const next = cloneBoard(board);
  swapCells(next, a, b);
  const swapped = cloneBoard(next);
  const steps: WordMatchStep[] = [];

  // After the swap, the tile that moved into `b` came from `a` and vice versa.
  const ta = tileAt(next, b)!;
  const tb = tileAt(next, a)!;

  if (ta.special === "star" || tb.special === "star") {
    if (ta.special === "star" && tb.special === "star") {
      // Two stars: the whole board goes.
      const all: Pos[] = [];
      for (let r = 0; r < next.length; r++)
        for (let c = 0; c < next.length; c++) all.push({ row: r, col: c });
      steps.push(runWave(next, ctx, all, [], new Set([ta.id, tb.id])));
    } else {
      const [star, starPos, other, otherPos] =
        ta.special === "star" ? [ta, b, tb, a] : [tb, a, ta, b];
      const area = [starPos, ...cellsOfKind(next, other.kind)];
      if (!area.some((p) => posKey(p) === posKey(otherPos))) area.push(otherPos);
      steps.push(runWave(next, ctx, area, [], new Set([star.id])));
    }
  } else if (ta.special && tb.special) {
    // Two powers swapped together combine into a bigger blast centred on `b`.
    const pair = [ta.special, tb.special];
    let area: Pos[];
    if (pair.includes("bomb") && pair.every((s) => s === "bomb")) {
      area = blastArea(next, b, "bomb", 2);
    } else if (pair.includes("bomb")) {
      area = [];
      for (let d = -1; d <= 1; d++) {
        area.push(...blastArea(next, { row: b.row + d, col: b.col }, "row"));
        area.push(...blastArea(next, { row: b.row, col: b.col + d }, "col"));
      }
      area = area.filter((p) => inBounds(next, p));
    } else {
      area = [...blastArea(next, b, "row"), ...blastArea(next, b, "col")];
    }
    area.push(a, b);
    steps.push(runWave(next, ctx, area, [], new Set([ta.id, tb.id])));
  }

  cascade(next, ctx, [a, b], steps);

  let shuffled: WordMatchBoard | null = null;
  let final = next;
  if (!hasValidMove(next)) {
    final = shuffleBoard(next, ctx);
    shuffled = cloneBoard(final);
  }
  return { swapped, steps, shuffled, board: final };
}

/* ── Goals ───────────────────────────────────────────────────────────────── */

/** How many tiles of each word kind a list of steps cleared. */
export function countCleared(steps: WordMatchStep[], kinds: number): number[] {
  const counts = Array(kinds).fill(0);
  for (const step of steps) {
    for (const { tile } of step.cleared) {
      if (tile.kind >= 0 && tile.kind < kinds) counts[tile.kind]++;
    }
  }
  return counts;
}

export interface WordMatchGoal {
  kind: number;
  need: number;
}

export function goalsMet(goals: WordMatchGoal[], collected: number[]): boolean {
  return goals.every((goal) => (collected[goal.kind] ?? 0) >= goal.need);
}
