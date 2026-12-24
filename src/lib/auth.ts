import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { organization } from "better-auth/plugins/organization";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "@/env";
import { sendConfirmEmailChangeEmail, sendResetPasswordEmail, sendVerifyEmail } from "@/lib/auth-emails";

/** Deleting an organization would erase all its business data, so the API does not allow it. */
const organizationPlugin = organization({ allowUserToCreateOrganization: false, disableOrganizationDeletion: true });

export const auth = betterAuth({
  appName: "1T Entrepreneur",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  rateLimit: { storage: "database" },
  /** Closes `/api/auth/organization/*` for browsers. Server code still calls these endpoints through `auth.api`. */
  disabledPaths: Object.values(organizationPlugin.endpoints).flatMap(({ path }) => path ?? []),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) => sendResetPasswordEmail(user.email, url),
  },
  emailVerification: {
    sendVerificationEmail: ({ user, url }) => sendVerifyEmail(user.email, url),
  },
  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: ({ user, newEmail, url }) => sendConfirmEmailChangeEmail(user.email, newEmail, url),
    },
  },
  databaseHooks: {
    session: {
      create: {
        /** Each client belongs to one organization, so it becomes active on every sign-in. */
        before: async (session) => {
          const membership = await db.query.member.findFirst({
            where: eq(schema.member.userId, session.userId),
            columns: { organizationId: true },
          });
          return { data: { ...session, activeOrganizationId: membership?.organizationId ?? null } };
        },
      },
    },
  },
  plugins: [admin(), organizationPlugin, nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
