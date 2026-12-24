import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/auth/[...all]/route";
import { db } from "@/db";
import { member, organization, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { requireOrganization } from "@/lib/session";
import { addMember, listMembers } from "@/server/members";
import { insertOrganization } from "@/test/organization";

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({ set: () => {} }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));

const ORIGIN = "http://localhost:3000";
const PASSWORD = "correct-horse-battery";

function sendPost(path: string, body: object, cookie = ""): Promise<Response> {
  return POST(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    }),
  );
}

function sendGet(path: string, cookie: string): Promise<Response> {
  return GET(new Request(`${ORIGIN}/api/auth${path}`, { headers: { cookie } }));
}

/** Creates a user of the organization and signs in. Returns the session cookie too. */
async function createSignedInUser(organizationId: string, role: "owner" | "member") {
  const email = `${randomUUID()}@example.com`;
  await addMember(organizationId, { name: role, email, password: PASSWORD });

  const [created] = await db
    .select({ userId: user.id, memberId: member.id })
    .from(user)
    .innerJoin(member, eq(member.userId, user.id))
    .where(eq(user.email, email));
  await db.update(member).set({ role }).where(eq(member.id, created.memberId));

  const response = await sendPost("/sign-in/email", { email, password: PASSWORD });
  expect(response.status).toBe(200);
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

  return { ...created, email, cookie };
}

describe("access to an organization", () => {
  it("ends for an open session when the user is no longer a member", async () => {
    const organizationId = await insertOrganization();
    const worker = await createSignedInUser(organizationId, "member");
    request.headers = new Headers({ cookie: worker.cookie });

    expect(await requireOrganization()).toMatchObject({ organizationId });

    await db.delete(member).where(eq(member.id, worker.memberId));
    await expect(requireOrganization()).rejects.toThrow(/^redirect \/$/);
  });

  it("does not let browsers call the organization API, but the server still can", async () => {
    const organizationId = await insertOrganization();
    const otherOrganizationId = await insertOrganization();
    const owner = await createSignedInUser(organizationId, "owner");
    const worker = await createSignedInUser(organizationId, "member");
    const stranger = await createSignedInUser(otherOrganizationId, "owner");

    const responses = await Promise.all([
      sendPost("/organization/leave", { organizationId }, worker.cookie),
      sendGet("/organization/list-members", worker.cookie),
      sendGet("/organization/get-full-organization", worker.cookie),
      sendPost("/organization/remove-member", { memberIdOrEmail: worker.memberId }, owner.cookie),
      sendPost("/organization/update-member-role", { memberId: worker.memberId, role: "admin" }, owner.cookie),
      sendPost("/organization/invite-member", { email: stranger.email, role: "member" }, owner.cookie),
      sendPost("/organization/accept-invitation", { invitationId: "any" }, stranger.cookie),
    ]);
    expect(responses.map((response) => response.status)).toEqual(responses.map(() => 404));
    expect((await listMembers(organizationId)).map((row) => row.userId).sort()).toEqual(
      [owner.userId, worker.userId].sort(),
    );

    await auth.api.updateOrganization({
      body: { data: { name: "Нова назва" }, organizationId },
      headers: new Headers({ cookie: owner.cookie }),
    });
    const [renamed] = await db.select().from(organization).where(eq(organization.id, organizationId));
    expect(renamed.name).toBe("Нова назва");
  });
});
