import { cellKey, GRID, nextHead, OPPOSITE, type Cell, type Direction } from "@slay/core";

/**
 * Tap-to-steer for the Snake task: input handling, not game rules. Which
 * letters count, growth and death stay in `step` exactly as upstream has them;
 * this only picks the direction a tap asks for, the same way a D-pad press does.
 */

const ALL: Direction[] = ["up", "right", "down", "left"];

/**
 * The next direction that brings the head closer to `target`.
 *
 * - Keeps going straight while that still closes the distance, so the snake
 *   crawls an L to the tap instead of zig-zagging a staircase.
 * - Never reverses into its own neck; a target straight behind turns it aside
 *   first and brings it round on the following tick.
 * - Prefers a move that doesn't bite its own body when one exists.
 * - Steers across the board as the student sees it: never through a wrapping
 *   edge while a move inside the board will do.
 */
export function steerToward(snake: Cell[], current: Direction, target: Cell): Direction {
  const head = snake[0];
  const dx = target.x - head.x;
  const dy = target.y - head.y;
  const horizontal: Direction | null = dx > 0 ? "right" : dx < 0 ? "left" : null;
  const vertical: Direction | null = dy > 0 ? "down" : dy < 0 ? "up" : null;
  const useful = Math.abs(dx) >= Math.abs(dy) ? [horizontal, vertical] : [vertical, horizontal];

  const legal = (direction: Direction | null): direction is Direction =>
    direction !== null && direction !== OPPOSITE[current];
  const helpful = useful.filter(legal);
  // With a way forward, a blocked one is better dodged by going straight; with
  // none (the target is straight behind), the only way round is to turn aside.
  const order = helpful.length
    ? [...(helpful.includes(current) ? [current] : []), ...helpful, current, ...ALL]
    : [...ALL.filter((direction) => direction !== current), current];
  const candidates = [...new Set(order)].filter(legal);

  // The tail cell frees up as the snake moves, as in `step`.
  const body = new Set(snake.slice(0, -1).map(cellKey));
  const safe = (direction: Direction) => !body.has(cellKey(nextHead(head, direction)));
  const inside = (direction: Direction) => {
    const next = nextHead(head, direction);
    return Math.abs(next.x - head.x) + Math.abs(next.y - head.y) === 1;
  };
  return (
    candidates.find((direction) => safe(direction) && inside(direction)) ??
    candidates.find(safe) ??
    candidates[0]
  );
}

/** The board cell under a touch, from its offset inside the board's border box. */
export function cellAtPoint(x: number, y: number, pitch: number, inset: number): Cell {
  const clamp = (n: number) => Math.min(GRID - 1, Math.max(0, Math.floor(n)));
  return { x: clamp((x - inset) / pitch), y: clamp((y - inset) / pitch) };
}

/** A drag long enough to read as a swipe, and which way it went. */
export function swipeDirection(dx: number, dy: number, threshold: number): Direction | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
