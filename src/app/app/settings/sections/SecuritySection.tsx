import { Divider, Stack } from "@mantine/core";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { DEFAULT_TIME_ZONE, formatDateTime } from "@/lib/dates";
import { deviceName } from "@/lib/device";
import { getOrganizationSettings } from "../../queries";
import type { SectionProps } from "../sections";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { SessionsList } from "./SessionsList";

export async function SecuritySection({ session }: SectionProps) {
  const [sessions, settings] = await Promise.all([
    auth.api.listSessions({ headers: await headers() }),
    getOrganizationSettings(session.organizationId),
  ]);
  const timeZone = settings?.timeZone ?? DEFAULT_TIME_ZONE;
  const rows = sessions.map(({ id, userAgent, updatedAt }) => ({
    id,
    device: deviceName(userAgent),
    lastSeen: formatDateTime(updatedAt, timeZone),
    isCurrent: id === session.session.id,
  }));

  return (
    <Stack gap="lg">
      <ChangePasswordForm />
      {rows.length > 0 && (
        <>
          <Divider />
          <SessionsList sessions={rows} />
        </>
      )}
    </Stack>
  );
}
