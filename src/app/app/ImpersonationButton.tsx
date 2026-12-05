"use client";

import { ActionIcon, Tooltip } from "@mantine/core";
import { VenetianMask } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
    <Tooltip label={label} multiline maw={260}>
      <ActionIcon variant="light" color="yellow" size="md" onClick={stop} aria-label={label}>
        <VenetianMask />
      </ActionIcon>
    </Tooltip>
  );
}
