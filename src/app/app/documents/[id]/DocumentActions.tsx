"use client";

import { Button, Group, Stack, Text, Tooltip } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useState } from "react";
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

/** The buttons that change a document. A deleted document has none. */
export function DocumentActions({ view, back }: { view: DocumentView; back: string | null }) {
  const t = useTranslations("document.actions");
  const te = useTranslations("errors");
  const [running, setRunning] = useState<Action | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);
  const { document, payment } = view;

  /** The page keeps its state while it is hidden, so an old error is dropped when the user leaves. */
  useLayoutEffect(() => () => setError(null), []);

  if (document.status === "deleted") return null;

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

  return (
    <Stack gap="sm">
      <Group gap="xs">
        {isFormDocumentType(document.type) && (
          <LinkButton href={editDocumentHref(document.id, back)} variant="default">
            {t("edit")}
          </LinkButton>
        )}
        {posted ? (
          <Button variant="default" loading={running === "unpost"} disabled={disabled} onClick={() => run("unpost")}>
            {t("unpost")}
          </Button>
        ) : (
          <Tooltip label={t("noDate")} disabled={document.date !== null}>
            <Button loading={running === "post"} disabled={disabled || !document.date} onClick={() => run("post")}>
              {t("post")}
            </Button>
          </Tooltip>
        )}
        {canPay && (
          <LinkButton href={newDocumentHref(paymentType, { base: document.id, back })} variant="light">
            {t("createPayment")}
          </LinkButton>
        )}
        {returnType && (
          <LinkButton href={newDocumentHref(returnType, { base: document.id, back })} variant="light">
            {t("createReturn")}
          </LinkButton>
        )}
        {canRefund && (
          <LinkButton href={newDocumentHref(refundType, { base: document.id, back })} variant="light">
            {t("createRefund")}
          </LinkButton>
        )}
        {getDocumentPrintForm(document) && (
          <Button variant="default" leftSection={<Printer size={16} />} onClick={() => window.print()}>
            {t("print")}
          </Button>
        )}
        <Button variant="subtle" color="red" loading={running === "delete"} disabled={disabled} onClick={confirmDelete}>
          {t("delete")}
        </Button>
      </Group>
      {error && <DocumentError error={error} />}
    </Stack>
  );
}
