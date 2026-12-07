import { listMembers } from "@/server/members";
import type { SectionProps } from "../sections";
import { MembersTable } from "./MembersTable";

export async function UsersSection({ session }: SectionProps) {
  return <MembersTable members={await listMembers(session.organizationId)} />;
}
