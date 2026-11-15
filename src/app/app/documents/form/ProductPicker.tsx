"use client";

import { Combobox, Group, Loader, Text, TextInput, useCombobox } from "@mantine/core";
import { useDebouncedCallback } from "@mantine/hooks";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { formatPrice, formatQuantity } from "@/lib/money";
import type { ProductOption } from "@/server/document-form";

const SEARCH_DELAY = 250;

interface ProductPickerProps {
  /** Name of the chosen product, or empty text. */
  productName: string;
  search: (query: string) => Promise<ProductOption[]>;
  onPick: (product: ProductOption) => void;
}

/** A text field that searches products on the server while the user types. */
export function ProductPicker({ productName, search, onPick }: ProductPickerProps) {
  const t = useTranslations("documentForm");
  const combobox = useCombobox();
  const [text, setText] = useState(productName);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  /** Only the answer to the last search is shown. */
  const lastSearch = useRef(0);

  const load = useDebouncedCallback(async (query: string) => {
    const current = ++lastSearch.current;
    const found = await search(query).catch(() => []);
    if (current !== lastSearch.current) return;

    setOptions(found);
    setLoading(false);
  }, SEARCH_DELAY);

  /** The first product is selected once the new list is on the page, so Enter picks it. */
  useEffect(() => {
    combobox.selectFirstOption();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  const onType = (value: string) => {
    setText(value);
    combobox.openDropdown();

    if (value.trim()) {
      setLoading(true);
      load(value);
    } else {
      lastSearch.current++;
      setOptions([]);
      setLoading(false);
    }
  };

  return (
    <Combobox
      store={combobox}
      withinPortal
      onOptionSubmit={(productId) => {
        const product = options.find((option) => option.id === productId);
        if (!product) return;

        onPick(product);
        setText(product.name);
        combobox.closeDropdown();
      }}
    >
      <Combobox.Target>
        <TextInput
          placeholder={t("productPlaceholder")}
          value={text}
          rightSection={loading ? <Loader size={14} /> : null}
          onChange={(event) => onType(event.currentTarget.value)}
          onBlur={() => {
            combobox.closeDropdown();
            setText(productName);
          }}
        />
      </Combobox.Target>

      <Combobox.Dropdown hidden={!text.trim()}>
        <Combobox.Options mah={320} style={{ overflowY: "auto" }}>
          {options.map((option) => (
            <Combobox.Option key={option.id} value={option.id}>
              <Group justify="space-between" wrap="nowrap" gap="md">
                <Text size="sm">{option.name}</Text>
                <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                  {option.free !== null && t("free", { quantity: formatQuantity(option.free), unit: option.unitName })}
                  {option.free !== null && option.price !== null && " · "}
                  {option.price !== null && formatPrice(option.price)}
                </Text>
              </Group>
            </Combobox.Option>
          ))}
          {options.length === 0 && <Combobox.Empty>{loading ? t("searching") : t("nothingFound")}</Combobox.Empty>}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
