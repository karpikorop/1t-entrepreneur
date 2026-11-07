import { z } from "zod";
import type { ValidationKey } from "@/lib/form";

const message = (key: ValidationKey) => ({ error: key });

export const emailField = z.email(message("invalidEmail"));
export const passwordField = z.string().min(8, message("passwordTooShort"));
export const requiredText = z.string().trim().min(1, message("required"));
