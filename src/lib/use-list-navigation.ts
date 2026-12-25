"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

/**
 * The state of a list that lives in the URL. `chosen` is the last choice of the user, also while the server
 * still reads the page for it, so the next change adds to that choice and does not lose it.
 */
export function useListNavigation<State extends object>(state: State, buildHref: (state: State) => string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [chosen, setChosen] = useOptimistic(state);

  const change = (patch: Partial<State>) =>
    startTransition(() => {
      const next = { ...chosen, ...patch };
      setChosen(next);
      router.push(buildHref(next), { scroll: false });
    });

  return { chosen, pending, change };
}
