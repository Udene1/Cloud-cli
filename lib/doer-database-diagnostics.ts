import { neon } from "@neondatabase/serverless";

/**
 * Fixed, read-only diagnostics for the Doer production database.
 *
 * This deliberately does not accept SQL from callers. Configure
 * DOER_DATABASE_READONLY_URL with a dedicated PostgreSQL role that has
 * SELECT-only access to the Doer schema. Never point this at an owner URL.
 */
type DiagnosticsRow = Record<string, unknown>;
type DiagnosticsSql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<DiagnosticsRow[]>;

type DiagnosticsOptions = {
  connectionString?: string;
  createSql?: (connectionString: string) => DiagnosticsSql;
};

export async function inspectDoerDatabase(options: DiagnosticsOptions = {}) {
  const connectionString = options.connectionString ?? process.env.DOER_DATABASE_READONLY_URL;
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

  try {
    const sql: DiagnosticsSql = options.createSql
      ? options.createSql(connectionString)
      : neon(connectionString) as unknown as DiagnosticsSql;
    const migrationRows = await sql`SELECT to_regclass('public."_prisma_migrations"') AS migration_table`;
    const migrationTable = migrationRows[0]?.migration_table ?? null;
    const tableRows = await sql`
      SELECT tablename
      FROM pg_catalog.pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
      LIMIT 201
    `;

    let migrations: Array<Record<string, unknown>> = [];
    let migrationsTruncated = false;
    if (migrationTable) {
      const rows = await sql`
        SELECT migration_name, finished_at, rolled_back_at, applied_steps_count
        FROM public."_prisma_migrations"
        ORDER BY started_at DESC
        LIMIT 101
      `;
      migrations = rows.slice(0, 100).map((row) => ({
        migrationName: row.migration_name,
        finishedAt: row.finished_at,
        rolledBackAt: row.rolled_back_at,
        appliedStepsCount: row.applied_steps_count
      }));
      migrationsTruncated = rows.length > 100;
    }

    return {
      configured: true,
      host,
      migrationTablePresent: Boolean(migrationTable),
      tables: tableRows.slice(0, 200).map((row) => row.tablename),
      tablesTruncated: tableRows.length > 200,
      migrations,
      migrationsTruncated
    };
  } catch {
    // Do not forward driver/server error text: it may contain SQL or connection details.
    return {
      configured: true,
      host,
      code: "DATABASE_DIAGNOSTICS_QUERY_FAILED",
      message: "The read-only database connection was reached but the fixed diagnostics query failed. Check role grants and database availability."
    };
  }
}
