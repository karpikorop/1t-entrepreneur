"use client";

import { Command as CommandPrimitive } from "cmdk";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { formatPrice, formatQuantity } from "@/lib/money";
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
  /** What the user types. `null` shows the chosen product. */
  const [typed, setTyped] = useState<string | null>(null);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Only the answer to the last search is shown. */
  const lastSearch = useRef(0);

  const open = Boolean(typed?.trim());

  useEffect(() => () => clearTimeout(timer.current), []);

  const load = async (text: string, current: number) => {
    const found = await search(text).catch(() => []);
    if (current === lastSearch.current) {
      setOptions(found);
      setActiveId(found[0]?.id ?? "");
      setLoading(false);
    }
  };

  const type = (text: string) => {
    setTyped(text);
    clearTimeout(timer.current);

    const current = ++lastSearch.current;
    if (text.trim()) {
      setLoading(true);
      timer.current = setTimeout(() => void load(text, current), SEARCH_DELAY);
    } else {
      setOptions([]);
    }
  };

  const close = () => setTyped(null);

  /** Home and End move the cursor in the text, not the choice in the list. */
  const keepTextKeys = (event: KeyboardEvent) => {
    if (event.key === "Home" || event.key === "End") {
      event.stopPropagation();
    }
  };

  return (
    <Command
      label={label}
      shouldFilter={false}
      vimBindings={false}
      loop
      value={activeId}
      onValueChange={setActiveId}
      className="overflow-visible bg-transparent"
    >
      <Popover open={open} onOpenChange={(next) => !next && close()}>
        <PopoverAnchor asChild>
          <div className="relative">
            <CommandPrimitive.Input asChild value={typed ?? productName} onValueChange={type}>
              <Input
                aria-expanded={open}
                placeholder={t("productPlaceholder")}
                onKeyDown={keepTextKeys}
                onBlur={close}
              />
            </CommandPrimitive.Input>
            {open && loading && <Spinner className="absolute top-1/2 right-3 size-4 -translate-y-1/2" />}
          </div>
        </PopoverAnchor>

        <PopoverContent
          className="w-(--radix-popover-trigger-width) min-w-72 p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          /* A press on the list must not take the focus from the text field, because the field closes the list then. */
          onMouseDown={(event) => event.preventDefault()}
        >
          <CommandList>
            {options.map((option) => (
              <CommandItem
                key={option.id}
                value={option.id}
                onSelect={() => {
                  onPick(option);
                  close();
                }}
                className="items-baseline justify-between gap-4"
              >
                <span className="min-w-0">{option.name}</span>
                <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {option.free !== null && t("free", { quantity: formatQuantity(option.free), unit: option.unitName })}
                  {option.free !== null && option.price !== null && " · "}
                  {option.price !== null && formatPrice(option.price)}
                </span>
              </CommandItem>
            ))}
            {options.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">
                {t(loading ? "searching" : "nothingFound")}
              </p>
            )}
          </CommandList>
        </PopoverContent>
      </Popover>
    </Command>
  );
}
