"use client";

import { Button, Menu } from "@mantine/core";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/LinkButton";
import type { FormDocumentType } from "@/lib/document-form";
import { newDocumentHref } from "@/lib/document-sections";

interface CreateDocumentButtonProps {
  /** The types this list can create. One type opens its form at once, several show a menu. */
  types: FormDocumentType[];
  back: string;
}

export function CreateDocumentButton({ types, back }: CreateDocumentButtonProps) {
  const t = useTranslations("documentForm");
  const td = useTranslations("documents.types");

  if (types.length === 0) return null;

  if (types.length === 1) {
    return (
      <LinkButton href={newDocumentHref(types[0], { back })} leftSection={<Plus size={16} />}>
        {t("create")}
      </LinkButton>
    );
  }

  return (
    <Menu position="bottom-end">
      <Menu.Target>
        <Button leftSection={<Plus size={16} />}>{t("create")}</Button>
      </Menu.Target>
      <Menu.Dropdown>
        {types.map((type) => (
          <Menu.Item key={type} component={Link} href={newDocumentHref(type, { back })}>
            {td(type)}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
