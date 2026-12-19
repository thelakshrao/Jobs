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
create table if not exists applicants (
  account_id uuid primary key references accounts(id) on delete cascade,
  full_name text,
  first_name text,
  last_name text,
  headline text,
  bio text,
  city text,
  state text,
  country text,
  location text,
  skills text[] not null default '{}',
  github_url text,
  linkedin_url text,
  twitter_url text,
  portfolio_url text,
  resume_url text,
  photo_url text,
  slug text unique,
  profile_type text,
  onboarding_status text,
  old_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`;

await client.connect();
await client.query(sql);

const cols = await client.query(
    "select column_name, data_type from information_schema.columns where table_name = 'applicants' order by ordinal_position"
);
console.table(cols.rows);
await client.end();
console.log("applicants table is ready");