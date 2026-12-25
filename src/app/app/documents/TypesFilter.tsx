"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { FilterField } from "@/components/FilterBar";
import { InputButton } from "@/components/form/InputButton";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DocumentType } from "@/db/schema";
import { typeGroup, typeGroups } from "@/lib/document-sections";

interface TypesFilterProps {
  types: readonly DocumentType[];
  /** The chosen types. An empty list means all types. */
  value: DocumentType[];
  onChange: (types: DocumentType[]) => void;
}

/** Several document types at once, under the names of their groups. */
export function TypesFilter({ types, value, onChange }: TypesFilterProps) {
  const t = useTranslations("documentList");
  const tt = useTranslations("documents");
  const tf = useTranslations("frame");

  const toggle = (type: DocumentType, checked: boolean) =>
    onChange(checked ? [...value, type] : value.filter((item) => item !== type));

  const getText = () => {
    if (value.length > 1) {
      return tf("chosen", { count: value.length });
    }
    return value.length === 1 ? tt(`types.${value[0]}`) : t("allTypes");
  };

  return (
    <FilterField label={t("types")}>
      {(control) => (
        <Popover>
          <PopoverTrigger asChild>
            <InputButton
              {...control}
              text={getText()}
              after={<ChevronDown className="size-4 shrink-0 text-muted-foreground/70" />}
              className="pr-2.5"
            />
          </PopoverTrigger>
          <PopoverContent className="flex max-h-(--radix-popover-content-available-height) w-80 flex-col p-0">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
              {typeGroups.map((group) => {
                const ofGroup = types.filter((type) => typeGroup[type] === group);

                return (
                  ofGroup.length > 0 && (
                    <fieldset key={group}>
                      <legend className="pb-0.5 text-xs font-medium text-muted-foreground">
                        {tt(`groups.${group}`)}
                      </legend>
                      {ofGroup.map((type) => (
                        <LabeledCheckbox
                          key={type}
                          label={tt(`types.${type}`)}
                          checked={value.includes(type)}
                          onChange={(checked) => toggle(type, checked)}
                        />
                      ))}
                    </fieldset>
                  )
                );
              })}
            </div>
            {value.length > 0 && (
              <div className="border-t p-2">
                <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
                  {tf("clear")}
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      )}
    </FilterField>
  );
}
