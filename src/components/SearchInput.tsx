"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const SEARCH_DELAY = 300;

interface SearchInputProps {
  label: string;
  placeholder: string;
  /** The search text in the URL. */
  query: string | null;
  onSearch: (query: string | null) => void;
  className?: string;
}

/** Searches after a short pause in typing. Follows the URL when it changes another way, for example with "Back". */
export function SearchInput({ label, placeholder, query, onSearch, className }: SearchInputProps) {
  const [text, setText] = useState(query ?? "");
  const [shownQuery, setShownQuery] = useState(query);
  /** `true` from a key press until the search runs. */
  const [waiting, setWaiting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const latestOnSearch = useRef(onSearch);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    latestOnSearch.current = onSearch;
  });

  /** While a search waits to run, the URL is behind the typed text, so the text is kept. */
  if (query !== shownQuery) {
    setShownQuery(query);
    if (!waiting && (text.trim() || null) !== query) {
      setText(query ?? "");
    }
  }

  const type = (value: string) => {
    setText(value);
    setWaiting(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setWaiting(false);
      latestOnSearch.current(value.trim() || null);
    }, SEARCH_DELAY);
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(event) => type(event.currentTarget.value)}
        className="pl-9 [&::-webkit-search-cancel-button]:opacity-40"
      />
    </div>
  );
}
