"use client";

import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export interface SessionRow {
  id: string;
  device: string | null;
  lastSeen: string;
  isCurrent: boolean;
}

export function SessionsList({ sessions }: { sessions: SessionRow[] }) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const signOutOthers = async () => {
    setLoading(true);
    const { error } = await authClient.revokeOtherSessions();
    setLoading(false);
    if (error) {
      notifications.show({ color: "red", message: ta("unknownError") });
      return;
    }
    notifications.show({ color: "green", message: t("sessions.signedOut") });
    router.refresh();
  };

  return (
    <Stack>
      <Title order={4}>{t("sessions.title")}</Title>
      <Paper>
        {sessions.map(({ id, device, lastSeen, isCurrent }) => (
          <Group key={id} justify="space-between" px="md" py="sm">
            <Text size="sm">{device ?? t("sessions.unknownDevice")}</Text>
            {isCurrent ? (
              <Text size="sm" c="green" fw={500}>
                {t("sessions.current")}
              </Text>
            ) : (
              <Text size="sm" c="dimmed">
                {lastSeen}
              </Text>
            )}
          </Group>
        ))}
      </Paper>
      {sessions.length > 1 && (
        <Group>
          <Button variant="default" onClick={signOutOthers} loading={loading}>
            {t("sessions.signOutOthers")}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
