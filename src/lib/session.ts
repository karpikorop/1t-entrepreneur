import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { member } from "@/db/schema";
import { auth, type Session } from "@/lib/auth";
import { homePathFor } from "@/lib/routes";

/** The session is read at request time only: the check of its expiry time must never be prerendered. */
export const getSession = cache(async (): Promise<Session | null> => {
  await connection();
  return auth.api.getSession({ headers: await headers() });
});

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

export const isOrganizationOwner = cache(async (userId: string, organizationId: string): Promise<boolean> => {
  const membership = await db.query.member.findFirst({
    where: and(eq(member.userId, userId), eq(member.organizationId, organizationId)),
    columns: { role: true },
  });
  return membership?.role === "owner";
});

/** The owner changes the organization's settings and its users. Other users go to the home page. */
export async function requireOwner(): Promise<OrganizationSession> {
  const session = await requireOrganization();
  if (!(await isOrganizationOwner(session.user.id, session.organizationId))) {
    redirect("/app");
  }
  return session;
}
