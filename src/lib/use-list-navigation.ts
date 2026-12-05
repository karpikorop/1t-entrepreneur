"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

/** Changes URL parameters of a list page and keeps the other parameters. */
export function useListNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  /** `null` removes a parameter. Every change except a page change goes back to the first page. */
  const setParams = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    if (!("page" in patch)) params.delete("page");

    for (const [key, value] of Object.entries(patch)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }

    const query = params.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  return { pending, setParams };
}
