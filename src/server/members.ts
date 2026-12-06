import { APIError } from "better-auth/api";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { member, user } from "@/db/schema";
import { auth } from "@/lib/auth";

export interface MemberRow {
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
}

export async function listMembers(organizationId: string): Promise<MemberRow[]> {
  const rows = await db
    .select({ userId: user.id, name: user.name, email: user.email, role: member.role })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, organizationId))
    .orderBy(asc(member.createdAt));

  return rows.map(({ role, ...row }) => ({ ...row, isOwner: role === "owner" }));
}

interface NewMember {
  name: string;
  email: string;
  password: string;
}

/** Creates a user with a password and adds the user to the organization. `false` means the email is taken. */
export async function addMember(organizationId: string, { name, email, password }: NewMember): Promise<boolean> {
  let userId: string;
  try {
    /** Without headers this is a server call, so it needs no admin session. */
    const created = await auth.api.createUser({
      body: { email, password, name, role: "user", data: { emailVerified: true } },
    });
    userId = created.user.id;
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
      return false;
    }
    throw error;
  }

  try {
    await auth.api.addMember({ body: { userId, organizationId, role: "member" } });
  } catch (error) {
    await deleteUser(userId);
    throw error;
  }
  return true;
}

/** `true` when the user is in the organization and is not its owner. */
async function isRegularMember(organizationId: string, userId: string): Promise<boolean> {
  const membership = await db.query.member.findFirst({
    where: and(eq(member.userId, userId), eq(member.organizationId, organizationId)),
    columns: { role: true },
  });
  return membership !== undefined && membership.role !== "owner";
}

/** Sets a new password and ends the user's sessions. `false` means there is no such user to change. */
export async function setMemberPassword(organizationId: string, userId: string, password: string): Promise<boolean> {
  if (!(await isRegularMember(organizationId, userId))) {
    return false;
  }

  const context = await auth.$context;
  await context.internalAdapter.updatePassword(userId, await context.password.hash(password));
  await context.internalAdapter.deleteUserSessions(userId);
  return true;
}

/** Deletes the user, who belongs only to this organization. `false` means there is no such user to delete. */
export async function removeMember(organizationId: string, userId: string): Promise<boolean> {
  if (!(await isRegularMember(organizationId, userId))) {
    return false;
  }

  await deleteUser(userId);
  return true;
}

async function deleteUser(userId: string): Promise<void> {
  const context = await auth.$context;
  await context.internalAdapter.deleteUserSessions(userId);
  await context.internalAdapter.deleteUser(userId);
}
