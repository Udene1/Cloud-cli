import { neon } from "@neondatabase/serverless";

/**
 * Fixed, read-only diagnostics for the Doer production database.
 *
 * This deliberately does not accept SQL from callers. Configure
 * DOER_DATABASE_READONLY_URL with a dedicated PostgreSQL role that has
 * SELECT-only access to the Doer schema. Never point this at an owner URL.
 */
export async function inspectDoerDatabase() {
  const connectionString = process.env.DOER_DATABASE_READONLY_URL;
  if (!connectionString) {
    return {
      configured: false,
      code: "DOER_DATABASE_READONLY_URL_NOT_CONFIGURED",
      message: "Configure a dedicated read-only PostgreSQL connection for Doer diagnostics."
    };
  }

  let host: string;
  try {
    const parsed = new URL(connectionString);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol) || !parsed.hostname) {
      throw new Error("Invalid PostgreSQL URL.");
    }
    host = parsed.hostname;
  } catch {
    return { configured: false, code: "INVALID_DATABASE_CONFIGURATION" };
  }

  const sql = neon(connectionString);
  const migrationRows = await sql`SELECT to_regclass('public."_prisma_migrations"') AS migration_table`;
  const migrationTable = migrationRows[0]?.migration_table ?? null;
  const tableRows = await sql`
    SELECT tablename
    FROM pg_catalog.pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;

  let migrations: Array<Record<string, unknown>> = [];
  if (migrationTable) {
    const rows = await sql`
      SELECT migration_name, finished_at, rolled_back_at, applied_steps_count
      FROM public."_prisma_migrations"
      ORDER BY started_at
    `;
    migrations = rows.map((row) => ({
      migrationName: row.migration_name,
      finishedAt: row.finished_at,
      rolledBackAt: row.rolled_back_at,
      appliedStepsCount: row.applied_steps_count
    }));
  }

  return {
    configured: true,
    host,
    migrationTablePresent: Boolean(migrationTable),
    tables: tableRows.map((row) => row.tablename),
    migrations
  };
}
