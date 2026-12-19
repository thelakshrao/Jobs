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
alter table accounts drop column if exists account_type;

create table if not exists employers (
  account_id uuid primary key references accounts(id) on delete cascade,
  first_name text,
  last_name text,
  dial_code text,
  phone text,
  bio text,
  linkedin_url text,
  github_url text,
  has_given_data_consent boolean not null default false,
  status text not null default 'active',
  is_banned boolean not null default false,
  old_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`;

await client.connect();
await client.query(sql);

for (const t of ["accounts", "employers"]) {
    const cols = await client.query(
        "select column_name, data_type from information_schema.columns where table_name = $1 order by ordinal_position",
        [t]
    );
    console.log(t);
    console.table(cols.rows);
}
await client.end();
console.log("employers table is ready");