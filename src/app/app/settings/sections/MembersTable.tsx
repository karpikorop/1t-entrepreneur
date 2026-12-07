"use client";

import { Badge, Button, Group, Paper, Stack, Table, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { MemberRow } from "@/server/members";
import { removeMemberAction } from "../actions";
import { useSettingsAction } from "../useSettingsAction";
import { AddMemberModal } from "./AddMemberModal";
import { MemberPasswordModal } from "./MemberPasswordModal";

export function MembersTable({ members }: { members: MemberRow[] }) {
  const t = useTranslations("cabinet.settings");
  const run = useSettingsAction();
  const [adding, { open: openAdd, close: closeAdd }] = useDisclosure();
  const [passwordFor, setPasswordFor] = useState<MemberRow | null>(null);

  const remove = (member: MemberRow) => {
    modals.openConfirmModal({
      title: t("users.removeTitle", { name: member.name }),
      children: <Text size="sm">{t("users.removeText")}</Text>,
      labels: { confirm: t("users.remove"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => run(() => removeMemberAction(member.userId), t("users.removed")),
    });
  };

  return (
    <Stack>
      <Group justify="space-between" align="flex-start">
        <Text size="sm" c="dimmed" maw={420}>
          {t("users.hint")}
        </Text>
        <Button onClick={openAdd}>{t("users.add")}</Button>
      </Group>

      <Paper>
        <Table.ScrollContainer minWidth={520}>
          <Table verticalSpacing="sm" horizontalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t("name")}</Table.Th>
                <Table.Th>{t("users.email")}</Table.Th>
                <Table.Th>{t("role")}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {members.map((member) => (
                <Table.Tr key={member.userId}>
                  <Table.Td>{member.name}</Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>{member.email}</Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={member.isOwner ? "blue" : "gray"}>
                      {member.isOwner ? t("roles.owner") : t("roles.user")}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    {!member.isOwner && (
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <Button variant="subtle" size="compact-sm" onClick={() => setPasswordFor(member)}>
                          {t("users.newPassword")}
                        </Button>
                        <Button variant="subtle" color="red" size="compact-sm" onClick={() => remove(member)}>
                          {t("users.remove")}
                        </Button>
                      </Group>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>

      <AddMemberModal opened={adding} onClose={closeAdd} />
      <MemberPasswordModal member={passwordFor} onClose={() => setPasswordFor(null)} />
    </Stack>
  );
}
