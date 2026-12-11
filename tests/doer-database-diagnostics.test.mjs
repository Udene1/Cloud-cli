import test from "node:test";
import assert from "node:assert/strict";
import { inspectDoerDatabase } from "../lib/doer-database-diagnostics.ts";

test("does not fall back to a general DATABASE_URL", async () => {
  const previous = process.env.DOER_DATABASE_READONLY_URL;
  delete process.env.DOER_DATABASE_READONLY_URL;
  let called = false;
  try {
    const result = await inspectDoerDatabase({
      createSql: () => { called = true; throw new Error("must not connect"); }
    });
    assert.equal(result.configured, false);
    assert.equal(result.code, "DOER_DATABASE_READONLY_URL_NOT_CONFIGURED");
    assert.equal(called, false);
  } finally {
    if (previous === undefined) delete process.env.DOER_DATABASE_READONLY_URL;
    else process.env.DOER_DATABASE_READONLY_URL = previous;
  }
});

test("rejects non-PostgreSQL database URLs before connecting", async () => {
  let called = false;
  const result = await inspectDoerDatabase({
    connectionString: "mysql://user:password@db.example.test/app",
    createSql: () => { called = true; throw new Error("must not connect"); }
  });
  assert.equal(result.configured, false);
  assert.equal(result.code, "INVALID_DATABASE_CONFIGURATION");
  assert.equal(called, false);
});

test("runs fixed diagnostics and accurately flags truncated results", async () => {
  const statements = [];
  const fakeSql = async (strings, ...values) => {
    const statement = strings.join("?");
    statements.push({ statement, values });
    if (statement.includes("to_regclass")) return [{ migration_table: "_prisma_migrations" }];
    if (statement.includes("pg_catalog.pg_tables")) {
      return Array.from({ length: 201 }, (_, i) => ({ tablename: "table_" + i }));
    }
    if (statement.includes("migration_name")) {
      return Array.from({ length: 101 }, (_, i) => ({
        migration_name: "migration_" + i,
        finished_at: null,
        rolled_back_at: null,
        applied_steps_count: 1
      }));
    }
    throw new Error("Unexpected SQL statement");
  };
  const result = await inspectDoerDatabase({
    connectionString: "postgresql://reader:secret@db.example.test/app",
    createSql: () => fakeSql
  });
  assert.equal(result.configured, true);
  assert.equal(result.host, "db.example.test");
  assert.equal(result.migrationTablePresent, true);
  assert.equal(result.tables.length, 200);
  assert.equal(result.tablesTruncated, true);
  assert.equal(result.migrations.length, 100);
  assert.equal(result.migrationsTruncated, true);
  assert.equal(statements.length, 3);
  assert.ok(statements.every(({ statement }) => !statement.includes("DROP ") && !statement.includes("INSERT ")));
  assert.doesNotMatch(JSON.stringify(result), /reader|secret|postgresql:\/\//);
});

test("does not expose database driver errors", async () => {
  const result = await inspectDoerDatabase({
    connectionString: "postgresql://reader:secret@db.example.test/app",
    createSql: () => async () => { throw new Error("password=secret connection string leaked"); }
  });
  assert.equal(result.code, "DATABASE_DIAGNOSTICS_QUERY_FAILED");
  assert.doesNotMatch(JSON.stringify(result), /secret|password|connection string leaked/);
});
