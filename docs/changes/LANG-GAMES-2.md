# LANG-GAMES-2: tell the student when the phone's sound is off

> Type: feature · Date: 2026-11-29

## Context

On a phone with its media volume down, speech fails without any error: the
student taps 🔊, hears nothing and can't tell why. Listen & Catch cannot be
played without sound. #66 added a hint after every tap, shown to everyone;
the product owner asked for the app to detect a muted phone instead.

## What was done

- **`modules/device-volume`**: a local Expo module, `DeviceVolume`, with one
  synchronous function, `getMediaVolume()`, which returns 0 to 1 or `null`.
  On Android it reads `STREAM_MUSIC`, the stream that speech synthesis and the
  clips play on, and a muted stream counts as 0. On iOS it reads
  `AVAudioSession.outputVolume`. It needs no permission, and autolinking picks it
  up from `./modules`.
- **`src/lib/device-volume.ts`**: an optional wrapper. Without the module (web,
  tests, builds older than this one) it returns `null`, meaning "unknown",
  instead of crashing.
- **`src/hooks/useMediaVolume.ts`**: maps the volume to off / low (under
  15%) / ok / unknown. It reads on every render (mount, foreground, a tap) and
  once a second while the sound is off or low.
- **`VolumeHint`** in Listen & Catch and the spelling bee:
  - **off**: a pink warning shown immediately, before any tap.
  - **low**: a nudge to turn the sound up.
  - **unknown**: #66's hint, shown after a tap.
  - **ok**: nothing.

## Release

This changes native code, so the fingerprint changes. Merging makes the OTA
workflow build a new Android production build and submit it to Play closed
testing (docs/RELEASES.md). Testers get it from Play, not over the air. iOS
needs a manual `eas build` + `eas submit` as usual.
