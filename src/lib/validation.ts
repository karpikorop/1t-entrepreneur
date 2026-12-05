import { z } from "zod";
import type { ValidationKey } from "@/lib/form";

const message = (key: ValidationKey) => ({ error: key });

export const emailField = z.email(message("invalidEmail"));
export const passwordField = z.string().min(8, message("passwordTooShort"));
export const requiredText = z.string().trim().min(1, message("required"));
export const requiredId = z.uuid(message("required"));
export const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null)
  .nullish();

const decimalPattern = /^-?\d+(\.\d+)?$/;

/** A decimal number as text, so it never passes through a JS number. */
export const decimalText = z.string().trim().regex(decimalPattern, message("invalidNumber"));
