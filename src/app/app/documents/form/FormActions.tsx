"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Hint } from "@/components/Hint";
import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";

interface FormActionsProps {
  /** A posted document is posted again when it is saved. */
  isPosted: boolean;
  /** A document without a date cannot be posted. */
  hasDate: boolean;
  /** Which button works now. */
  saving: "save" | "post" | null;
  /** Where "Cancel" leads. */
  cancelHref: string;
  onSave: (post: boolean) => void;
}

/** The buttons of the form. They stay in view while the page scrolls. */
export function FormActions({ isPosted, hasDate, saving, cancelHref, onSave }: FormActionsProps) {
  const t = useTranslations("documentForm");

  const renderSave = (post: boolean) => {
    const needsDate = (post || isPosted) && !hasDate;

    return (
      <Hint label={t("dateNeeded")} disabled={!needsDate}>
        <span className="flex max-md:flex-1">
          <Button
            variant={post || isPosted ? "default" : "outline"}
            loading={saving === (post ? "post" : "save")}
            disabled={saving !== null || needsDate}
            onClick={() => onSave(post)}
            className="max-md:flex-1"
          >
            {t(post ? "saveAndPost" : "save")}
          </Button>
        </span>
      </Hint>
    );
  };

  return (
    <div className="sticky bottom-[calc(var(--tabbar-height)+0.5rem)] z-20 flex items-center gap-2 rounded-2xl border bg-popover/90 p-2 shadow-lg backdrop-blur-lg md:bottom-4 md:justify-end">
      <LinkButton href={cancelHref} variant="ghost" className="max-md:px-3">
        <X className="md:hidden" />
        <span className="max-md:sr-only">{t("cancel")}</span>
      </LinkButton>
      {renderSave(false)}
      {!isPosted && renderSave(true)}
    </div>
  );
}
