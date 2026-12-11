import { createHash, randomBytes, randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { isApiKeyScope, type ApiKeyScope } from "@/lib/api-key-scopes";

const KEY_PREFIX = "cc_live_";
let schemaReady: Promise<void> | undefined;

function sqlClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("API key storage is not configured. Add DATABASE_URL to the CloudCLI Vercel project.");
  return neon(url);
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = sqlClient();
      await sql`CREATE TABLE IF NOT EXISTS cloudcli_api_keys (
        id text PRIMARY KEY,
        name text NOT NULL,
        key_hash text NOT NULL UNIQUE,
        key_prefix text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        last_used_at timestamptz,
        revoked_at timestamptz
      )`;
      await sql`ALTER TABLE cloudcli_api_keys ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'full'`;
      await sql`CREATE INDEX IF NOT EXISTS cloudcli_api_keys_active_idx ON cloudcli_api_keys (created_at DESC) WHERE revoked_at IS NULL`;
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function listApiKeys() {
  await ensureSchema();
  const sql = sqlClient();
  return sql`SELECT id, name, key_prefix, scope, created_at, last_used_at, revoked_at
    FROM cloudcli_api_keys ORDER BY created_at DESC LIMIT 50`;
}

export async function createApiKey(name: string, scope: ApiKeyScope = "mcp") {
  if (!isApiKeyScope(scope)) throw new Error("Invalid API key scope.");
  await ensureSchema();
  const sql = sqlClient();
  const id = randomUUID();
  const secret = KEY_PREFIX + randomBytes(32).toString("base64url");
  const prefix = secret.slice(0, 16);
  await sql`INSERT INTO cloudcli_api_keys (id, name, key_hash, key_prefix, scope)
    VALUES (${id}, ${name}, ${digest(secret)}, ${prefix}, ${scope})`;
  return { id, name, key: secret, prefix, scope, createdAt: new Date().toISOString() };
}

export async function revokeApiKey(id: string) {
  await ensureSchema();
  const sql = sqlClient();
  const rows = await sql`UPDATE cloudcli_api_keys SET revoked_at = now()
    WHERE id = ${id} AND revoked_at IS NULL RETURNING id`;
  return rows.length > 0;
}

export async function validateApiKey(value: string, requiredScope?: Exclude<ApiKeyScope, "full">) {
  if (!value || value.length > 256 || !value.startsWith(KEY_PREFIX)) return false;
  try {
    await ensureSchema();
    const sql = sqlClient();
    const rows = requiredScope
      ? await sql`UPDATE cloudcli_api_keys SET last_used_at = now()
          WHERE key_hash = ${digest(value)} AND revoked_at IS NULL
          AND (scope = ${requiredScope} OR scope = 'full') RETURNING id`
      : await sql`UPDATE cloudcli_api_keys SET last_used_at = now()
          WHERE key_hash = ${digest(value)} AND revoked_at IS NULL RETURNING id`;
    return rows.length === 1;
  } catch {
    return false;
  }
}

