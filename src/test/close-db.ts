import { afterAll } from "vitest";
import { db } from "@/db";

afterAll(async () => {
  await db.$client.end();
});
