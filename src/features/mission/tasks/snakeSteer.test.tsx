import { describe, expect, it } from "vitest";

import { cellAtPoint, steerToward, swipeDirection } from "./snakeSteer";

const snake = [
  { x: 5, y: 6 },
  { x: 4, y: 6 },
  { x: 3, y: 6 },
];

describe("steerToward", () => {
  it("keeps going straight while that still closes the distance", () => {
    expect(steerToward(snake, "right", { x: 9, y: 1 })).toBe("right");
  });

  it("turns onto the longer axis when straight on no longer helps", () => {
    expect(steerToward(snake, "right", { x: 2, y: 0 })).toBe("up");
    expect(steerToward(snake, "right", { x: 5, y: 10 })).toBe("down");
  });

  it("never reverses into its own neck, turning aside instead", () => {
    const direction = steerToward(snake, "right", { x: 1, y: 6 });
    expect(["up", "down"]).toContain(direction);
  });

  it("turns aside inside the board, not through a wrapping edge", () => {
    const top = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ];
    // Heading left along the top edge, with the target just behind: up would wrap.
    expect(steerToward(top, "left", { x: 3, y: 0 })).toBe("down");
  });

  it("prefers a move that doesn't bite its own body", () => {
    // Heading up with its body curled to the left; the target is left.
    const curled = [
      { x: 5, y: 5 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
      { x: 4, y: 4 },
    ];
    expect(steerToward(curled, "up", { x: 0, y: 5 })).toBe("up");
  });
});

describe("cellAtPoint", () => {
  it("maps a touch to its cell and clamps to the board", () => {
    expect(cellAtPoint(14, 34, 20, 5)).toEqual({ x: 0, y: 1 });
    expect(cellAtPoint(-10, 999, 20, 5)).toEqual({ x: 0, y: 11 });
  });
});

describe("swipeDirection", () => {
  it("reads the dominant axis past the threshold, nothing below it", () => {
    expect(swipeDirection(5, 4, 22)).toBeNull();
    expect(swipeDirection(-40, 10, 22)).toBe("left");
    expect(swipeDirection(10, 40, 22)).toBe("down");
  });
});
