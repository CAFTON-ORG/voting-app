import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { ACCESS_CODE_LENGTH, makeCode, normalizeCode, RECEIPT_LENGTH } from "../rules/codes";

function randomByte() {
  return randomBytes(1)[0];
}

/** Only hashes are stored, tied to the event so the same code means nothing anywhere else. */
export const hashCode = (eventId: string, code: string) =>
  createHash("sha256")
    .update(`${eventId}:${normalizeCode(code)}`)
    .digest("hex");

export const newAccessCode = () => makeCode(ACCESS_CODE_LENGTH, randomByte);
export const newReceipt = () => makeCode(RECEIPT_LENGTH, randomByte);
