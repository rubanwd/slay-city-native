import type { AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";

import { useAppActive } from "~/hooks/useAppStateAwareInterval";
import { audioAdapter } from "~/lib/audio-adapter";

/** Speech-synthesis rate for normal playback — upstream's `NORMAL_SPEECH_RATE`. */
export const NORMAL_SPEECH_RATE = 0.9;
/** Rate for the "slowly" button — upstream's `SLOW_SPEECH_RATE`. */
export const SLOW_SPEECH_RATE = 0.55;
/** How much a slow request slows an authored clip, as upstream's `playOrSpeak` does. */
const SLOW_CLIP_RATE = 0.7;

/**
 * The language to ask the speech engine for. iOS takes a BCP 47 tag, but
 * expo-speech on Android builds `new Locale(language)` from the string as a
 * bare language code: "en-US" becomes the invalid language "en-us", Android
 * reports it unsupported, and expo-speech falls back to the phone's own
 * language — on a Ukrainian phone that reads English with a Ukrainian voice,
 * or says nothing at all when the engine has no Ukrainian voice. "en" is a
 * valid language code every engine has.
 */
export function speechLanguage(os: typeof Platform.OS = Platform.OS): string {
  return os === "android" ? "en" : "en-US";
}

export interface SpeakOptions {
  /** An authored clip of `text`. Played instead of speech synthesis when it loads. */
  audioUrl?: string | null;
  slow?: boolean;
  /** Called when the line could not be spoken (no speech engine, no voice), so the task can show it instead. */
  onError?: () => void;
}

/**
 * Says any line aloud — the authored clip when there is one, otherwise the
 * device's speech synthesis, as upstream's `speech.ts` does in the browser. If
 * a clip's player can't be created, speech takes over, so a speaker button is
 * never silent. Each new line cuts off the last one.
 *
 * Sound stops when the app leaves the foreground and when the task unmounts
 * (AGENTS.md "Timers and app lifecycle"). It plays even with the silent switch
 * on — the student asked to hear it (`AudioKind` "speech").
 */
export function useSpeaker(): (text: string, options?: SpeakOptions) => void {
  const player = useRef<{ url: string; player: AudioPlayer } | null>(null);
  const disposed = useRef(false);
  const active = useAppActive();

  useEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      player.current?.player.remove();
      player.current = null;
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (active) return;
    player.current?.player.pause();
    Speech.stop();
  }, [active]);

  return useCallback((text: string, { audioUrl = null, slow = false, onError }: SpeakOptions = {}) => {
    const speak = () => {
      Speech.stop();
      player.current?.player.pause();
      // Speech synthesis shares the app's audio session: put it in speech mode
      // first, so the line is heard on silent too (WP-6.2).
      void audioAdapter.ensureAudioMode("speech").then(() => {
        if (!disposed.current) {
          Speech.speak(text, {
            language: speechLanguage(),
            rate: slow ? SLOW_SPEECH_RATE : NORMAL_SPEECH_RATE,
            onError: () => {
              if (!disposed.current) onError?.();
            },
          });
        }
      });
    };

    if (!audioUrl) {
      speak();
      return;
    }
    void (async () => {
      try {
        Speech.stop();
        if (player.current?.url !== audioUrl) {
          player.current?.player.remove();
          player.current = null;
          const created = await audioAdapter.createSoundPlayer({ uri: audioUrl }, "speech");
          // The task closed while the clip was loading.
          if (disposed.current) {
            created.remove();
            return;
          }
          player.current = { url: audioUrl, player: created };
        }
        const clip = player.current.player;
        await audioAdapter.ensureAudioMode("speech");
        clip.setPlaybackRate?.(slow ? SLOW_CLIP_RATE : 1);
        await clip.seekTo(0);
        clip.play();
      } catch {
        speak();
      }
    })();
  }, []);
}
