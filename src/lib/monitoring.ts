/**
 * The single place unexpected errors are reported from. Today it logs; wire your
 * tracker in here (Sentry, Datadog, …) and every error boundary and the proxy
 * report through it without further changes:
 *
 *   import * as Sentry from "@sentry/nextjs";
 *   Sentry.captureException(error, { extra: context });
 */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  console.error("[error]", error, context ?? "");
}
