"use client";

import { ChevronDown, Ellipsis, LoaderCircle, Pencil, Printer, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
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
  const confirm = useConfirm();
  const [running, setRunning] = useState<Action | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);
  const { document, payment } = view;

  /** The page keeps its state while it is hidden, so an old error is dropped when the user leaves. */
  useLayoutEffect(() => () => setError(null), []);

  if (document.status === "deleted") {
    return (
      <div className="flex flex-col gap-1.5">
        {title}
        {meta}
      </div>
    );
  }

  const run = async (action: Action) => {
    setRunning(action);
    setError(null);
    try {
      const result = await actions[action].run(document.id);
      if (result.ok) {
        toast.success(t(actions[action].done));
      } else {
        setError(result.error);
      }
    } catch {
      toast.error(te("unexpected"));
    } finally {
      setRunning(null);
    }
  };

  const confirmDelete = () =>
    confirm({
      title: t("deleteTitle"),
      text: t("deleteText"),
      confirmLabel: t("delete"),
      cancelLabel: t("cancel"),
      destructive: true,
      onConfirm: () => void run("delete"),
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          {title}
          {meta}
        </div>

        <div className="flex flex-wrap items-center gap-2 max-md:w-full">
          {getDocumentPrintForm(document) && (
            <Button variant="outline" onClick={() => window.print()} className="max-md:flex-1">
              <Printer />
              {t("print")}
            </Button>
          )}
          {isFormDocumentType(document.type) && (
            <LinkButton href={editDocumentHref(document.id, back)} variant="outline" className="max-md:flex-1">
              <Pencil />
              {t("edit")}
            </LinkButton>
          )}
          {createLinks.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant={posted ? "default" : "outline"} className="max-md:flex-1">
                  {t("createFrom")}
                  <ChevronDown className="-mr-1 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {createLinks.map((link) => (
                  <DropdownMenuItem key={link.href} asChild>
                    <Link href={link.href}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!posted && (
            <Tooltip label={t("noDate")} disabled={document.date !== null}>
              <span>
                <Button loading={running === "post"} disabled={disabled || !document.date} onClick={() => run("post")}>
                  {t("post")}
                </Button>
              </span>
            </Tooltip>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label={t("more")} disabled={disabled}>
                {running === "unpost" || running === "delete" ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Ellipsis />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {posted && (
                <DropdownMenuItem onSelect={() => void run("unpost")}>
                  <Undo2 />
                  {t("unpost")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem destructive onSelect={confirmDelete}>
                <Trash2 />
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {error && <DocumentError error={error} />}
    </div>
  );
}
