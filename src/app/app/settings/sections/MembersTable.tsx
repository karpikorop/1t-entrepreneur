"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MemberRow } from "@/server/members";
import { removeMemberAction } from "../actions";
import { useSettingsAction } from "../useSettingsAction";
import { AddMemberModal } from "./AddMemberModal";
import { MemberPasswordModal } from "./MemberPasswordModal";

export function MembersTable({ members }: { members: MemberRow[] }) {
  const t = useTranslations("cabinet.settings");
  const run = useSettingsAction();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [passwordFor, setPasswordFor] = useState<MemberRow | null>(null);

  const confirmRemove = (member: MemberRow) =>
    confirm({
      title: t("users.removeTitle", { name: member.name }),
      text: t("users.removeText"),
      confirmLabel: t("users.remove"),
      cancelLabel: t("cancel"),
      destructive: true,
      onConfirm: () => void run(() => removeMemberAction(member.userId), t("users.removed")),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-md text-sm text-pretty text-muted-foreground">{t("users.hint")}</p>
        <Button onClick={() => setAdding(true)} className="max-sm:w-full">
          <UserPlus />
          {t("users.add")}
        </Button>
      </div>

      <ul className="divide-y rounded-xl border">
        {members.map((member) => (
          <li key={member.userId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">
                <span className="truncate">{member.name}</span>
                <Badge variant={member.isOwner ? "blue" : "gray"}>
                  {t(member.isOwner ? "roles.owner" : "roles.user")}
                </Badge>
              </p>
              <p className="truncate text-[0.8125rem] text-muted-foreground">{member.email}</p>
            </div>
            {!member.isOwner && (
              <div className="flex gap-1 max-sm:-ml-2.5 max-sm:w-full">
                <Button variant="ghost" size="xs" onClick={() => setPasswordFor(member)}>
                  {t("users.newPassword")}
                </Button>
                <Button variant="destructive-ghost" size="xs" onClick={() => confirmRemove(member)}>
                  {t("users.remove")}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <AddMemberModal opened={adding} onClose={() => setAdding(false)} />
      <MemberPasswordModal member={passwordFor} onClose={() => setPasswordFor(null)} />
    </div>
  );
}
