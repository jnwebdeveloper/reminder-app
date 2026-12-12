import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { requireEnv } from "@/lib/env";
import * as schema from "./schema";

let _db: NeonHttpDatabase<typeof schema> | null = null;

/**
 * Lazily creates the Drizzle client (HTTP driver: one stateless HTTPS request
 * per query, ideal for serverless). Lazy so `next build` works without env vars.
 */
export function getDb() {
  if (!_db) {
    const sql = neon(requireEnv("DATABASE_URL"));
    _db = drizzle({ client: sql, schema });
  }
  return _db;
}

export { schema };
