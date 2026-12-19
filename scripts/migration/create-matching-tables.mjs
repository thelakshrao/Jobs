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
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists roles (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete cascade,
  name text not null,
  keywords text[] not null default '{}',
  suggested_skills text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category_id, name)
);

create table if not exists applicant_interests (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references applicants(account_id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  role_id uuid references roles(id) on delete cascade,
  country text,
  city text,
  created_at timestamptz not null default now()
);

create table if not exists country_rules (
  id uuid primary key default gen_random_uuid(),
  country text not null,
  category_id uuid not null references categories(id) on delete cascade,
  role_id uuid references roles(id) on delete cascade,
  certificate_name text not null,
  requirement text not null check (requirement in ('required','optional','hidden')),
  required_by text check (required_by in ('law','employer')),
  created_at timestamptz not null default now()
);

create table if not exists profile_entries (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references applicants(account_id) on delete cascade,
  entry_type text not null,
  title text,
  organization text,
  start_date date,
  end_date date,
  details text,
  document_url text,
  created_at timestamptz not null default now()
);

alter table jobs drop constraint if exists jobs_category_fk;
alter table jobs drop constraint if exists jobs_role_fk;
alter table jobs add constraint jobs_category_fk foreign key (category_id) references categories(id) on delete set null;
alter table jobs add constraint jobs_role_fk foreign key (role_id) references roles(id) on delete set null;

create index if not exists applicant_interests_applicant_idx on applicant_interests (applicant_id);
create index if not exists roles_category_idx on roles (category_id);
create index if not exists jobs_category_role_idx on jobs (category_id, role_id);
`;

await client.connect();
await client.query(sql);

const r = await client.query(`
  select table_name, count(*) as columns
  from information_schema.columns
  where table_schema = 'public'
  group by table_name order by table_name
`);
console.table(r.rows);
await client.end();
console.log("matching tables are ready");