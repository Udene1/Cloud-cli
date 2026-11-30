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

## Current execution boundary

Doer currently executes remote MCP tools only when the provider explicitly marks them read-only. CloudCLI's annotations intentionally distinguish:

- Read-only: workspace listing and file reading; GitHub connection status, repository listing/status, and pull-request listing.
- Write or execution: file writes, directory creation, shell commands, repository cloning, branch changes, pulls, commits, pushes, and pull-request creation.

Do not mark shell or write tools as read-only to bypass Doer's policy. With the current Doer execution boundary, discovery and read-only inspection can be connected and tested, but CloudCLI shell and mutation tools will remain unavailable through Doer until Doer adds a properly approval-gated remote-write executor. CloudCLI itself continues to expose those tools to explicitly trusted MCP clients.

## Compute dependency

Tool discovery does not need to start the sandbox. Calling workspace or GitHub tools does. If Vercel Sandbox capacity is unavailable or its snapshot-storage quota is exhausted, the connection can still be registered and discovered, but actual workspace operations will fail until compute capacity is available again.

## Safe connection test

1. Initialize the remote MCP connection.
2. List tools and verify the server name is `cloudcli`.
3. Call `workspace_list` and `github_connection` only after sandbox capacity is available.
4. Do not test `terminal_execute`, file writes, commits, pushes, or other mutation tools through Doer while its remote-write executor is unavailable.
