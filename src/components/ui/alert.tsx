import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  amber: { icon: TriangleAlert, className: "bg-tone-amber-soft text-tone-amber" },
  red: { icon: CircleAlert, className: "bg-tone-red-soft text-tone-red" },
  green: { icon: CircleCheck, className: "bg-tone-green-soft text-tone-green" },
};

interface AlertProps {
  tone: keyof typeof tones;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}

function Alert({ tone, title, children, className }: AlertProps) {
  const { icon: Icon, className: toneClass } = tones[tone];

  return (
    <div role="alert" className={cn("flex gap-3 rounded-xl px-4 py-3 text-sm", toneClass, className)}>
      <Icon className="mt-0.5 size-4.5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-foreground">{children}</div>
      </div>
    </div>
  );
}

export { Alert };
