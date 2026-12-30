const TEN_MINUTES = 10 * 60_000;

/**
 * How much one address may do in ten minutes. A whole school or hall votes from one address, and each voter with a code
 * takes two steps (checking the code, then voting), so these are sized for a large campus.
 */
export const ADDRESS_LIMITS = {
  /** Every step with an access code. */
  codeSteps: { limit: 12_000, windowMs: TEN_MINUTES },
  /** Only codes that are not on the event's list. */
  wrongCodes: { limit: 1_000, windowMs: TEN_MINUTES },
  /** Looking up a receipt. */
  receipts: { limit: 6_000, windowMs: TEN_MINUTES },
};

/** One voter, by account or by code, never needs many tries. */
export const VOTER_LIMIT = { limit: 10, windowMs: TEN_MINUTES };
