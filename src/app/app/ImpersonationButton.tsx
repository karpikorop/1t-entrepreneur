"use client";

import { VenetianMask } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";

interface ImpersonationButtonProps {
  userName: string;
}

export function ImpersonationButton({ userName }: ImpersonationButtonProps) {
  const t = useTranslations("cabinet");
  const router = useRouter();
  const label = t("impersonating", { name: userName });

  const stop = async () => {
    await authClient.admin.stopImpersonating();
    router.push("/admin/users");
    router.refresh();
  };

  return (
    <Tooltip label={label} side="right">
      <Button variant="warning" size="icon-sm" onClick={stop} aria-label={label}>
        <VenetianMask />
      </Button>
    </Tooltip>
  );
}
