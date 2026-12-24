"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { TruncatedText } from "@/components/TruncatedText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { authClient } from "@/lib/auth-client";
import type { UserRow } from "../queries";
import { SetPasswordModal } from "./SetPasswordModal";

interface UsersTableProps {
  rows: UserRow[];
  currentUserId: string;
}

const getRowId = (row: UserRow): string => row.id;

export function UsersTable({ rows, currentUserId }: UsersTableProps) {
  const t = useTranslations("admin.users");
  const ta = useTranslations("auth");
  const router = useRouter();
  const [passwordUser, setPasswordUser] = useState<UserRow | null>(null);

  const showError = () => toast.error(ta("unknownError"));

  const setActive = async (userId: string, active: boolean) => {
    const { error } = active
      ? await authClient.admin.unbanUser({ userId })
      : await authClient.admin.banUser({ userId });
    if (error) {
      showError();
    }
    router.refresh();
  };

  const impersonate = async (userId: string) => {
    const { error } = await authClient.admin.impersonateUser({ userId });
    if (error) {
      showError();
      return;
    }
    router.push("/app");
    router.refresh();
  };

  const columns: GridColumn<UserRow>[] = [
    {
      key: "name",
      title: t("name"),
      minWidth: 160,
      grow: true,
      card: "title",
      render: ({ name }) => <TruncatedText text={name} className="font-medium" />,
    },
    {
      key: "email",
      title: t("email"),
      width: 210,
      card: "subtitle",
      render: ({ email }) => <TruncatedText text={email} />,
    },
    {
      key: "role",
      title: t("role"),
      width: 140,
      card: "aside",
      render: ({ role }) => (
        <Badge variant={role === "admin" ? "violet" : "blue"}>{t(role === "admin" ? "roleAdmin" : "roleUser")}</Badge>
      ),
    },
    {
      key: "organizationName",
      title: t("organization"),
      width: 170,
      render: ({ organizationName }) => organizationName && <TruncatedText text={organizationName} />,
    },
    {
      key: "banned",
      title: t("active"),
      width: 100,
      render: ({ id, banned }) => (
        <Switch
          aria-label={t("active")}
          checked={!banned}
          disabled={id === currentUserId}
          onCheckedChange={(active) => setActive(id, active)}
        />
      ),
    },
    {
      key: "actions",
      title: t("actions"),
      width: 240,
      align: "right",
      pinned: "right",
      card: "footer",
      screenOnly: true,
      render: (row) => (
        <div className="flex flex-wrap gap-1.5 max-md:[&>button]:h-9 max-md:[&>button]:flex-1">
          <Button size="xs" variant="outline" onClick={() => setPasswordUser(row)}>
            {t("setPassword")}
          </Button>
          {row.role !== "admin" && (
            <Button size="xs" variant="secondary" onClick={() => impersonate(row.id)}>
              {t("impersonate")}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <DataGrid fill storageKey="admin-users" rows={rows} getRowId={getRowId} columns={columns} empty={t("empty")} />
      <SetPasswordModal user={passwordUser} onClose={() => setPasswordUser(null)} />
    </>
  );
}
