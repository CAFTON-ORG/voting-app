"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import {
  ACCESS_CODE_LENGTH,
  formatCode,
  isCodeShape,
  normalizeCode,
  RECEIPT_LENGTH,
} from "@/features/voters/rules/codes";
import { hashCode, newReceipt } from "@/features/voters/services/codes";
import { getPublishedResults, type EventResults } from "@/features/results/repository/results";
import { getCurrentUser } from "@/lib/auth/dal";
import { checkLimit, rateLimit } from "@/server/rate-limit";

import { getCodeStanding, getPublicEvent, hasReceipt, rememberVoterProfile, writeBallot } from "../repository/public";
import { OUTCOME_MESSAGE, submissionSchema, type CastOutcome } from "../rules/ballot";

export type CastResult = { ok: true; receipt: string; castAt: string } | { ok: false; error: string };

/** The caller's address, for limiting guesses. A whole school may share one, so limits are generous. */
async function callerAddress() {
  const list = await headers();
  // The host sets x-real-ip itself; the first x-forwarded-for entry can be written by the visitor.
  return list.get("x-real-ip") || list.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const tooMany = (seconds: number) =>
  `Too many attempts. Please wait ${Math.max(1, Math.ceil(seconds / 60))} minute(s) and try again.`;

const TEN_MINUTES = 10 * 60_000;
/**
 * A whole school or hall may vote from one address, so the ceiling on everything from it is high. Guessing is what the
 * low limit is for, and it counts only codes that turn out not to exist.
 */
const PER_ADDRESS = { limit: 1500, windowMs: TEN_MINUTES };
const WRONG_CODES = { limit: 60, windowMs: TEN_MINUTES };
const RECEIPTS = { limit: 300, windowMs: TEN_MINUTES };

/** Why a code attempt from this address may not go ahead, or null. */
async function blockedFromCodes(slug: string, address: string): Promise<string | null> {
  const all = await rateLimit(`code:${slug}:${address}`, PER_ADDRESS);
  if (!all.allowed) return tooMany(all.retryAfterSeconds);
  const wrong = await checkLimit(`code-wrong:${slug}:${address}`, WRONG_CODES);
  return wrong.allowed ? null : tooMany(wrong.retryAfterSeconds);
}

const countWrongCode = (slug: string, address: string) => rateLimit(`code-wrong:${slug}:${address}`, WRONG_CODES);

/** Lets a code holder see the ballot only after the code checks out. */
export async function checkCodeAction(slug: string, typed: string): Promise<{ ok: boolean; error?: string }> {
  const address = await callerAddress();
  const blocked = await blockedFromCodes(String(slug), address);
  if (blocked) return { ok: false, error: blocked };
  const event = await getPublicEvent(String(slug));
  if (!event || event.access !== "code") return { ok: false, error: OUTCOME_MESSAGE.not_found };
  if (event.state !== "open") return { ok: false, error: OUTCOME_MESSAGE.not_open };
  const code = normalizeCode(String(typed).slice(0, 40));
  if (!isCodeShape(code, ACCESS_CODE_LENGTH)) return { ok: false, error: "That does not look like an access code." };
  const standing = await getCodeStanding(event.organizationId, event.id, hashCode(event.id, code));
  if (standing === "unknown") {
    await countWrongCode(event.slug, address);
    return { ok: false, error: "That code is not on this event's list." };
  }
  if (standing === "used") return { ok: false, error: "That code has already been used to vote." };
  return { ok: true };
}

/**
 * Casts one ballot. Who is voting is established here (the signed-in account, or the code typed); whether they may,
 * whether the ballot is complete and whether they have voted before is decided by the database.
 */
export async function castBallotAction(slug: string, input: unknown): Promise<CastResult> {
  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Your ballot could not be read. Please try again." };
  const event = await getPublicEvent(String(slug));
  if (!event) return { ok: false, error: OUTCOME_MESSAGE.not_found };

  const byCode = event.access === "code";
  const user = byCode ? null : await getCurrentUser();
  if (!byCode && !user) return { ok: false, error: OUTCOME_MESSAGE.sign_in };
  const code = byCode ? normalizeCode(parsed.data.code ?? "") : "";
  if (byCode && !isCodeShape(code, ACCESS_CODE_LENGTH)) return { ok: false, error: "Enter your access code again." };

  const address = byCode ? await callerAddress() : "";
  if (byCode) {
    const blocked = await blockedFromCodes(event.slug, address);
    if (blocked) return { ok: false, error: blocked };
  }
  // One voter, by account or by code, never needs many tries.
  const key = user ? `cast:${event.id}:${user.id}` : `cast:${event.id}:${hashCode(event.id, code)}`;
  const limit = await rateLimit(key, { limit: 10, windowMs: TEN_MINUTES });
  if (!limit.allowed) return { ok: false, error: tooMany(limit.retryAfterSeconds) };

  const receipt = newReceipt();
  let outcome: string;
  try {
    outcome = await writeBallot({
      organizationId: event.organizationId,
      eventId: event.id,
      userId: user?.id ?? null,
      email: user?.email ?? null,
      codeHash: byCode ? hashCode(event.id, code) : null,
      receiptHash: hashCode(event.id, receipt),
      selections: parsed.data.selections,
    });
  } catch (error) {
    console.error("cast_ballot failed:", error);
    return { ok: false, error: "Your vote could not be recorded. Please try again." };
  }
  if (byCode && outcome === "not_eligible") await countWrongCode(event.slug, address);
  if (outcome !== "ok")
    return {
      ok: false,
      error: OUTCOME_MESSAGE[outcome as Exclude<CastOutcome, "ok">] ?? "Your vote could not be recorded.",
    };
  revalidatePath(`/vote/${event.slug}`);
  // Their name and photo for the organization's "Who voted" list, after the answer is sent.
  if (user) after(() => rememberVoterProfile(user));
  return { ok: true, receipt: formatCode(receipt), castAt: new Date().toISOString() };
}

export type ReceiptResult = { found: boolean; error?: string };

export async function checkReceiptAction(slug: string, typed: string): Promise<ReceiptResult> {
  const limit = await rateLimit(`receipt:${slug}:${await callerAddress()}`, RECEIPTS);
  if (!limit.allowed) return { found: false, error: tooMany(limit.retryAfterSeconds) };
  const event = await getPublicEvent(String(slug));
  if (!event) return { found: false, error: OUTCOME_MESSAGE.not_found };
  const receipt = normalizeCode(String(typed).slice(0, 40));
  if (!isCodeShape(receipt, RECEIPT_LENGTH)) return { found: false, error: "A receipt has 16 letters and numbers." };
  return { found: await hasReceipt(event.organizationId, event.id, hashCode(event.id, receipt)) };
}

/**
 * Final results for someone who voted by access code, proven by their receipt. Sent in a request body, so the receipt
 * never appears in an address.
 */
export async function resultsByReceiptAction(
  slug: string,
  typed: string,
): Promise<{ results?: EventResults; error?: string }> {
  const event = await getPublicEvent(String(slug));
  if (!event || event.state !== "finalized" || event.resultsVisibility !== "voters" || event.access !== "code")
    return { error: "These results are not available this way." };
  const answer = await checkReceiptAction(event.slug, String(typed));
  if (answer.error) return { error: answer.error };
  if (!answer.found) return { error: "No ballot matches that receipt. Check it for typing mistakes." };
  const results = await getPublishedResults(event.organizationId, event.id);
  return results ? { results } : { error: "These results are not available this way." };
}
