# CloudCLI API Keys

API keys are generated from the authenticated CloudCLI dashboard at **API Keys**. Each key has an explicit protocol scope.

## Setup

Configure `DATABASE_URL` in the CloudCLI Vercel project with a Neon-compatible PostgreSQL connection string. The application creates its `cloudcli_api_keys` table and adds the `scope` column on first use. Existing keys are migrated additively with `scope = 'full'` to preserve their existing behavior. Keep the connection string encrypted and do not expose it to the browser or sandbox.

The current single-owner login remains unchanged. Dashboard key-management routes require the owner session cookie.

## Generate a key

1. Sign in to CloudCLI.
2. Open **API Keys** in the dashboard.
3. Enter a label such as `Doer`.
4. Choose the narrowest scope:
   - **MCP only** — authenticates to `/api/mcp`; recommended for Doer.
   - **Agent API only** — authenticates to `/api/agent`.
   - **Full access** — authenticates to both APIs.
5. Copy the full key immediately. It is displayed only once.

New keys default to **MCP only**. Existing keys retain full access until revoked or replaced. CloudCLI stores only a SHA-256 hash, short display prefix, label, scope and timestamps. It does not store the original secret. Keys can be revoked from the dashboard. A maximum of 20 keys is allowed.

## MCP

Endpoint: `https://<cloudcli-domain>/api/mcp`

Header: `Authorization: Bearer <API_KEY>`

An MCP-only key can access the full MCP tool catalogue, including shell and Git operations. Doer must therefore continue to enforce per-capability grants and OWNER approval for writes. The MCP-only scope prevents the same key from bypassing Doer by calling the separate Agent HTTP API; it is not a read-only tool scope.

## Agent-facing HTTP API

Endpoint: `https://<cloudcli-domain>/api/agent`

Header: `Authorization: Bearer <API_KEY>`

- `GET /api/agent` — capabilities.
- `GET /api/agent?action=workspace.list&path=.` — list workspace entries.
- `GET /api/agent?action=workspace.read&path=README.md` — read a text file.
- `POST /api/agent` with JSON `{"action":"workspace.write","path":"notes.txt","content":"Hello"}` — write a text file.
- `POST /api/agent` with JSON `{"action":"terminal.execute","command":"pwd"}` — run a shell command.

Only Agent API and Full keys can call this endpoint. The API key grants workspace access, including command execution. Treat it as a high-privilege secret. Revoke it if exposed. The sandbox must be available for workspace and terminal operations.

## Backward compatibility

The MCP route continues to accept the legacy `CLOUDCLI_MCP_TOKEN` for backward compatibility. It is MCP-only and cannot authenticate to `/api/agent`. Existing database API keys receive the `full` scope during the additive schema update so existing integrations do not unexpectedly break.
