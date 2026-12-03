/**
 * Small checks for form fields, run in the browser as people type. Each returns the message to show, or undefined when
 * the value is fine. They repeat the rules the server applies (the schemas stay the authority); these only let the
 * person see a mistake, and see it go away, without waiting for a round trip.
 */
export type Check = (value: string) => string | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const checks = {
  required:
    (message: string): Check =>
    (value) =>
      value.trim() ? undefined : message,
  email:
    (message = "Enter a valid email address."): Check =>
    (value) =>
      EMAIL.test(value.trim()) ? undefined : message,
  /** An email that may be left empty, but must be right when it is given. */
  optionalEmail:
    (message = "Enter a valid email address."): Check =>
    (value) =>
      !value.trim() || EMAIL.test(value.trim()) ? undefined : message,
  minLength:
    (min: number, message = `Use at least ${min} characters.`): Check =>
    (value) =>
      value.length >= min ? undefined : message,
  length:
    (min: number, max: number, message: string): Check =>
    (value) => {
      const n = value.trim().length;
      return n >= min && n <= max ? undefined : message;
    },
  digits:
    (count: number, message = `Enter the ${count}-digit code.`): Check =>
    (value) =>
      new RegExp(`^\\d{${count}}$`).test(value.trim()) ? undefined : message,
  amount:
    (message = "Enter an amount greater than zero."): Check =>
    (value) => {
      const n = Number(value);
      return Number.isFinite(n) && n > 0 ? undefined : message;
    },
};

/** The first message among several checks, in order. */
export function firstProblem(value: string, list: Check[]): string | undefined {
  for (const check of list) {
    const problem = check(value);
    if (problem) return problem;
  }
  return undefined;
}
