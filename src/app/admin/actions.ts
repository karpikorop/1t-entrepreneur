"use server";

import { APIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/session";
import { type CreateOrganizationInput, createOrganizationSchema } from "./schemas";

export type CreateOrganizationResult = { ok: true } | { ok: false; error: "invalid" | "emailTaken" };

export async function createOrganizationAction(input: CreateOrganizationInput): Promise<CreateOrganizationResult> {
  await requireAdmin();
  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const { organizationName, ownerName, email, password } = parsed.data;
  const requestHeaders = await headers();

  let userId: string;
  try {
    const created = await auth.api.createUser({
      body: { email, password, name: ownerName, role: "user", data: { emailVerified: true } },
      headers: requestHeaders,
    });
    userId = created.user.id;
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return { ok: false, error: "emailTaken" };
    }
    throw error;
  }

  try {
    /** Without headers this is a server call, so it is allowed and the new user becomes the owner. */
    await auth.api.createOrganization({ body: { name: organizationName, slug: randomUUID(), userId } });
  } catch (error) {
    await auth.api.removeUser({ body: { userId }, headers: requestHeaders });
    throw error;
  }

  refresh();
  return { ok: true };
}
