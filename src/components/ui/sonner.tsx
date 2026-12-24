"use client"

import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const t = useTranslations("frame")
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group print:hidden"
      containerAriaLabel={t("notifications")}
      position="top-center"
      toastOptions={{
        closeButtonAriaLabel: t("close"),
        classNames: {
          toast:
            "gap-2.5! rounded-xl! border-border! bg-popover! font-sans! text-popover-foreground! shadow-lg! [&_[data-icon]]:text-muted-foreground",
          success: "[&_[data-icon]]:text-tone-green!",
          error: "[&_[data-icon]]:text-tone-red!",
          warning: "[&_[data-icon]]:text-tone-amber!",
        },
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
