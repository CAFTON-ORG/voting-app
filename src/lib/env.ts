import "server-only";

import { z } from "zod";

const schema = z
  .object({
    /** Set both to share rate-limit counters across instances; otherwise they are per-process. */
    UPSTASH_REDIS_REST_URL: z.url().optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

    /** `on` shows email and password sign-in beside Google. Off by default: sign-in is Google only. A break-glass switch. */
    EMAIL_SIGN_IN: z.enum(["on", "off"]).optional(),
    /** Email sending (Resend). Without both, emails are recorded as skipped instead of sent. */
    RESEND_API_KEY: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(3).optional(),
    /** Shared secret the scheduler sends to /api/cron/schedule. Without it the endpoint is closed. */
    CRON_SECRET: z.string().min(16).optional(),

    /** `enforce` (default in production), `report-only` (log violations, block nothing) or `off`. */
    CSP: z.enum(["enforce", "report-only", "off"]).optional(),
  })
  .refine((value) => !!value.UPSTASH_REDIS_REST_URL === !!value.UPSTASH_REDIS_REST_TOKEN, {
    error: "Set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or neither.",
  });

const blank = (value: string | undefined) => value || undefined;

const parsed = schema.safeParse({
  UPSTASH_REDIS_REST_URL: blank(process.env.UPSTASH_REDIS_REST_URL),
  UPSTASH_REDIS_REST_TOKEN: blank(process.env.UPSTASH_REDIS_REST_TOKEN),
  EMAIL_SIGN_IN: blank(process.env.EMAIL_SIGN_IN),
  RESEND_API_KEY: blank(process.env.RESEND_API_KEY),
  MAIL_FROM: blank(process.env.MAIL_FROM),
  CRON_SECRET: blank(process.env.CRON_SECRET),
  CSP: blank(process.env.CSP),
});

if (!parsed.success) {
  throw new Error(`Invalid environment: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
}

export const env = parsed.data;
