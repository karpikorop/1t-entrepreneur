"use client";

import { createContext, type ReactNode, useContext, useSyncExternalStore } from "react";

const TimeZoneContext = createContext<string | null>(null);

/** `timeZone` is `null` until the organization is set up. */
export function TimeZoneProvider({ timeZone, children }: { timeZone: string | null; children: ReactNode }) {
  return <TimeZoneContext value={timeZone}>{children}</TimeZoneContext>;
}

/** The organization's time zone, for dates shown in the browser. */
export function useTimeZone(): string {
  const timeZone = useContext(TimeZoneContext);
  if (!timeZone) {
    throw new Error("useTimeZone() needs a TimeZoneProvider with the organization's time zone");
  }
  return timeZone;
}

const subscribe = () => () => {};

/** The viewer's own time zone, for pages outside an organization. `null` on the server, so nothing is guessed. */
export function useBrowserTimeZone(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
}
