import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const icons = { amber: TriangleAlert, red: CircleAlert, green: CircleCheck };

interface NoticeProps {
  tone: keyof typeof icons;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A colored message with the icon of its tone. */
export function Notice({ tone, title, children, className }: NoticeProps) {
  const Icon = icons[tone];

  return (
    <Alert variant={tone} className={className}>
      <Icon />
      {title && <AlertTitle>{title}</AlertTitle>}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
