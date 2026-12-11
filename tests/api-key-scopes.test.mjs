import test from "node:test";
import assert from "node:assert/strict";
import { isApiKeyScope, scopeAllows } from "../lib/api-key-scopes.ts";

test("accepts only supported API key scopes", () => {
  assert.equal(isApiKeyScope("mcp"), true);
  assert.equal(isApiKeyScope("agent"), true);
  assert.equal(isApiKeyScope("full"), true);
  assert.equal(isApiKeyScope("admin"), false);
  assert.equal(isApiKeyScope(null), false);
});

test("MCP-only and Agent-API-only keys cannot cross protocol boundaries", () => {
  assert.equal(scopeAllows("mcp", "mcp"), true);
  assert.equal(scopeAllows("mcp", "agent"), false);
  assert.equal(scopeAllows("agent", "agent"), true);
  assert.equal(scopeAllows("agent", "mcp"), false);
  assert.equal(scopeAllows("full", "mcp"), true);
  assert.equal(scopeAllows("full", "agent"), true);
});
