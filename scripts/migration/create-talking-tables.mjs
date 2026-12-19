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
create table if not exists chats (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references applicants(account_id) on delete cascade,
  employer_id uuid not null references employers(account_id) on delete cascade,
  company_id uuid references companies(id) on delete set null,
  job_id uuid references jobs(id) on delete set null,
  last_message text,
  last_message_at timestamptz,
  unread_applicant integer not null default 0,
  unread_employer integer not null default 0,
  old_firebase_id text unique,
  created_at timestamptz not null default now()
);

create table if not exists chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references chats(id) on delete cascade,
  sender_account_id uuid references accounts(id) on delete set null,
  sender_side text not null check (sender_side in ('applicant','employer')),
  body text,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  old_firebase_id text unique
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_account_id uuid not null references accounts(id) on delete cascade,
  recipient_side text not null check (recipient_side in ('applicant','employer','admin')),
  type text,
  title text,
  body text,
  link text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  old_firebase_id text unique
);

create table if not exists help_requests (
  id uuid primary key default gen_random_uuid(),
  side text not null check (side in ('applicant','employer')),
  kind text not null default 'query' check (kind in ('query','feedback','meeting_request')),
  sent_by_account_id uuid references accounts(id) on delete set null,
  company_id uuid references companies(id) on delete set null,
  subject text,
  message text,
  rating integer,
  preferred_time timestamptz,
  meeting_link text,
  status text not null default 'new' check (status in ('new','in_progress','resolved')),
  assigned_admin_id uuid references admin_team(account_id) on delete set null,
  old_firebase_id text unique,
  old_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists help_request_replies (
  id uuid primary key default gen_random_uuid(),
  help_request_id uuid not null references help_requests(id) on delete cascade,
  written_by_account_id uuid references accounts(id) on delete set null,
  written_by_side text not null check (written_by_side in ('admin','applicant','employer')),
  body text,
  created_at timestamptz not null default now(),
  old_firebase_id text unique
);

create index if not exists notifications_recipient_idx on notifications (recipient_account_id, is_read, created_at desc);
create index if not exists chat_messages_chat_idx on chat_messages (chat_id, created_at);
`;

await client.connect();
await client.query(sql);

const r = await client.query(`
  select table_name, count(*) as columns
  from information_schema.columns
  where table_name in ('chats','chat_messages','notifications','help_requests','help_request_replies')
  group by table_name order by table_name
`);
console.table(r.rows);
await client.end();
console.log("talking tables are ready");