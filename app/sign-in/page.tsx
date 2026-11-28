"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signInWithGoogle() {
    setBusy(true);
    setError("");
    try {
      await authClient.signIn.social({ provider: "google", callbackURL: "/" });
    } catch {
      setError("Unable to start Google sign-in. CloudCLI identity may not be configured yet.");
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#09090b", color: "#fafafa", fontFamily: "system-ui, sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 420, border: "1px solid #27272a", borderRadius: 18, padding: 28, background: "#111113" }}>
        <div style={{ fontSize: 12, letterSpacing: 2, color: "#a1a1aa", marginBottom: 18 }}>CLOUDCLI</div>
        <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>Your workspace starts here.</h1>
        <p style={{ color: "#a1a1aa", lineHeight: 1.6, marginBottom: 28 }}>Sign in to create and access your personal CloudCLI environment.</p>
        <button onClick={signInWithGoogle} disabled={busy} style={{ width: "100%", borderRadius: 10, padding: "13px 16px", border: "1px solid #3f3f46", background: "#fafafa", color: "#18181b", fontWeight: 600, cursor: busy ? "wait" : "pointer" }}>
          {busy ? "Redirecting…" : "Continue with Google"}
        </button>
        {error && <p role="alert" style={{ color: "#fca5a5", fontSize: 13, marginTop: 16 }}>{error}</p>}
        <p style={{ color: "#71717a", fontSize: 12, lineHeight: 1.5, marginTop: 24 }}>CloudCLI will ask you to approve access before connecting an AI client.</p>
      </section>
    </main>
  );
}
