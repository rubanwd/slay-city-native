import { describe, expect, it } from "vitest";

import { getMediaVolume } from "~/lib/device-volume";

import { LOW_VOLUME, volumeState } from "./useMediaVolume";

describe("volumeState", () => {
  it("reads 0 as off, under the threshold as low, and the rest as fine", () => {
    expect(volumeState(0)).toBe("off");
    expect(volumeState(LOW_VOLUME / 2)).toBe("low");
    expect(volumeState(LOW_VOLUME)).toBe("ok");
    expect(volumeState(1)).toBe("ok");
  });

  it("treats a volume it couldn't read as unknown, never as off", () => {
    expect(volumeState(null)).toBe("unknown");
  });
});

describe("getMediaVolume", () => {
  it("is unknown where the native module doesn't exist (web, older builds)", () => {
    expect(getMediaVolume()).toBeNull();
  });
});
