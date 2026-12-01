import { useMutation } from "@tanstack/react-query";

import { signOut } from "@slay/data";

import { SlayButton } from "~/components/ui";
import { supabase } from "~/lib/supabase";
import { useGameMessages } from "~/lib/locale";

/** Signs out; the route guard then takes the user to login. */
export function SignOutButton() {
  const t = useGameMessages().auth;
  const submit = useMutation({ mutationFn: () => signOut(supabase) });

  return (
    <SlayButton variant="ghost" loading={submit.isPending} onPress={() => submit.mutate()}>
      {t.logOut}
    </SlayButton>
  );
}
