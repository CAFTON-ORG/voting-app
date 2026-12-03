"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { Loader2 } from "lucide-react";

import { notify } from "@/components/shared/form-feedback";
import { Skeleton } from "@/components/ui/skeleton";

import { signInWithGoogleTokenAction } from "../actions/session";

/** The words on Google's button. "continue_with" where the same button signs in and creates the account. */
export type GoogleButtonText = "continue_with" | "signin_with" | "signup_with";

/** Google's own options for its button (Sign in with Google JavaScript API reference, GsiButtonConfiguration). */
interface GoogleButtonOptions {
  type: "standard";
  theme: "outline" | "filled_black";
  size: "large";
  text: GoogleButtonText;
  shape: "rectangular";
  logo_alignment: "left";
  width: number;
  locale: string;
}

interface GoogleId {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    nonce: string;
    ux_mode?: "popup";
    use_fedcm_for_button?: boolean;
  }): void;
  renderButton(element: HTMLElement, options: GoogleButtonOptions): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

/**
 * A random value for this sign-in, as Supabase's guide for Google's button asks: Google gets its SHA-256 hash and
 * puts it in the token it signs, the server sends the raw value to Supabase, which hashes it and compares. A token
 * caught on its way can then not be replayed.
 */
async function newNonce() {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  const hashed = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { nonce, hashed };
}

const isDark = () => document.documentElement.classList.contains("dark");

/**
 * Whether this is Google Chrome itself, the browser whose FedCM account picker Google's button is built for. Other
 * Chromium browsers can have the FedCM API without its dialog (in-app browsers such as Facebook's and Messenger's,
 * Android WebView, desktop apps built on Chromium): the request is dismissed at once, Google logs "FedCM get()
 * rejects with NetworkError" and the button does nothing. They get Google's sign-in popup instead.
 */
function isGoogleChrome() {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  return brands?.some(({ brand }) => brand === "Google Chrome") ?? false;
}

/**
 * "Continue with Google" drawn by Google itself, as the first voting app did. The account chooser then names this
 * app (the OAuth client's name and this site's address) instead of the Supabase project's address, and there is no
 * round trip through Supabase's sign-in page. Google hands the page a signed token; the server passes it to Supabase,
 * which checks it and sets the session cookie, so everything after sign-in is unchanged.
 *
 * Google's own button, not a styled one calling `prompt()`: One Tap can silently decline to show, and this is the
 * only way into a vote. It keeps Google's standard look (logo on the left, rectangular, outline on light pages and
 * black on dark ones) and the page's language rather than the browser's.
 */
export function GoogleIdentityButton({
  clientId,
  next,
  text = "continue_with",
}: {
  clientId: string;
  next?: string;
  text?: GoogleButtonText;
}) {
  const box = useRef<HTMLDivElement>(null);
  const nonceRef = useRef("");
  const nextRef = useRef(next);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    (async () => {
      const { nonce, hashed } = await newNonce();
      const google = window.google;
      if (cancelled) return;
      if (!google) {
        notify({ error: "Google sign-in did not load. Refresh the page and try again." });
        return;
      }
      nonceRef.current = nonce;
      google.accounts.id.initialize({
        client_id: clientId,
        nonce: hashed,
        // FedCM for the button, the owner's choice (2026-12-01): in Google Chrome (desktop 125+, Android 128+) the
        // browser's own account picker opens instead of Google's popup. Only there: see isGoogleChrome().
        use_fedcm_for_button: isGoogleChrome(),
        ux_mode: "popup",
        callback: async ({ credential }) => {
          setSigningIn(true);
          const result = await signInWithGoogleTokenAction(credential, nonceRef.current, nextRef.current);
          if (result.url) {
            window.location.assign(result.url);
            return;
          }
          setSigningIn(false);
          notify({ error: result.error });
        },
      });
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [loaded, clientId]);

  // Draws the button, and draws it again when the page switches between light and dark.
  useEffect(() => {
    const element = box.current;
    const google = window.google;
    if (!ready || !element || !google) return;
    let theme: GoogleButtonOptions["theme"] | null = null;
    const draw = () => {
      const wanted = isDark() ? "filled_black" : "outline";
      if (wanted === theme) return;
      theme = wanted;
      google.accounts.id.renderButton(element, {
        type: "standard",
        theme: wanted,
        size: "large",
        text,
        shape: "rectangular",
        logo_alignment: "left",
        // Google's limits: 200 to 400 pixels.
        width: Math.min(400, Math.max(200, Math.round(element.offsetWidth || 400))),
        locale: document.documentElement.lang || "en",
      });
      setDrawn(true);
    };
    draw();
    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [ready, text]);

  return (
    <div className="grid justify-items-center gap-2">
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
        onError={() => notify({ error: "Google sign-in did not load. Check your connection and refresh." })}
      />
      {/* Google draws its button in here. A placeholder of the same size holds the space while it loads. */}
      <div className="relative flex min-h-11 w-full justify-center">
        {!drawn && (
          <Skeleton aria-hidden="true" className="absolute inset-x-0 top-0 mx-auto h-10 w-full max-w-100 rounded-sm" />
        )}
        <div ref={box} className="flex w-full justify-center" />
      </div>
      {signingIn && (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Signing you in…
        </p>
      )}
    </div>
  );
}
