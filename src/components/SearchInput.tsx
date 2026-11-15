"use client";

import { TextInput } from "@mantine/core";
import { useDebouncedCallback } from "@mantine/hooks";
import { Search } from "lucide-react";
import { useState } from "react";

const SEARCH_DELAY = 300;

interface SearchInputProps {
  label: string;
  placeholder: string;
  /** The search text in the URL. */
  query: string | null;
  onSearch: (query: string | null) => void;
}

/** Searches after a short pause in typing. Follows the URL when it changes another way, for example with "Back". */
export function SearchInput({ label, placeholder, query, onSearch }: SearchInputProps) {
  const [text, setText] = useState(query ?? "");
  const [shownQuery, setShownQuery] = useState(query);
  const search = useDebouncedCallback((value: string) => onSearch(value.trim() || null), SEARCH_DELAY);

  /** While a search waits to run, the URL is behind the typed text, so the text is kept. */
  if (query !== shownQuery && !search.isPending()) {
    setShownQuery(query);
    if ((text.trim() || null) !== query) setText(query ?? "");
  }

  return (
    <TextInput
      label={label}
      placeholder={placeholder}
      leftSection={<Search size={16} />}
      value={text}
      onChange={(event) => {
        setText(event.currentTarget.value);
        search(event.currentTarget.value);
      }}
      miw={220}
      w={{ base: "100%", xs: "auto" }}
    />
  );
}
