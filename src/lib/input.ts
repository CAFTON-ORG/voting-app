import { z } from "zod";

/**
 * The shapes of input that many actions and routes read: ids, addresses, a sign-in code. They live in one place so
 * every entry point checks the same thing the same way, and a changed rule changes everywhere. Everything that comes
 * from a request is parsed with one of these (or a schema of its own) before it is used.
 */
export const idSchema = z.uuid();

/** A short code from a sign-in redirect. */
export const redirectCodeSchema = z.string().min(1).max(2048);
