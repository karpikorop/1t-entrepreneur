"use client";

import { Button, type ButtonProps } from "@mantine/core";
import Link from "next/link";
import type { ReactNode } from "react";

interface LinkButtonProps extends ButtonProps {
  href: string;
  children: ReactNode;
}

export function LinkButton({ href, children, ...buttonProps }: LinkButtonProps) {
  return (
    <Button component={Link} href={href} {...buttonProps}>
      {children}
    </Button>
  );
}
