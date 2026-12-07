"use client";

import { ActionIcon, Button, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { ChevronDown, Ellipsis, Pencil, Printer } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { LinkButton } from "@/components/LinkButton";
import { isFormDocumentType, paymentTypeOf, refundTypeOf, returnTypeOf } from "@/lib/document-form";
import { getDocumentPrintForm } from "@/lib/document-print";
import { editDocumentHref, newDocumentHref } from "@/lib/document-sections";
import { toDecimal } from "@/lib/money";
import type { DocumentActionError } from "@/server/document-errors";
import type { DocumentView } from "@/server/document-view";
import { deleteDocumentAction, type DocumentActionResult, postDocumentAction, unpostDocumentAction } from "../actions";
import { DocumentError } from "../DocumentError";

type Action = "post" | "unpost" | "delete";

const actions: Record<
  Action,
  { run: (id: string) => Promise<DocumentActionResult>; done: "posted" | "unposted" | "deleted" }
> = {
  post: { run: postDocumentAction, done: "posted" },
  unpost: { run: unpostDocumentAction, done: "unposted" },
  delete: { run: deleteDocumentAction, done: "deleted" },
};

interface DocumentActionsProps {
  view: DocumentView;
  back: string | null;
  /** The buttons stand on the right of the title. */
  title: ReactNode;
  /** A line under the title and the buttons. */
  meta: ReactNode;
}

/** The buttons that change a document. A deleted document has none. */
export function DocumentActions({ view, back, title, meta }: DocumentActionsProps) {
  const t = useTranslations("document.actions");
  const te = useTranslations("errors");
  const [running, setRunning] = useState<Action | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);
  const { document, payment } = view;

  /** The page keeps its state while it is hidden, so an old error is dropped when the user leaves. */
  useLayoutEffect(() => () => setError(null), []);

  if (document.status === "deleted") {
    return (
      <Stack gap={4}>
        {title}
        {meta}
      </Stack>
    );
  }

  const run = async (action: Action) => {
    setRunning(action);
    setError(null);
    try {
      const result = await actions[action].run(document.id);
      if (result.ok) notifications.show({ color: "green", message: t(actions[action].done) });
      else setError(result.error);
    } catch {
      notifications.show({ color: "red", message: te("unexpected") });
    } finally {
      setRunning(null);
    }
  };

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t("deleteTitle"),
      children: <Text size="sm">{t("deleteText")}</Text>,
      labels: { confirm: t("delete"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => run("delete"),
    });

  const posted = document.status === "posted";
  const paymentType = paymentTypeOf[document.type];
  const canPay = posted && paymentType && payment && toDecimal(payment.unpaid).gt(0);
  const refundType = refundTypeOf[document.type];
  const canRefund = posted && refundType && payment && toDecimal(payment.overpaid).gt(0);
  const returnType = view.canReturn ? returnTypeOf[document.type] : undefined;
  const disabled = running !== null;

  const createLinks = [
    canPay && { label: t("createPayment"), href: newDocumentHref(paymentType, { base: document.id, back }) },
    returnType && { label: t("createReturn"), href: newDocumentHref(returnType, { base: document.id, back }) },
    canRefund && { label: t("createRefund"), href: newDocumentHref(refundType, { base: document.id, back }) },
  ].filter((link): link is { label: string; href: string } => Boolean(link));

  return (
    <Stack gap="sm">
      <Stack gap={4}>
        <Group justify="space-between" gap="md">
          {title}
          <Group gap="xs">
            {getDocumentPrintForm(document) && (
              <Button variant="default" leftSection={<Printer size={16} />} onClick={() => window.print()}>
                {t("print")}
              </Button>
            )}
            {isFormDocumentType(document.type) && (
              <LinkButton
                href={editDocumentHref(document.id, back)}
                variant="default"
                leftSection={<Pencil size={16} />}
              >
                {t("edit")}
              </LinkButton>
            )}
            {!posted && (
              <Tooltip label={t("noDate")} disabled={document.date !== null}>
                <Button loading={running === "post"} disabled={disabled || !document.date} onClick={() => run("post")}>
                  {t("post")}
                </Button>
              </Tooltip>
            )}
            {createLinks.length > 0 && (
              <Menu position="bottom-end">
                <Menu.Target>
                  <Button variant="light" rightSection={<ChevronDown size={16} />}>
                    {t("createFrom")}
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {createLinks.map((link) => (
                    <Menu.Item key={link.href} component={Link} href={link.href}>
                      {link.label}
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            )}
            <Menu position="bottom-end">
              <Menu.Target>
                <ActionIcon
                  variant="default"
                  size="input-sm"
                  aria-label={t("more")}
                  loading={running === "unpost" || running === "delete"}
                  disabled={disabled}
                >
                  <Ellipsis size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {posted && <Menu.Item onClick={() => run("unpost")}>{t("unpost")}</Menu.Item>}
                {posted && <Menu.Divider />}
                <Menu.Item color="red" onClick={confirmDelete}>
                  {t("delete")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
        {meta}
      </Stack>
      {error && <DocumentError error={error} />}
    </Stack>
  );
}
