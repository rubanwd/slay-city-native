import { describe, expect, it } from "vitest";

import appConfig from "../../app.json";

/**
 * `app.json` is native configuration: nothing imports it, no screen renders it,
 * and tsc has nothing to check it against — so a value deleted here is only
 * noticed by a user, several hours of EAS queue later. These are the settings
 * whose loss has a shape we have already seen.
 */
describe("app.json updates config", () => {
  const updates: { url?: string; fallbackToCacheTimeout?: number; checkAutomatically?: string } =
    appConfig.expo.updates;

  it("points at an update server at all", () => {
    expect(updates.url).toMatch(/^https:\/\/u\.expo\.dev\//);
  });

  /*
   * Without this, expo-updates launches whatever bundle the app already holds
   * and fetches the new one for the *next* launch. A first install holds only
   * the bundle baked into the store build, so it runs code as old as that
   * build — on 2026-12-01 a tester installed the app and saw two-day-old
   * screens that no relaunch appeared to fix. See docs/RELEASES.md.
   */
  it("waits for a fresh update before falling back to the stored one", () => {
    expect(updates.fallbackToCacheTimeout).toBeGreaterThan(0);
  });

  /*
   * The wait happens before JavaScript starts, so what is holding the screen is
   * the static native splash, not the animated loader in boot.tsx. Long enough
   * to fetch an update on wifi, short enough that a child does not read it as a
   * hang — expo itself only caps the field at 300000.
   */
  it("keeps that wait within what a child will sit through", () => {
    expect(updates.fallbackToCacheTimeout).toBeLessThanOrEqual(10_000);
  });

  /*
   * The default is ON_LOAD, which is what makes the timeout above mean
   * anything. NEVER or ON_ERROR_RECOVERY would silently turn OTA delivery off.
   */
  it("leaves the launch check on", () => {
    expect(updates.checkAutomatically ?? "ON_LOAD").toBe("ON_LOAD");
  });
});
