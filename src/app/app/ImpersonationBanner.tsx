"use client";

import { Alert, Button, Group, Text } from "@mantine/core";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";

interface ImpersonationBannerProps {
  userName: string;
}

export function ImpersonationBanner({ userName }: ImpersonationBannerProps) {
  const t = useTranslations("cabinet");
  const router = useRouter();

  const stop = async () => {
    await authClient.admin.stopImpersonating();
    router.push("/admin/users");
    router.refresh();
  };

  return (
    <Alert color="yellow" mb="md">
      <Group justify="space-between">
        <Text size="sm">{t("impersonating", { name: userName })}</Text>
        <Button size="compact-sm" variant="white" color="yellow" onClick={stop}>
          {t("stopImpersonating")}
        </Button>
      </Group>
    </Alert>
  );
}
