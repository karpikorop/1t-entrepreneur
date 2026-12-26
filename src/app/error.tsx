"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { LinkButton } from "@/components/LinkButton";
import { StatusScreen } from "@/components/StatusScreen";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const t = useTranslations("errors");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      message={t("unexpected")}
      actions={
        <>
          <Button onClick={retry}>{t("retry")}</Button>
          <LinkButton href="/" variant="outline">
            {t("home")}
          </LinkButton>
        </>
      }
    />
  );
}
