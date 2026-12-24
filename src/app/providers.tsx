"use client";

import { LucideProvider } from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { ConfirmProvider } from "@/components/ConfirmProvider";
import { TooltipProvider } from "@/components/ui/tooltip";

interface ProvidersProps {
  children: ReactNode;
}

function Notifications() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      position="top-center"
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        classNames: {
          toast:
            "gap-2.5! rounded-xl! border-border! bg-popover! font-sans! text-popover-foreground! shadow-lg! [&_[data-icon]]:text-muted-foreground",
          success: "[&_[data-icon]]:text-tone-green!",
          error: "[&_[data-icon]]:text-tone-red!",
          warning: "[&_[data-icon]]:text-tone-amber!",
        },
      }}
    />
  );
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <LucideProvider strokeWidth={1.75}>
        <TooltipProvider delayDuration={300}>
          <ConfirmProvider>{children}</ConfirmProvider>
        </TooltipProvider>
        <Notifications />
      </LucideProvider>
    </ThemeProvider>
  );
}
