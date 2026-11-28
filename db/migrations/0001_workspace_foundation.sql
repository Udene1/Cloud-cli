-- CloudCLI workspace isolation foundation.
-- Apply only after Better Auth's PostgreSQL schema has been created.
-- Credentials are ciphertext only; encryption/decryption belongs in the server-side vault layer.

CREATE TABLE IF NOT EXISTS cloudcli_workspaces (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL DEFAULT 'My Workspace',
  slug text NOT NULL UNIQUE,
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cloudcli_workspace_members (
  workspace_id text NOT NULL REFERENCES cloudcli_workspaces(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS cloudcli_environments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id text NOT NULL REFERENCES cloudcli_workspaces(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Default Environment',
  provider text NOT NULL DEFAULT 'vercel-sandbox',
  sandbox_id text,
  region text NOT NULL DEFAULT 'lhr1',
  status text NOT NULL DEFAULT 'provisioning' CHECK (status IN ('provisioning', 'ready', 'stopped', 'error')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);

CREATE TABLE IF NOT EXISTS cloudcli_connected_apps (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id text NOT NULL REFERENCES cloudcli_workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL,
  display_name text NOT NULL,
  credential_ciphertext text NOT NULL,
  credential_key_version text NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}',
  connected_by text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, provider, display_name)
);

CREATE TABLE IF NOT EXISTS cloudcli_api_keys (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id text NOT NULL REFERENCES cloudcli_workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT '{}',
  created_by text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cloudcli_audit_events (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id text NOT NULL REFERENCES cloudcli_workspaces(id) ON DELETE CASCADE,
  actor_user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('user', 'ai_client', 'system')),
  action text NOT NULL,
  resource_type text,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cloudcli_workspaces_owner_idx ON cloudcli_workspaces(owner_id);
CREATE INDEX IF NOT EXISTS cloudcli_members_user_idx ON cloudcli_workspace_members(user_id);
CREATE INDEX IF NOT EXISTS cloudcli_environments_workspace_idx ON cloudcli_environments(workspace_id);
CREATE INDEX IF NOT EXISTS cloudcli_apps_workspace_idx ON cloudcli_connected_apps(workspace_id);
CREATE INDEX IF NOT EXISTS cloudcli_api_keys_workspace_idx ON cloudcli_api_keys(workspace_id);
CREATE INDEX IF NOT EXISTS cloudcli_audit_workspace_created_idx ON cloudcli_audit_events(workspace_id, created_at DESC);
