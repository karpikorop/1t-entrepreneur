"use client";

import { Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Hint } from "@/components/Hint";

export interface RowAction {
  label: string;
  icon: ReactNode;
  destructive?: boolean;
  onClick: () => void;
}

/** What the user can do with a row: buttons in a table, one menu in a card on a phone. */
export function RowActions({ actions }: { actions: RowAction[] }) {
  const t = useTranslations("frame");

  return (
    <>
      <div className="hidden items-center md:flex">
        {actions.map((action) => (
          <Hint key={action.label} label={action.label}>
            <Button
              variant={action.destructive ? "destructive-ghost" : "ghost"}
              size="icon-xs"
              aria-label={action.label}
              onClick={action.onClick}
            >
              {action.icon}
            </Button>
          </Hint>
        ))}
      </div>

      {/* The card around the menu reacts to a tap too. */}
      <div className="-my-1.5 -mr-1.5 md:hidden" onClick={(event) => event.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t("moreActions")}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {actions.map((action) => (
              <DropdownMenuItem
                key={action.label}
                variant={action.destructive ? "destructive" : "default"}
                onSelect={action.onClick}
              >
                {action.icon}
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}
