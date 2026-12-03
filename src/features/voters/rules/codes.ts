/**
 * One-time codes: access codes handed to voters, and the receipt a voter keeps. The alphabet leaves out 0, O, 1, I
 * and L, which people confuse when copying from paper.
 */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ACCESS_CODE_LENGTH = 10;
export const RECEIPT_LENGTH = 16;

/** Groups of four (or five) read and type more easily: ABCDE-FGHJK. */
export function formatCode(code: string, group = code.length === ACCESS_CODE_LENGTH ? 5 : 4): string {
  return code.match(new RegExp(`.{1,${group}}`, "g"))?.join("-") ?? code;
}

/** What a person typed, reduced to the code itself: any case, any spacing or dashes. */
export const normalizeCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const isCodeShape = (code: string, length: number) =>
  code.length === length && [...code].every((ch) => CODE_ALPHABET.includes(ch));

/** A code from random bytes, without favouring any letter. `random` returns one byte, so the rule stays testable. */
export function makeCode(length: number, random: () => number): string {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let code = "";
  while (code.length < length) {
    const byte = random();
    if (byte < limit) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code;
}
