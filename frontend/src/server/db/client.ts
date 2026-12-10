import "server-only";

import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { serverEnv } from "../env";

import * as schema from "./schema";

// Embedded PostgreSQL (PGlite) for local development, the hackathon demo and
// tests. Production needs a managed PostgreSQL; switching is a driver change,
// not a schema change (docs/decisions/0002-persistence.md).

export type Db = PgliteDatabase<typeof schema>;

const MIGRATIONS = resolve(/*turbopackIgnore: true*/ process.cwd(), "drizzle");

/** Open a database at `dataDir` (or in memory) and apply pending migrations. */
export async function openDatabase(dataDir?: string): Promise<Db> {
  // PGlite creates its own directory but not missing parents (.data/).
  if (dataDir !== undefined) mkdirSync(dataDir, { recursive: true });
  const db = drizzle({ client: new PGlite(dataDir), schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db;
}

const globalDb = globalThis as typeof globalThis & { cobroDb?: Promise<Db> };

/** The process-wide database (one PGlite instance per server process). */
export function database(): Promise<Db> {
  globalDb.cobroDb ??= openDatabase(resolve(/*turbopackIgnore: true*/ serverEnv().COBRO_DATA_DIR));
  return globalDb.cobroDb;
}
