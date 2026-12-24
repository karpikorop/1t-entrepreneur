import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface LinkButtonProps extends Pick<ComponentProps<typeof Button>, "variant" | "size" | "className" | "aria-label"> {
  href: string;
  children: ReactNode;
}

export function LinkButton({ href, children, ...buttonProps }: LinkButtonProps) {
  return (
    <Button asChild {...buttonProps}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}
