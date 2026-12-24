"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { use } from "react";
import { StackedFiltersContext } from "@/components/FilterBar";
import { Field } from "@/components/form/Field";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/ui/checkbox";
import { controlClass } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DocumentType } from "@/db/schema";
import { typeGroup, typeGroups } from "@/lib/document-sections";
import { cn } from "@/lib/utils";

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
  const stacked = use(StackedFiltersContext);

  const toggle = (type: DocumentType, checked: boolean) =>
    onChange(checked ? [...value, type] : value.filter((item) => item !== type));

  const picker = (id?: string) => (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          className={cn(
            controlClass,
            "flex h-10 items-center gap-1.5 pr-2.5 pl-3 text-left md:h-9",
            !stacked && "w-auto max-w-72",
          )}
        >
          {!stacked && <span className="text-muted-foreground">{t("types")}</span>}
          <span className="min-w-0 flex-1 truncate">
            {value.length === 0
              ? t("allTypes")
              : value.length === 1
                ? tt(`types.${value[0]}`)
                : tf("chosen", { count: value.length })}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground/70" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="flex max-h-(--radix-popover-content-available-height) w-80 flex-col p-0">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
          {typeGroups.map((group) => {
            const ofGroup = types.filter((type) => typeGroup[type] === group);

            return (
              ofGroup.length > 0 && (
                <fieldset key={group}>
                  <legend className="pb-0.5 text-xs font-medium text-muted-foreground">{tt(`groups.${group}`)}</legend>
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
  );

  return stacked ? <Field label={t("types")}>{({ id }) => picker(id)}</Field> : picker();
}
