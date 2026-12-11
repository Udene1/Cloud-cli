# Connecting CloudCLI to Doer

CloudCLI is a private, single-owner execution workspace. Doer connects to it as an external remote MCP client; CloudCLI does not depend on Doer and does not host Doer's orchestration.

## CloudCLI configuration

1. Deploy this CloudCLI branch to the intended Vercel project.
2. Open **API Keys** in the CloudCLI dashboard and generate a key labelled `Doer` with **MCP only** scope. Copy it once and store it in Doer as the connection bearer credential.
3. Keep the token out of source files, terminal output, logs, and model prompts. Anyone holding it can invoke CloudCLI MCP tools, including shell and Git operations. The MCP-only scope prevents direct access to the separate Agent HTTP API, but the credential remains privileged.
4. The remote MCP endpoint is:
   `https://<your-cloudcli-host>/api/mcp`
5. The endpoint accepts HTTPS POST requests with JSON-RPC and:
   `Authorization: Bearer <API_KEY>`

The MCP route supports initialization, tool discovery, tool calls, notifications, and stateless Streamable HTTP responses. The Doer key must be **MCP only** and is rejected by `/api/agent`. Only Agent API or Full keys can authenticate to the separate agent-facing HTTP API.

## Doer connection settings

Register a remote MCP connection in Doer using:

- Connection kind: `MCP`
- Endpoint URL: the CloudCLI endpoint above
- Provider credential: store the CloudCLI token as the connection's bearer/access token (not in the endpoint URL)
- Host trust: Doer's outbound transport validates public DNS and pins the HTTPS socket to a validated address; no separate hostname trust-list entry is required.

Doer injects the stored bearer credential server-side. The API key must never be returned to an AI client or placed in a tool argument.

## Execution and approval boundary

Doer classifies remote MCP tools from the live provider catalogue:

- Tools explicitly marked read-only are registered as READ capabilities.
- Tools without a read-only annotation, including file writes, shell commands and Git mutations, are registered as WRITE / HIGH risk and require approval.
- Doer supports remote MCP WRITE execution through its exact-payload approval flow. The approved action is rechecked against the live tool catalogue, connection grant, capability schema and approval digest immediately before invocation.
- Never mark shell or mutation tools read-only to bypass policy.

CloudCLI's `terminal_execute`, `workspace_write`, repository mutation and Git publishing tools can therefore be used through Doer only after an OWNER has approved the exact action payload and the calling AI client has a WRITE grant for that capability. Start with read-only tools and grant WRITE only when a real task requires it.

## Doer database diagnostics

CloudCLI provides a separate `doer_database_diagnostics` read-only MCP tool. It executes a fixed set of schema and Prisma migration-history queries on the CloudCLI server; callers cannot submit SQL. It returns only the database hostname, up to 200 public table names, whether `public._prisma_migrations` exists, and up to 100 recent migration status rows. Truncation flags indicate when either limit is reached. Driver error text is not returned, preventing connection details or SQL diagnostics from leaking through tool output.

To enable it, configure `DOER_DATABASE_READONLY_URL` as an encrypted CloudCLI Vercel Production environment variable. It must belong to a dedicated PostgreSQL role with SELECT-only access to the Doer database and the required PostgreSQL catalogue metadata. Do not reuse Doer's owner connection string or expose the credential to the sandbox. Until this variable is configured, the tool returns a safe `DOER_DATABASE_READONLY_URL_NOT_CONFIGURED` response. If a fixed query fails, it returns `DATABASE_DIAGNOSTICS_QUERY_FAILED` without forwarding database-driver error details.

## Compute dependency

Tool discovery does not need to start the sandbox. Calling workspace or GitHub tools does. If Vercel Sandbox capacity is unavailable or its snapshot-storage quota is exhausted, the connection can still be registered and discovered, but actual workspace operations will fail until compute capacity is available again. The database diagnostics tool is server-side and does not start the sandbox.

## Safe connection test

1. Initialize the remote MCP connection.
2. List tools and verify the server name is `cloudcli`.
3. Call `doer_database_diagnostics` only after configuring its dedicated read-only database credential.
4. Call `workspace_list` and `github_connection` only after sandbox capacity is available.
5. For a mutation test, use a disposable branch/workspace file and invoke it through Doer's approval proposal → OWNER approval → approved execution path. Never test shell or Git mutation using a READ-only client.


## MCP output secret redaction

All CloudCLI MCP tool results pass through a shared redaction layer before being returned to the caller. It covers common GitHub, Slack, Google, Stripe, AWS, bearer-token, JWT, PostgreSQL URL and secret-like environment assignment patterns. This is defence in depth: it does not guarantee protection against deliberately encoded or transformed secrets, so approval-gated shell execution must still be treated as privileged access.

The redaction unit tests run with Node 24's built-in test runner via `npm test`. The repository CI workflow runs typecheck, tests and production build on pull requests and pushes to `main`.


## API key scope enforcement

CloudCLI API keys now carry an explicit protocol scope: `mcp`, `agent`, or `full`. New keys default to `mcp`; the Doer integration must use this scope. The database schema adds the scope column with a backward-compatible `full` default for existing keys. The MCP endpoint accepts MCP and Full keys; the Agent HTTP API accepts Agent and Full keys. This prevents a Doer MCP credential from being reused to call the separate HTTP agent API outside Doer's execution/approval path.

The Agent HTTP API also applies the shared secret-redaction layer to file contents, terminal output and error messages, and sends responses with `Cache-Control: no-store`. Redaction remains defence in depth and does not replace access control.
