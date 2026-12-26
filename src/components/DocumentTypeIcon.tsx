import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CircleMinus,
  CirclePlus,
  Flag,
  type LucideIcon,
  Scale,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Undo2,
} from "lucide-react";
import type { DocumentType } from "@/db/schema";
import { groupTone, typeGroup } from "@/lib/document-sections";
import { cn } from "@/lib/utils";

const icons: Record<DocumentType, LucideIcon> = {
  sale: ShoppingCart,
  customer_return: Undo2,
  purchase: Truck,
  supplier_return: Undo2,
  customer_payment: ArrowDownLeft,
  supplier_payment: ArrowUpRight,
  customer_refund: ArrowUpRight,
  supplier_refund: ArrowDownLeft,
  cash_adjustment: SlidersHorizontal,
  transfer: ArrowLeftRight,
  write_off: CircleMinus,
  surplus: CirclePlus,
  opening_stock: Flag,
  opening_debt: Scale,
};

const toneClass = {
  blue: "bg-tone-blue-soft text-tone-blue",
  green: "bg-tone-green-soft text-tone-green",
  amber: "bg-tone-amber-soft text-tone-amber",
  violet: "bg-tone-violet-soft text-tone-violet",
  gray: "bg-tone-gray-soft text-tone-gray",
};

/** The icon of a document type in the color of its group. */
export function DocumentTypeIcon({ type, size = "sm" }: { type: DocumentType; size?: "sm" | "lg" }) {
  const Icon = icons[type];

  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "sm" ? "size-6 rounded-md [&_svg]:size-3.5" : "size-10 rounded-xl [&_svg]:size-5",
        toneClass[groupTone[typeGroup[type]]],
      )}
    >
      <Icon aria-hidden />
    </span>
  );
}
