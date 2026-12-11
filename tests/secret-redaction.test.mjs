import test from "node:test";
import assert from "node:assert/strict";
import { redactSensitiveText } from "../lib/secret-redaction.ts";

test("redacts common provider tokens", () => {
  const input = [
    "ghp_123456789012345678901234567890123456",
    "github_pat_12345678901234567890_abcdefgh",
    "xoxb-1234567890-abcdefghij",
    "sk_live_12345678901234567890",
    "AIza123456789012345678901234567890123",
    "AKIA1234567890ABCDEF"
  ].join("\n");
  const output = redactSensitiveText(input);
  assert.equal((output.match(/\[REDACTED\]/g) || []).length, 6);
  assert.doesNotMatch(output, /ghp_|github_pat_|xoxb-|sk_live_|AIza|AKIA/);
});

test("redacts bearer tokens, database URLs and JWTs", () => {
  const input = [
    "Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345",
    "postgresql://reader:very-secret-password@db.example.test/app",
    "eyJabcdefghijk.abcdefghijk.abcdefghijk"
  ].join("\n");
  const output = redactSensitiveText(input);
  assert.doesNotMatch(output, /abcdefghijklmnopqrstuvwxyz012345|very-secret-password|eyJabcdefghijk/);
  assert.match(output, /\[REDACTED\]/);
});

test("redacts secret-like environment assignments while preserving labels", () => {
  const output = redactSensitiveText("DATABASE_PASSWORD=super-secret\nAPI_KEY: \"private-value\"");
  assert.match(output, /DATABASE_PASSWORD=\[REDACTED\]/);
  assert.match(output, /API_KEY: \[REDACTED\]/);
  assert.doesNotMatch(output, /super-secret|private-value/);
});

test("redacts CloudCLI, Doer database and AWS environment variable names", () => {
  const output = redactSensitiveText([
    "CLOUDCLI_MCP_TOKEN=cloudcli-secret",
    "DOER_DATABASE_READONLY_URL=postgresql://reader:secret@db.example.test/app",
    "AWS_SECRET_ACCESS_KEY=aws-secret"
  ].join("\n"));
  assert.doesNotMatch(output, /cloudcli-secret|reader:secret|aws-secret/);
  assert.equal((output.match(/\[REDACTED\]/g) || []).length, 3);
});

test("leaves ordinary command output unchanged", () => {
  const value = "tests passed\nbranch: feature/read-only-diagnostics\n";
  assert.equal(redactSensitiveText(value), value);
});
