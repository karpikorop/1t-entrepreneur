"use client";

import type { BaseUIEvent } from "@base-ui/react/types";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useRef, useState, useTransition } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { formatPrice, formatQuantity } from "@/lib/money";
import type { ProductOption } from "@/server/document-form";

const SEARCH_DELAY = 250;

type Product = Pick<ProductOption, "id" | "name">;

interface ProductPickerProps {
  label: string;
  /** The chosen product. */
  value: Product | null;
  search: (query: string) => Promise<ProductOption[]>;
  onPick: (product: ProductOption) => void;
}

/** A text field that searches products on the server while the user types. */
export function ProductPicker({ label, value, search, onPick }: ProductPickerProps) {
  const t = useTranslations("documentForm");
  /** What the user types. `null` shows the chosen product. */
  const [typed, setTyped] = useState<string | null>(null);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [searching, startSearch] = useTransition();
  /** Only the answer to the last search is shown. */
  const lastSearch = useRef(0);

  const load = (query: string) => {
    const current = ++lastSearch.current;
    if (!query.trim()) {
      return;
    }

    startSearch(async () => {
      await new Promise((resolve) => setTimeout(resolve, SEARCH_DELAY));
      if (current !== lastSearch.current) {
        return;
      }

      const found = await search(query).catch(() => []);
      if (current === lastSearch.current) {
        startSearch(() => setOptions(found));
      }
    });
  };

  /** During a search the list still has the old products, so Enter must not choose one of them. */
  const waitForAnswer = (event: BaseUIEvent<KeyboardEvent>) => {
    if (event.key === "Enter" && searching) {
      event.preventDefault();
      event.preventBaseUIHandler();
    }
  };

  return (
    <Combobox<Product>
      items={options}
      filter={null}
      value={value}
      itemToStringLabel={(product) => product.name}
      isItemEqualToValue={(product, chosen) => product.id === chosen.id}
      inputValue={typed ?? value?.name ?? ""}
      onInputValueChange={(text, { reason }) => {
        if (reason === "input-change") {
          setTyped(text);
          load(text);
        } else if (reason !== "input-clear" && reason !== "none") {
          setTyped(null);
        }
      }}
      onValueChange={(chosen) => {
        const product = options.find((option) => option.id === chosen?.id);
        if (product) {
          onPick(product);
        }
      }}
      openOnInputClick={false}
      autoHighlight
    >
      <ComboboxInput
        aria-label={label}
        placeholder={t("productPlaceholder")}
        showTrigger={false}
        onKeyDown={waitForAnswer}
        onBlur={() => setTyped(null)}
        className="w-full"
      >
        {searching && (
          <InputGroupAddon align="inline-end">
            <Spinner className="size-4" />
          </InputGroupAddon>
        )}
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>{t(searching ? "searching" : "nothingFound")}</ComboboxEmpty>
        <ComboboxList>
          {(option: ProductOption) => (
            <ComboboxItem key={option.id} value={option} className="items-baseline justify-between gap-4">
              <span className="min-w-0">{option.name}</span>
              <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {option.free !== null && t("free", { quantity: formatQuantity(option.free), unit: option.unitName })}
                {option.free !== null && option.price !== null && " · "}
                {option.price !== null && formatPrice(option.price)}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
