"use client";

import { Badge, Button, Group, Switch } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DataTable } from "@/components/DataTable";
import { authClient } from "@/lib/auth-client";
import type { UserRow } from "../queries";
import { SetPasswordModal } from "./SetPasswordModal";

interface UsersTableProps {
  rows: UserRow[];
  currentUserId: string;
}

export function UsersTable({ rows, currentUserId }: UsersTableProps) {
  const t = useTranslations("admin.users");
  const ta = useTranslations("auth");
  const router = useRouter();
  const [passwordUser, setPasswordUser] = useState<UserRow | null>(null);

  const showError = () => notifications.show({ color: "red", message: ta("unknownError") });

  const setActive = async (userId: string, active: boolean) => {
    const { error } = active
      ? await authClient.admin.unbanUser({ userId })
      : await authClient.admin.banUser({ userId });
    if (error) showError();
    router.refresh();
  };

  const impersonate = async (userId: string) => {
    const { error } = await authClient.admin.impersonateUser({ userId });
    if (error) return showError();
    router.push("/app");
    router.refresh();
  };

  return (
    <>
      <DataTable
        storeColumnsKey="admin-users"
        minHeight={rows.length ? undefined : 160}
        noRecordsText={t("empty")}
        records={rows}
        columns={[
          { accessor: "name", title: t("name") },
          { accessor: "email", title: t("email") },
          {
            accessor: "role",
            title: t("role"),
            render: ({ role }) =>
              role === "admin" ? <Badge color="grape">{t("roleAdmin")}</Badge> : <Badge>{t("roleUser")}</Badge>,
          },
          { accessor: "organizationName", title: t("organization") },
          {
            accessor: "banned",
            title: t("active"),
            render: ({ id, banned }) => (
              <Switch
                checked={!banned}
                disabled={id === currentUserId}
                onChange={(event) => setActive(id, event.currentTarget.checked)}
              />
            ),
          },
          {
            accessor: "actions",
            title: t("actions"),
            textAlign: "right",
            render: (row) => (
              <Group gap="xs" justify="flex-end" wrap="nowrap">
                <Button size="compact-xs" variant="default" onClick={() => setPasswordUser(row)}>
                  {t("setPassword")}
                </Button>
                {row.role !== "admin" && (
                  <Button size="compact-xs" variant="light" onClick={() => impersonate(row.id)}>
                    {t("impersonate")}
                  </Button>
                )}
              </Group>
            ),
          },
        ]}
      />
      <SetPasswordModal user={passwordUser} onClose={() => setPasswordUser(null)} />
    </>
  );
}
