import { useCallback } from "react";

import { useSpeaker } from "./useSpeaker";

/**
 * Says one word aloud — the authored clip when there is one, otherwise the
 * device's speech synthesis, as upstream's `SpellingBeeTask` falls back to
 * `speechSynthesis`. A thin wrapper over {@link useSpeaker}, which owns the
 * clip, the fallback and the app-lifecycle rules.
 */
export function useSpokenWord(word: string, audioUrl: string | null): () => void {
  const say = useSpeaker();
  return useCallback(() => say(word, { audioUrl }), [say, word, audioUrl]);
}
