import { useState } from "react";

import { getMediaVolume } from "~/lib/device-volume";

import { useAppActive, useAppStateAwareInterval } from "./useAppStateAwareInterval";

/** Below this a spoken word is hard to hear on a phone speaker. */
export const LOW_VOLUME = 0.15;

export type VolumeState = "off" | "low" | "ok" | "unknown";

export function volumeState(volume: number | null): VolumeState {
  if (volume === null) return "unknown";
  if (volume <= 0) return "off";
  return volume < LOW_VOLUME ? "low" : "ok";
}

/**
 * Whether the phone's sound is up, for a task that has to be heard. The
 * volume is a cheap synchronous read, so it is taken on every render: when
 * the task mounts, when the app comes back to the foreground, when the
 * student taps a speaker (the tap re-renders the caller) — and once a second
 * while the sound is off or low, so a warning goes away as soon as they turn
 * it up.
 */
export function useMediaVolume(): VolumeState {
  const [, setTick] = useState(0);
  useAppActive();
  const state = volumeState(getMediaVolume());
  useAppStateAwareInterval(() => setTick((t) => t + 1), state === "off" || state === "low" ? 1000 : null);
  return state;
}
