-- The letters that visitors send from the portfolio. Only the portfolio-letter function can read or
-- write them, because row-level security is on and there are no policies.
create table public.portfolio_letters (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null,
  contact text not null,
  message text not null,
  skills text not null default '',
  -- Tells letters from the same visitor apart, without storing the address itself
  sender_hash text not null
);

alter table public.portfolio_letters enable row level security;
revoke all on public.portfolio_letters from anon, authenticated;
grant select, insert on public.portfolio_letters to service_role;

create index portfolio_letters_created_at on public.portfolio_letters (created_at);
