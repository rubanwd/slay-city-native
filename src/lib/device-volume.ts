import { requireOptionalNativeModule } from "expo-modules-core";

/**
 * The local `DeviceVolume` native module (`modules/device-volume`). Optional:
 * the web build, the tests and any native build older than the module have no
 * such module, and every caller then gets `null` — "unknown" — instead of a
 * crash.
 */
const native = requireOptionalNativeModule<{ getMediaVolume(): number | null }>("DeviceVolume");

/** The phone's media volume from 0 (off or muted) to 1, or `null` when it can't be read. */
export function getMediaVolume(): number | null {
  try {
    const volume = native?.getMediaVolume();
    return typeof volume === "number" && Number.isFinite(volume) ? volume : null;
  } catch {
    return null;
  }
}
