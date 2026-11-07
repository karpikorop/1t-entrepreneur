import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/AuthCard";
import { homePathFor } from "@/lib/routes";
import { getSession } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const t = await getTranslations("auth");

  return (
    <AuthCard title={t("signInTitle")}>
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <LoginForm />
    </AuthCard>
  );
}

async function RedirectIfSignedIn() {
  const session = await getSession();
  if (session) redirect(homePathFor(session.user.role));
  return null;
}
