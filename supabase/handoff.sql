-- Lets the installed iPhone app finish Google sign-in that completes in Safari's sheet.
-- Stores a one-time PKCE code (useless without the app's secret verifier) for up to 10 minutes.
create table if not exists public.auth_handoff (
  nonce text primary key,
  code text not null,
  created_at timestamptz not null default now()
);
alter table public.auth_handoff enable row level security;
revoke all on public.auth_handoff from anon, authenticated;

create or replace function public.put_handoff(p_nonce text, p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if length(p_nonce) < 32 or length(p_nonce) > 64 or length(p_code) > 200 then return false; end if;
  delete from public.auth_handoff where created_at < now() - interval '10 minutes';
  insert into public.auth_handoff (nonce, code) values (p_nonce, p_code) on conflict (nonce) do nothing;
  return true;
end $$;

create or replace function public.take_handoff(p_nonce text)
returns text language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  delete from public.auth_handoff
   where nonce = p_nonce and created_at > now() - interval '10 minutes'
  returning code into c;
  return c;
end $$;

revoke all on function public.put_handoff(text, text) from public;
revoke all on function public.take_handoff(text) from public;
grant execute on function public.put_handoff(text, text) to anon, authenticated;
grant execute on function public.take_handoff(text) to anon, authenticated;
