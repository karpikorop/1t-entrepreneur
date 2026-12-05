"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { type Tx, withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { requireOrganization } from "@/lib/session";
import { saveProduct, setProductPrice, updateProduct } from "@/server/catalogs";
import { getTimeZone } from "@/server/settings";
import { type ProductChange, productChangeSchema, type ProductFormValues, productFormSchema } from "./schemas";

export interface ProductActionResult {
  ok: boolean;
}

const productId = z.uuid();

/** Today in the organization's time zone: a new price is valid from this date. */
const today = async (tx: Tx): Promise<string> => localDate(new Date(), await getTimeZone(tx));

/** Creates a product, or changes the one with `id`. Each filled price becomes the price from today. */
export async function saveProductAction(values: ProductFormValues, id?: string): Promise<ProductActionResult> {
  const { organizationId } = await requireOrganization();

  const parsed = productFormSchema.safeParse(values);
  const parsedId = productId.optional().safeParse(id);
  if (!parsed.success || !parsedId.success) {
    return { ok: false };
  }

  const { prices, ...product } = parsed.data;

  await withOrganization(organizationId, async (tx) => {
    const savedId = await saveProduct(tx, product, parsedId.data);
    const validFrom = await today(tx);

    for (const [priceCategoryId, price] of Object.entries(prices)) {
      if (price !== "") {
        await setProductPrice(tx, { productId: savedId, priceCategoryId, validFrom, price });
      }
    }
  });

  refresh();
  return { ok: true };
}

/** Changes one field of a product, moves it to the archive or back, or sets its price in one category from today. */
export async function changeProductAction(id: string, change: ProductChange): Promise<ProductActionResult> {
  const { organizationId } = await requireOrganization();

  const parsed = productChangeSchema.safeParse(change);
  const parsedId = productId.safeParse(id);
  if (!parsed.success || !parsedId.success) {
    return { ok: false };
  }

  const data = parsed.data;

  await withOrganization(organizationId, async (tx) => {
    if (data.field === "price") {
      await setProductPrice(tx, {
        productId: parsedId.data,
        priceCategoryId: data.priceCategoryId,
        validFrom: await today(tx),
        price: data.value,
      });
      return;
    }

    switch (data.field) {
      case "name":
        return updateProduct(tx, parsedId.data, { name: data.value });
      case "comment":
        return updateProduct(tx, parsedId.data, { comment: data.value });
      case "unitId":
        return updateProduct(tx, parsedId.data, { unitId: data.value });
      case "archived":
        return updateProduct(tx, parsedId.data, { archived: data.value });
    }
  });

  refresh();
  return { ok: true };
}
