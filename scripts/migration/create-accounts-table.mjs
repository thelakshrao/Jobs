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
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  firebase_uid text not null unique,
  email text,
  phone text,
  phone_country_code text,
  account_type text not null check (account_type in ('applicant','employer','admin')),
  status text not null default 'active',
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
`;

await client.connect();
await client.query(sql);

const cols = await client.query(
    "select column_name, data_type from information_schema.columns where table_name = 'accounts' order by ordinal_position"
);
console.table(cols.rows);
await client.end();
console.log("accounts table is ready");