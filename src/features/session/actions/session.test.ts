import { beforeEach, describe, expect, it, vi } from "vitest";

const supabase = vi.hoisted(() => ({
  configured: true,
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  signInWithIdToken: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  get isSupabaseConfigured() {
    return supabase.configured;
  },
  createClient: async () => ({ auth: supabase }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
// Email and password is a break-glass path that is off by default; most tests exercise it switched on.
const emailPath = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/auth/email-sign-in", () => ({ emailSignInEnabled: () => emailPath.on }));
const limiter = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/server/rate-limit", () => ({
  rateLimit: async () => ({ allowed: limiter.allowed, remaining: 0, retryAfterSeconds: 120 }),
}));

import {
  forgotPasswordAction,
  resetPasswordAction,
  signInAction,
  signInWithGoogleTokenAction,
  signOutAction,
  signUpAction,
} from "./session";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  supabase.configured = true;
  emailPath.on = true;
  limiter.allowed = true;
  supabase.signInWithPassword.mockResolvedValue({ error: null });
  supabase.signUp.mockResolvedValue({ error: null });
  supabase.resetPasswordForEmail.mockResolvedValue({ error: null });
  supabase.updateUser.mockResolvedValue({ error: null });
});

describe("signInAction", () => {
  it("signs in and goes to the dashboard, or to a safe next path", async () => {
    await expect(signInAction({}, form({ email: "A@Example.com", password: "pw" }))).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
    expect(supabase.signInWithPassword).toHaveBeenCalledWith({ email: "a@example.com", password: "pw" });

    await expect(signInAction({}, form({ email: "a@example.com", password: "pw", next: "/team" }))).rejects.toThrow(
      "REDIRECT:/team",
    );
  });

  it("will not redirect off-site after sign-in", async () => {
    await expect(
      signInAction({}, form({ email: "a@example.com", password: "pw", next: "https://evil.com" })),
    ).rejects.toThrow("REDIRECT:/dashboard");
  });

  it("gives one message for a wrong email or a wrong password", async () => {
    supabase.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    const state = await signInAction({}, form({ email: "a@example.com", password: "nope" }));
    expect(state.error).toBe("That email and password do not match.");
    expect(state.email).toBe("a@example.com");
  });

  it("tells an unconfirmed account to check its email", async () => {
    supabase.signInWithPassword.mockResolvedValue({ error: { code: "email_not_confirmed" } });
    const state = await signInAction({}, form({ email: "a@example.com", password: "pw" }));
    expect(state.error).toMatch(/Confirm your email/);
  });

  it("rejects bad input before calling Supabase", async () => {
    expect((await signInAction({}, form({ email: "not-an-email", password: "pw" }))).error).toBeTruthy();
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
  });

  it("stops after too many attempts", async () => {
    limiter.allowed = false;
    const state = await signInAction({}, form({ email: "a@example.com", password: "pw" }));
    expect(state.error).toMatch(/Too many attempts/);
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
  });

  it("explains itself when Supabase is not configured", async () => {
    supabase.configured = false;
    expect((await signInAction({}, form({ email: "a@example.com", password: "pw" }))).error).toMatch(/not set up/);
  });
});

describe("signUpAction", () => {
  it("sends the confirmation email and gives the same answer whether or not the address exists", async () => {
    const state = await signUpAction({}, form({ name: "Ana", email: "ana@example.com", password: "a-long-password" }));
    expect(state.message).toMatch(/sent you an email/);
    expect(supabase.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "ana@example.com",
        options: expect.objectContaining({ data: { full_name: "Ana" } }),
      }),
    );
  });

  it("rejects a short password on the server", async () => {
    const state = await signUpAction({}, form({ name: "Ana", email: "ana@example.com", password: "short" }));
    expect(state.error).toMatch(/at least 10/);
    expect(supabase.signUp).not.toHaveBeenCalled();
  });

  it("passes on a weak-password rejection but hides every other failure", async () => {
    supabase.signUp.mockResolvedValue({ error: { code: "weak_password", message: "Password is too common." } });
    expect(
      (await signUpAction({}, form({ name: "A", email: "a@example.com", password: "a-long-password" }))).error,
    ).toBe("Password is too common.");

    supabase.signUp.mockResolvedValue({ error: { code: "user_already_exists", message: "User exists" } });
    expect(
      (await signUpAction({}, form({ name: "A", email: "a@example.com", password: "a-long-password" }))).error,
    ).toBe("We could not create the account. Try again in a moment.");
  });
});

describe("password reset and sign out", () => {
  it("always answers the same for a reset request", async () => {
    expect((await forgotPasswordAction({}, form({ email: "who@example.com" }))).message).toMatch(/sent you an email/);
    expect(supabase.resetPasswordForEmail).toHaveBeenCalledWith(
      "who@example.com",
      expect.objectContaining({ redirectTo: expect.stringContaining("/auth/callback?next=/reset-password") }),
    );
  });

  it("sets a new password and goes to the dashboard", async () => {
    await expect(resetPasswordAction({}, form({ password: "a-new-long-password" }))).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
    expect((await resetPasswordAction({}, form({ password: "short" }))).error).toMatch(/at least 10/);
  });

  it("asks for a new link when the reset session has expired", async () => {
    supabase.updateUser.mockResolvedValue({ error: { code: "session_expired", message: "x" } });
    expect((await resetPasswordAction({}, form({ password: "a-new-long-password" }))).error).toMatch(/expired/);
  });

  it("signs out and returns to sign-in", async () => {
    await expect(signOutAction()).rejects.toThrow("REDIRECT:/sign-in");
    expect(supabase.signOut).toHaveBeenCalled();
  });
});

describe("when email sign-in is switched off (the default)", () => {
  it("refuses every email and password action and points to Google", async () => {
    emailPath.on = false;
    const refused = { error: "Sign in with Google." };
    expect(await signInAction({}, form({ email: "a@example.com", password: "password123" }))).toEqual(refused);
    expect(await signUpAction({}, form({ email: "a@example.com", password: "password123" }))).toEqual(refused);
    expect(await forgotPasswordAction({}, form({ email: "a@example.com" }))).toEqual(refused);
    expect(supabase.signInWithPassword).not.toHaveBeenCalled();
    expect(supabase.signUp).not.toHaveBeenCalled();
  });
});

describe("signInWithGoogleTokenAction", () => {
  const token = "aaa.bbb.ccc";
  const nonce = "n".repeat(44);

  it("passes Google's token and the raw nonce to Supabase, then goes to a safe next path", async () => {
    supabase.signInWithIdToken.mockResolvedValue({ error: null });
    expect(await signInWithGoogleTokenAction(token, nonce, "/vote/council")).toEqual({ url: "/vote/council" });
    expect(supabase.signInWithIdToken).toHaveBeenCalledWith({ provider: "google", token, nonce });
    expect(await signInWithGoogleTokenAction(token, nonce, "https://evil.example")).toEqual({ url: "/dashboard" });
  });

  it("refuses a malformed token or a missing nonce without calling Supabase", async () => {
    expect((await signInWithGoogleTokenAction("not a token", nonce)).error).toBeTruthy();
    expect((await signInWithGoogleTokenAction(token, "")).error).toBeTruthy();
    expect(supabase.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("reports a token Supabase rejects, and stops after too many tries", async () => {
    supabase.signInWithIdToken.mockResolvedValue({ error: { message: "bad nonce" } });
    expect((await signInWithGoogleTokenAction(token, nonce)).error).toBeTruthy();
    limiter.allowed = false;
    expect((await signInWithGoogleTokenAction(token, nonce)).error).toBeTruthy();
  });
});
