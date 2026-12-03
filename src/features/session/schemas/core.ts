import { z } from "zod";

const email = z.email("Enter a valid email address.").transform((value) => value.trim().toLowerCase());

/** 10+ characters (length matters more than symbols); the upper bound stops absurd hashing work. */
const newPassword = z.string().min(10, "Use at least 10 characters.").max(128, "Use at most 128 characters.");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80, "Use at most 80 characters."),
  email,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ password: newPassword });

/** What every session form's Server Action resolves with (`useActionState`). */
export type FormState = { error?: string; message?: string; email?: string };

/** The first validation message in a Zod error, for a single inline error line. */
export const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Check the form and try again.";
