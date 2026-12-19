import pg from "pg";

const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});

const sql = `
create table if not exists admin_team (
  account_id uuid primary key references accounts(id) on delete cascade,
  display_name text,
  department text,
  roles text[] not null default '{}',
  status text not null default 'active',
  old_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`;

await client.connect();
await client.query(sql);

const cols = await client.query(
    "select column_name, data_type from information_schema.columns where table_name = 'admin_team' order by ordinal_position"
);
console.table(cols.rows);
await client.end();
console.log("admin_team table is ready");