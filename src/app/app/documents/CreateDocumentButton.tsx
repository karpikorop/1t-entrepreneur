"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { LinkButton } from "@/components/LinkButton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

  if (types.length === 0) {
    return null;
  }

  if (types.length === 1) {
    return (
      <LinkButton href={newDocumentHref(types[0], { back })}>
        <Plus />
        {t("create")}
      </LinkButton>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          <Plus />
          {t("create")}
          <ChevronDown className="-mr-1 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {types.map((type) => (
          <DropdownMenuItem key={type} asChild className="[&_svg]:size-3.5 [&_svg]:text-current">
            <Link href={newDocumentHref(type, { back })}>
              <DocumentTypeIcon type={type} />
              {td(type)}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
