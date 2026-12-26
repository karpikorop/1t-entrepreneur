"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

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
    <InputGroup className={className}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(event) => type(event.currentTarget.value)}
        className="[&::-webkit-search-cancel-button]:opacity-40"
      />
    </InputGroup>
  );
}
