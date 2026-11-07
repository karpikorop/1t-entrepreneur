import { z } from "zod";
import { emailField, passwordField, requiredText } from "@/lib/validation";

export const createOrganizationSchema = z.object({
  organizationName: requiredText,
  ownerName: requiredText,
  email: emailField,
  password: passwordField,
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const setPasswordSchema = z.object({ newPassword: passwordField });

export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
