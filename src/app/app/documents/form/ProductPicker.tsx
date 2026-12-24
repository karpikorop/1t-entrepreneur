"use client";

import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { formatPrice, formatQuantity } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductOption } from "@/server/document-form";

const SEARCH_DELAY = 250;

interface ProductPickerProps {
  label: string;
  /** Name of the chosen product, or empty text. */
  productName: string;
  search: (query: string) => Promise<ProductOption[]>;
  onPick: (product: ProductOption) => void;
}

/** A text field that searches products on the server while the user types. */
export function ProductPicker({ label, productName, search, onPick }: ProductPickerProps) {
  const t = useTranslations("documentForm");
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(productName);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const listRef = useRef<HTMLDivElement>(null);
  /** Only the answer to the last search is shown. */
  const lastSearch = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const load = async (query: string) => {
    const current = ++lastSearch.current;
    const found = await search(query).catch(() => []);
    if (current !== lastSearch.current) {
      return;
    }

    /** The first product is active, so Enter picks it. */
    setOptions(found);
    setActiveIndex(0);
    setLoading(false);
  };

  const type = (value: string) => {
    setText(value);
    clearTimeout(timer.current);

    const hasQuery = value.trim() !== "";
    setOpen(hasQuery);
    setLoading(hasQuery);
    if (hasQuery) {
      timer.current = setTimeout(() => void load(value), SEARCH_DELAY);
    } else {
      lastSearch.current++;
      setOptions([]);
    }
  };

  const pick = (product: ProductOption) => {
    onPick(product);
    setText(product.name);
    setOpen(false);
  };

  const moveTo = (index: number) => {
    setActiveIndex(index);
    listRef.current?.children[index]?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open || options.length === 0) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : options.length - 1;
      moveTo((activeIndex + step) % options.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      pick(options[activeIndex]);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className="relative">
          <Input
            role="combobox"
            aria-label={label}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && options.length > 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            placeholder={t("productPlaceholder")}
            value={text}
            onChange={(event) => type(event.currentTarget.value)}
            onKeyDown={onKeyDown}
            onBlur={() => {
              setOpen(false);
              setText(productName);
            }}
          />
          {loading && <Spinner className="absolute top-1/2 right-3 size-4 -translate-y-1/2" />}
        </div>
      </PopoverAnchor>

      <PopoverContent
        className="max-h-80 w-(--radix-popover-trigger-width) min-w-72 overflow-y-auto p-1.5"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        /* A press on the list must not take the focus from the text field, because the field closes the list then. */
        onMouseDown={(event) => event.preventDefault()}
      >
        <div ref={listRef} id={listId} role="listbox" aria-label={label}>
          {options.map((option, index) => (
            <div
              key={option.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onClick={() => pick(option)}
              onMouseMove={() => setActiveIndex(index)}
              className={cn(
                "flex cursor-pointer items-baseline justify-between gap-4 rounded-md px-2.5 py-2 text-sm md:py-1.5",
                index === activeIndex && "bg-accent",
              )}
            >
              <span className="min-w-0">{option.name}</span>
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {option.free !== null && t("free", { quantity: formatQuantity(option.free), unit: option.unitName })}
                {option.free !== null && option.price !== null && " · "}
                {option.price !== null && formatPrice(option.price)}
              </span>
            </div>
          ))}
        </div>
        {options.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">{t(loading ? "searching" : "nothingFound")}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
