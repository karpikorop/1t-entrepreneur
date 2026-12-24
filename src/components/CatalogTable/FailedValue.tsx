import { Hint } from "@/components/Hint";

/** The text that the user typed in a cell and that is not saved, with the reason. */
export function FailedValue({ text, error }: { text: string; error: string }) {
  return (
    <Hint label={error}>
      <span className="flex h-7 min-w-10 max-w-full items-center rounded-sm bg-tone-red-soft px-1.5 text-tone-red ring-1 ring-destructive/50">
        <span className="truncate">{text}</span>
        <span className="sr-only">{error}</span>
      </span>
    </Hint>
  );
}
