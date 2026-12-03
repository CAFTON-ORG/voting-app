"use client";

// Replaces the root layout when it crashes, so it must render its own <html>
// and <body> — and can't rely on providers, fonts or Tailwind theme tokens. It keeps the look of the other system screens
// with plain styles: a calm card on a soft ground.
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          display: "flex",
          minHeight: "100vh",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          padding: 24,
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          textAlign: "center",
          color: "#161616",
          background: "#f2f7f7",
        }}
      >
        <p
          style={{
            margin: 0,
            padding: "4px 12px",
            borderRadius: 999,
            background: "rgba(19,38,42,0.07)",
            color: "#4a5f64",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          Error
        </p>
        <h1 style={{ margin: 0, fontSize: 36, fontWeight: 600, letterSpacing: "-0.03em" }}>Something went wrong</h1>
        <p style={{ margin: 0, maxWidth: 420, color: "#4a5f64", fontSize: 16 }}>
          An unexpected error got in the way. Try again, and if it keeps happening, tell us what you were doing.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            marginTop: 8,
            padding: "11px 24px",
            borderRadius: 8,
            border: 0,
            background: "#0a0a0a",
            color: "#f8fafc",
            fontSize: 16,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
