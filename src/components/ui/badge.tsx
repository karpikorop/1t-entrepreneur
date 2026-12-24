import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        blue: "bg-tone-blue-soft text-tone-blue",
        green: "bg-tone-green-soft text-tone-green",
        amber: "bg-tone-amber-soft text-tone-amber",
        red: "bg-tone-red-soft text-tone-red",
        violet: "bg-tone-violet-soft text-tone-violet",
        gray: "bg-tone-gray-soft text-tone-gray",
      },
    },
    defaultVariants: { tone: "gray" },
  },
);

type Tone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

interface BadgeProps extends ComponentProps<"span"> {
  tone?: Tone;
  /** Shows a dot in the color of the text before the label. */
  dot?: boolean;
}

function Badge({ className, tone, dot = false, children, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export { Badge, type Tone };
