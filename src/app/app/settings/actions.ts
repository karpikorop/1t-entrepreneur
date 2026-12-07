"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { withOrganization } from "@/db";
import { auth } from "@/lib/auth";
import { requireOwner } from "@/lib/session";
import { addMember, removeMember, setMemberPassword } from "@/server/members";
import { PostingError } from "@/server/posting/errors";
import { getSettings, saveSettings, updateSettings } from "@/server/settings";
import {
  type AccountingValues,
  accountingSchema,
  type CompanyValues,
  companySchema,
  type DefaultsValues,
  defaultsSchema,
  type MemberPasswordValues,
  memberPasswordSchema,
  type MemberValues,
  memberSchema,
} from "./schemas";

export type SettingsError = "invalid" | "locked" | "emailTaken" | "notFound";
export type SettingsResult = { ok: true } | { ok: false; error: SettingsError };

const failed = (error: SettingsError): SettingsResult => ({ ok: false, error });

function saved(): SettingsResult {
  refresh();
  return { ok: true };
}

export async function saveCompanyAction(input: CompanyValues): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  const parsed = companySchema.safeParse(input);
  if (!parsed.success) {
    return failed("invalid");
  }

  const { organizationName, ...details } = parsed.data;
  await withOrganization(organizationId, (tx) => updateSettings(tx, details));
  await auth.api.updateOrganization({
    body: { data: { name: organizationName }, organizationId },
    headers: await headers(),
  });
  return saved();
}

export async function saveAccountingAction(input: AccountingValues): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  const parsed = accountingSchema.safeParse(input);
  if (!parsed.success) {
    return failed("invalid");
  }

  try {
    await withOrganization(organizationId, async (tx) => {
      const current = await getSettings(tx);
      await saveSettings(tx, { ...current, ...parsed.data });
    });
  } catch (error) {
    if (error instanceof PostingError && error.code === "SETTINGS_LOCKED") {
      return failed("locked");
    }
    throw error;
  }
  return saved();
}

export async function saveDefaultsAction(input: DefaultsValues): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  const parsed = defaultsSchema.safeParse(input);
  if (!parsed.success) {
    return failed("invalid");
  }

  await withOrganization(organizationId, (tx) => updateSettings(tx, parsed.data));
  return saved();
}

export async function addMemberAction(input: MemberValues): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) {
    return failed("invalid");
  }

  if (!(await addMember(organizationId, parsed.data))) {
    return failed("emailTaken");
  }
  return saved();
}

export async function setMemberPasswordAction(input: MemberPasswordValues): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  const parsed = memberPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return failed("invalid");
  }

  if (!(await setMemberPassword(organizationId, parsed.data.userId, parsed.data.password))) {
    return failed("notFound");
  }
  return { ok: true };
}

export async function removeMemberAction(userId: string): Promise<SettingsResult> {
  const { organizationId } = await requireOwner();
  if (!(await removeMember(organizationId, userId))) {
    return failed("notFound");
  }
  return saved();
}
