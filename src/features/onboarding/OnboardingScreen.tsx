import { useQuery } from "@tanstack/react-query";

import { getAvailableLevels } from "@slay/data";

import { FullScreenLoader } from "~/components/ui";
import { AuthScreen } from "~/features/auth";
import { supabase } from "~/lib/supabase";
import { useGameMessages } from "~/lib/locale";

import { OnboardingForm } from "./OnboardingForm";

/**
 * `/onboarding`, where the route guard pins a signed-in user with no profile.
 * Loads the levels that have content (`available_knowledge_levels`), then the
 * form, in the same keyboard-aware frame as the auth screens.
 */
export function OnboardingScreen() {
  const t = useGameMessages().onboarding;
  const levels = useQuery({ queryKey: ["levels", "available"], queryFn: () => getAvailableLevels(supabase) });

  return (
    <AuthScreen>
      {levels.isPending ? (
        <FullScreenLoader label={t.loadingLevels} />
      ) : (
        <OnboardingForm levels={levels.data ?? []} />
      )}
    </AuthScreen>
  );
}
