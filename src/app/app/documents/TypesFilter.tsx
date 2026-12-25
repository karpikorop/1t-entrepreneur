"use client";

import { useTranslations } from "next-intl";
import { FilterField } from "@/components/FilterBar";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DocumentType } from "@/db/schema";
import { typeGroup, typeGroups } from "@/lib/document-sections";

interface TypesFilterProps {
  types: readonly DocumentType[];
  /** The chosen types. An empty list means all types. */
  value: DocumentType[];
  onChange: (types: DocumentType[]) => void;
}

/** `null` is the choice "all types". */
type Choice = DocumentType | null;

/** Several document types at once, under the names of their groups. */
export function TypesFilter({ types, value, onChange }: TypesFilterProps) {
  const t = useTranslations("documentList");
  const tt = useTranslations("documents");
  const tf = useTranslations("frame");

  const change = (choices: Choice[]) =>
    onChange(choices.at(-1) === null ? [] : choices.filter((choice) => choice !== null));

  const getText = () => {
    if (value.length > 1) {
      return tf("chosen", { count: value.length });
    }
    return value.length === 1 ? tt(`types.${value[0]}`) : t("allTypes");
  };

  return (
    <FilterField label={t("types")}>
      {({ before, ...control }) => (
        <Select<Choice, true> multiple value={value.length > 0 ? value : [null]} onValueChange={change}>
          <SelectTrigger {...control}>
            {before}
            <SelectValue>{getText()}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={null}>{t("allTypes")}</SelectItem>
            {typeGroups.map((group) => {
              const ofGroup = types.filter((type) => typeGroup[type] === group);

              return (
                ofGroup.length > 0 && (
                  <SelectGroup key={group}>
                    <SelectLabel>{tt(`groups.${group}`)}</SelectLabel>
                    {ofGroup.map((type) => (
                      <SelectItem key={type} value={type}>
                        {tt(`types.${type}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )
              );
            })}
          </SelectContent>
        </Select>
      )}
    </FilterField>
  );
}
