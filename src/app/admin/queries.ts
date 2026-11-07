import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { member, organization, user } from "@/db/schema";

export interface OrganizationRow {
  id: string;
  name: string;
  ownerName: string | null;
  ownerEmail: string | null;
  createdAt: Date;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
  organizationName: string | null;
}

export function listOrganizations(): Promise<OrganizationRow[]> {
  return db
    .select({
      id: organization.id,
      name: organization.name,
      ownerName: user.name,
      ownerEmail: user.email,
      createdAt: organization.createdAt,
    })
    .from(organization)
    .leftJoin(member, and(eq(member.organizationId, organization.id), eq(member.role, "owner")))
    .leftJoin(user, eq(user.id, member.userId))
    .orderBy(asc(organization.name));
}

export function listUsers(): Promise<UserRow[]> {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      organizationName: organization.name,
    })
    .from(user)
    .leftJoin(member, eq(member.userId, user.id))
    .leftJoin(organization, eq(organization.id, member.organizationId))
    .orderBy(asc(user.name));
}
