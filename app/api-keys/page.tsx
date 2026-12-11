"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

type ApiKey = { id: string; name: string; key_prefix: string; scope: "mcp" | "agent" | "full"; created_at: string; last_used_at: string | null; revoked_at: string | null };
type CreatedKey = { id: string; name: string; key: string; prefix: string; scope: "mcp" | "agent" | "full" };

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"mcp" | "agent" | "full">("mcp");
  const [created, setCreated] = useState<CreatedKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function load() {
    setLoading(true);
    const response = await fetch("/api/settings/api-keys", { cache: "no-store" });
    const data = await response.json();
    if (response.status === 401) { window.location.href = "/"; return; }
    if (!response.ok) setError(data.error || "Could not load API keys.");
    else setKeys(data.keys || []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function generate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/settings/api-keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, scope }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate API key.");
      setCreated(data);
      setName("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not generate API key."); }
    finally { setSaving(false); }
  }
  async function revoke(id: string) {
    if (!window.confirm("Revoke this API key? Any integration using it will stop working.")) return;
    const response = await fetch("/api/settings/api-keys", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const data = await response.json();
    if (!response.ok) setError(data.error || "Could not revoke API key.");
    else await load();
  }
  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }
  const date = (value: string | null) => value ? new Date(value).toLocaleString() : "Never";

  return <main className="api-page">
    <header><Link href="/">← Back to workspace</Link><span>CloudCLI / Settings</span></header>
    <section className="api-card">
      <p className="eyebrow">ACCESS MANAGEMENT</p>
      <h1>API Keys</h1>
      <p className="muted">Create credentials with access limited to the protocol an integration needs. Existing keys keep their current access.</p>
      {error && <p className="api-error">{error}</p>}
      {created && <div className="key-reveal"><b>Copy your new API key now</b><p>This is the only time the full key will be shown. Store it securely.</p><small>Access: {created.scope === "mcp" ? "MCP only" : created.scope === "agent" ? "Agent API only" : "Full access"}</small><code>{created.key}</code><button onClick={() => void copy(created.key)}>{copied ? "Copied" : "Copy API key"}</button><button className="text-button" onClick={() => setCreated(null)}>I've saved it</button></div>}
      <form className="key-form" onSubmit={generate}><label htmlFor="key-name">Key label</label><div><input id="key-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Doer" required/><select aria-label="API key access" value={scope} onChange={(e) => setScope(e.target.value as "mcp" | "agent" | "full")}><option value="mcp">MCP only (recommended for Doer)</option><option value="agent">Agent API only</option><option value="full">Full access (both APIs)</option></select><button disabled={saving || !name.trim()}>{saving ? "Generating…" : "Generate API key"}</button></div></form>
      <div className="key-list-head"><h2>Your API keys</h2><span>{keys.filter((key) => !key.revoked_at).length} active</span></div>
      {loading ? <p className="muted">Loading keys…</p> : keys.length === 0 ? <p className="empty">No API keys yet. Generate one to connect an agent.</p> : <div className="key-list">{keys.map((key) => <article key={key.id}><div><b>{key.name}</b><code>{key.key_prefix}••••••••</code><small>{key.scope === "mcp" ? "MCP only" : key.scope === "agent" ? "Agent API only" : "Full access"} · Created {date(key.created_at)} · Last used {date(key.last_used_at)}</small></div>{key.revoked_at ? <span className="revoked">Revoked</span> : <button className="revoke" onClick={() => void revoke(key.id)}>Revoke</button>}</article>)}</div>}
      <div className="api-warning"><b>Keep your keys private.</b> MCP keys can invoke the MCP tool catalogue, including shell execution. Doer adds its own per-capability grants and approval checks, but the key itself is still privileged. Choose MCP only for Doer so it cannot call the separate Agent HTTP API.</div>
    </section>
    <style jsx>{`
      .api-page{min-height:100vh;background:#0b1020;color:#edf2ff;padding:28px max(20px,calc((100vw - 920px)/2));font-family:Arial,sans-serif}
      header{display:flex;justify-content:space-between;gap:12px;color:#9aa8c2;font-size:13px;margin-bottom:42px}header a{color:#b7c8f4;text-decoration:none}
      .api-card{max-width:760px;margin:auto;background:#111a2e;border:1px solid #26334d;border-radius:18px;padding:32px}
      .eyebrow{font-size:11px;letter-spacing:2px;color:#8ca4d4}h1{font-size:34px;margin:8px 0}h2{font-size:18px}.muted,.empty{color:#9baac4;line-height:1.6}
      .key-form{margin:28px 0}.key-form label{display:block;font-size:13px;margin-bottom:8px}.key-form div{display:flex;gap:10px;flex-wrap:wrap}.key-form input{flex:1;min-width:160px;background:#0b1020;border:1px solid #34435f;border-radius:8px;padding:12px;color:white}.key-form select{background:#0b1020;border:1px solid #34435f;border-radius:8px;padding:12px;color:white;max-width:100%}.key-form button,.key-reveal button{background:#8eb4ff;color:#071126;border:0;border-radius:8px;padding:12px 16px;font-weight:700;cursor:pointer}.key-form button:disabled{opacity:.5}
      .key-list-head{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #26334d;padding-top:16px}.key-list-head span{color:#9baac4;font-size:13px}
      .key-list article{display:flex;justify-content:space-between;align-items:center;gap:12px;border-top:1px solid #26334d;padding:16px 0}.key-list article div{display:grid;gap:6px}.key-list code,.key-reveal code{font-family:monospace;color:#c5d8ff;overflow-wrap:anywhere}.key-list small{color:#8998b3}.revoke{background:transparent;border:1px solid #8d5260;color:#ffb7c3;border-radius:7px;padding:8px 12px}.revoked{color:#ffb7c3;font-size:12px}
      .key-reveal{display:grid;gap:10px;padding:16px;background:#142944;border:1px solid #416b9d;border-radius:10px;margin:20px 0}.key-reveal p{margin:0;color:#b7c8df;font-size:13px}.key-reveal code{padding:12px;background:#081322;border-radius:7px}.key-reveal button{justify-self:start}.key-reveal .text-button{background:transparent;color:#c5d8ff;padding:4px}
      .api-warning{margin-top:26px;padding:14px;background:#241e1d;border:1px solid #59413a;border-radius:8px;color:#e5c5b5;font-size:13px;line-height:1.6}.api-error{background:#49222a;color:#ffc4ce;padding:12px;border-radius:8px}
      @media(max-width:600px){.api-card{padding:20px}.key-form div{flex-direction:column}.key-form input,.key-form select,.key-form button{width:100%}header{margin-bottom:24px}}
    `}</style>
  </main>;
}
