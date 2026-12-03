import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import {
  Atkinson_Hyperlegible_Next,
  DM_Sans,
  Geist,
  Geist_Mono,
  Inter,
  Nunito_Sans,
  Public_Sans,
} from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { PREFS_BOOT_SCRIPT } from "@/lib/a11y-prefs";

const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-geist-mono" });
// Public Sans stays offered in Settings for those who prefer it; it loads only when picked.
const publicSans = Public_Sans({ subsets: ["latin"], display: "swap", variable: "--font-public", preload: false });
// Titles only.
// The other typefaces are offered in Settings. They are not preloaded: a font file is fetched only when someone picks it.
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--font-dm", preload: false });
const nunito = Nunito_Sans({ subsets: ["latin"], display: "swap", variable: "--font-nunito", preload: false });
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-atkinson-app",
  // Next has no size metrics for this font, so it cannot build a matching fallback and warned on every start. The fallback is given by hand instead.
  adjustFontFallback: false,
  fallback: ["system-ui", "Arial", "sans-serif"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  // The first voting app's mark. The tab follows the browser's own light or dark setting, which a page cannot read.
  icons: {
    icon: [
      // Browsers without SVG tab icons take the plain mark as a picture.
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/favicon-light.svg", media: "(prefers-color-scheme: light)", type: "image/svg+xml" },
      { url: "/favicon-dark.svg", media: "(prefers-color-scheme: dark)", type: "image/svg+xml" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
  ],
  colorScheme: "light dark",
};

// Reads the per-request CSP nonce set in `proxy.ts`, which makes every page render per request.
// That is the price of a strict CSP (docs/adr/0007); the theme script below needs the nonce to run.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "h-full font-sans antialiased",
        geist.variable,
        geistMono.variable,
        publicSans.variable,
        inter.variable,
        dmSans.variable,
        nunito.variable,
        atkinson.variable,
      )}
    >
      <head>
        {/* Applies the saved text size, contrast and motion choices before the first paint, so nothing flashes. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: PREFS_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
        >
          Skip to content
        </a>
        <ThemeProvider nonce={nonce}>
          {children}
          <Toaster richColors position="bottom-right" duration={8000} closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
