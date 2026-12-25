import { Check } from "lucide-react";
import { CommandItem } from "@/components/ui/command";
import type { Option } from "@/lib/options";

interface OptionItemsProps {
  options: Option[];
  /** The chosen option has a check mark. */
  value: string | null | undefined;
  onPick: (value: string) => void;
}

export function OptionItems({ options, value, onPick }: OptionItemsProps) {
  return options.map((option) => (
    <CommandItem key={option.value} value={option.value} onSelect={() => onPick(option.value)}>
      <span className="min-w-0 flex-1">{option.label}</span>
      {option.value === value && <Check className="size-4 shrink-0 text-brand" />}
    </CommandItem>
  ));
}
