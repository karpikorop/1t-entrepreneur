import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth, type Session } from "@/lib/auth";
import { homePathFor } from "@/lib/routes";

export const getSession = cache(async (): Promise<Session | null> => auth.api.getSession({ headers: await headers() }));

export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (session.user.role !== "admin") redirect(homePathFor(session.user.role));
  return session;
}

export interface OrganizationSession extends Session {
  organizationId: string;
}

export async function requireOrganization(): Promise<OrganizationSession> {
  const session = await requireUser();
  const organizationId = session.session.activeOrganizationId;
  if (!organizationId) redirect(session.user.role === "admin" ? "/admin" : "/");
  return { ...session, organizationId };
}
