import { createTranslator } from "next-intl";
import messages from "../../messages/uk.json";
import { defaultLocale } from "@/i18n/request";
import { sendEmail } from "@/lib/email";

const t = createTranslator({ locale: defaultLocale, messages, namespace: "email" });

export function sendResetPasswordEmail(to: string, url: string): Promise<void> {
  return sendEmail({ to, subject: t("resetPassword.subject"), text: t("resetPassword.text", { url }) });
}

export function sendConfirmEmailChangeEmail(to: string, newEmail: string, url: string): Promise<void> {
  return sendEmail({
    to,
    subject: t("confirmEmailChange.subject"),
    text: t("confirmEmailChange.text", { newEmail, url }),
  });
}

export function sendVerifyEmail(to: string, url: string): Promise<void> {
  return sendEmail({ to, subject: t("verifyEmail.subject"), text: t("verifyEmail.text", { url }) });
}
