/** The time zones an organization can work in: the ones this runtime knows by name. */
export const TIME_ZONES: readonly string[] = [...new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])];

const known = new Set(TIME_ZONES);

/**
 * Whether a zone can be used. Browsers sometimes report a newer or older spelling than the list holds
 * ("Asia/Kolkata" and "Asia/Calcutta"), so anything the date formatter accepts counts too.
 */
export function isTimeZone(value: string): boolean {
  if (known.has(value)) return true;
  if (!/^[A-Za-z0-9_+\-/]{1,64}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
