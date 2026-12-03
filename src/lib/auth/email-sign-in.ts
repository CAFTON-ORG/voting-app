import "server-only";

import { env } from "@/lib/env";

/**
 * Sign-in is Google only. Email and password (sign-up, sign-in, password reset) exists as a
 * break-glass path: set EMAIL_SIGN_IN=on if Google is unavailable or someone has no Google account.
 * When off, every one of those pages redirects to sign-in and every one of those actions refuses.
 */
export const emailSignInEnabled = () => env.EMAIL_SIGN_IN === "on";
