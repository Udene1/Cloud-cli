# CloudCLI API Keys

API keys are generated from the authenticated CloudCLI dashboard at **API Keys**. A key is a protocol-neutral credential: the same key can authenticate to the MCP endpoint and the agent-facing HTTP API.

## Setup

Configure `DATABASE_URL` in the CloudCLI Vercel project with a Neon-compatible PostgreSQL connection string. The application creates its `cloudcli_api_keys` table and index on first use. Keep the connection string encrypted and do not expose it to the browser or sandbox.

The current single-owner login remains unchanged. Dashboard key-management routes require the owner session cookie.

## Generate a key

1. Sign in to CloudCLI.
2. Open **API Keys** in the dashboard.
3. Enter a label such as `Doer` and choose **Generate API key**.
4. Copy the full key immediately. It is displayed only once.
5. Store it in the trusted client's server-side credential store as a Bearer token.

CloudCLI stores only a SHA-256 hash, a short display prefix, the label, and timestamps. It does not store the original secret. Keys can be revoked from the dashboard. A maximum of 20 keys is allowed.

## MCP

Endpoint: `https://<cloudcli-domain>/api/mcp`

Header: `Authorization: Bearer <API_KEY>`

## Agent-facing HTTP API

Endpoint: `https://<cloudcli-domain>/api/agent`

Header: `Authorization: Bearer <API_KEY>`

- `GET /api/agent` — capabilities.
- `GET /api/agent?action=workspace.list&path=.` — list workspace entries.
- `GET /api/agent?action=workspace.read&path=README.md` — read a text file.
- `POST /api/agent` with JSON `{"action":"workspace.write","path":"notes.txt","content":"Hello"}` — write a text file.
- `POST /api/agent` with JSON `{"action":"terminal.execute","command":"pwd"}` — run a shell command.

The API key grants owner-level workspace access, including command execution. Treat it as a high-privilege secret. Revoke it if exposed. The sandbox must be available for workspace and terminal operations.

## Migration note

The MCP route continues to accept the legacy `CLOUDCLI_MCP_TOKEN` for backward compatibility while API keys are introduced. Once integrations have moved to dashboard-generated keys, the legacy environment variable can be removed.
