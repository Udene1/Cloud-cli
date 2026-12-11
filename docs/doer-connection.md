# Connecting CloudCLI to Doer

CloudCLI is a private, single-owner execution workspace. Doer connects to it as an external remote MCP client; CloudCLI does not depend on Doer and does not host Doer's orchestration.

## CloudCLI configuration

1. Deploy this CloudCLI branch to the intended Vercel project.
2. Open **API Keys** in the CloudCLI dashboard and generate a key labelled `Doer`. Copy it once and store it in Doer as the connection bearer credential.
3. Keep the token out of source files, terminal output, logs, and model prompts. Anyone holding it has owner-level access to the CloudCLI sandbox.
4. The remote MCP endpoint is:
   `https://<your-cloudcli-host>/api/mcp`
5. The endpoint accepts HTTPS POST requests with JSON-RPC and:
   `Authorization: Bearer <API_KEY>`

The MCP route supports initialization, tool discovery, tool calls, notifications, and stateless Streamable HTTP responses. The same dashboard-generated API key also authenticates the agent-facing HTTP API at `/api/agent`.

## Doer connection settings

Register a remote MCP connection in Doer using:

- Connection kind: `MCP`
- Endpoint URL: the CloudCLI endpoint above
- Provider credential: store the CloudCLI token as the connection's bearer/access token (not in the endpoint URL)
- Host trust: Doer's operator must allowlist the exact CloudCLI hostname for MCP discovery; read execution additionally requires that hostname in its read-only trust list.

Doer injects the stored bearer credential server-side. The API key must never be returned to an AI client or placed in a tool argument.

## Execution and approval boundary

Doer classifies remote MCP tools from the live provider catalogue:

- Tools explicitly marked read-only are registered as READ capabilities.
- Tools without a read-only annotation, including file writes, shell commands and Git mutations, are registered as WRITE / HIGH risk and require approval.
- Doer supports remote MCP WRITE execution through its exact-payload approval flow. The approved action is rechecked against the live tool catalogue, connection grant, capability schema and approval digest immediately before invocation.
- Never mark shell or mutation tools read-only to bypass policy.

CloudCLI's `terminal_execute`, `workspace_write`, repository mutation and Git publishing tools can therefore be used through Doer only after an OWNER has approved the exact action payload and the calling AI client has a WRITE grant for that capability. Start with read-only tools and grant WRITE only when a real task requires it.

### Doer database diagnostics

CloudCLI provides a separate `doer_database_diagnostics` read-only MCP tool. It executes a fixed set of schema and Prisma migration-history queries on the CloudCLI server; callers cannot submit SQL. It returns only the database hostname, public table names, whether `public._prisma_migrations` exists, and bounded migration status metadata. It does not return credentials, row contents, or arbitrary query results.

To enable it, configure `DOER_DATABASE_READONLY_URL` as an encrypted CloudCLI Vercel Production environment variable. It must belong to a dedicated PostgreSQL role with SELECT-only access to the Doer database. Do not reuse Doer's owner connection string or expose the credential to the sandbox. Until this variable is configured, the tool returns a safe `DOER_DATABASE_READONLY_URL_NOT_CONFIGURED` response.

## Compute dependency

Tool discovery does not need to start the sandbox. Calling workspace or GitHub tools does. If Vercel Sandbox capacity is unavailable or its snapshot-storage quota is exhausted, the connection can still be registered and discovered, but actual workspace operations will fail until compute capacity is available again.

## Safe connection test

1. Initialize the remote MCP connection.
2. List tools and verify the server name is `cloudcli`.
3. Call `workspace_list` and `github_connection` only after sandbox capacity is available.
4. Do not test `terminal_execute`, file writes, commits, pushes, or other mutation tools through Doer while its remote-write executor is unavailable.
