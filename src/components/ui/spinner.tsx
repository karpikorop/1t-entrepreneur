import { cn } from "cn"
import { Loader2Icon } from "lucide-react"
import { useTranslations } from "next-intl"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const t = useTranslations("frame")

  return (
    <Loader2Icon
      role="status"
      aria-label={t("loading")}
      className={cn("size-5 animate-spin text-muted-foreground", className)}
      {...props}
    />
  )
}

export { Spinner }
