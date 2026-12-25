"use client";

import { Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Hint } from "@/components/Hint";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** What the user can do with a row. */
export interface RowAction {
  label: string;
  icon: ReactNode;
  destructive?: boolean;
  onClick: () => void;
}

export function RowButtons({ actions }: { actions: RowAction[] }) {
  return (
    <div className="flex items-center">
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
  );
}

export function RowMenu({ actions }: { actions: RowAction[] }) {
  const t = useTranslations("frame");

  return (
    /* The block around the menu reacts to a tap too. */
    <div className="-my-1.5 -mr-1.5" onClick={(event) => event.stopPropagation()}>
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
  );
}
