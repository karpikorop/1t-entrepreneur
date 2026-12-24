import Link from "next/link";
import type { ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

interface LinkButtonProps extends Pick<ButtonProps, "variant" | "size" | "className" | "aria-label"> {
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
