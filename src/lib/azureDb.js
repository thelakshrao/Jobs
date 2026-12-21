import pg from "pg";

// One shared connection pool, reused across requests and hot reloads.
const g = globalThis;

export const pool =
  g.__azurePgPool ??
  (g.__azurePgPool = new pg.Pool({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
  }));

export const query = (text, params) => pool.query(text, params);
