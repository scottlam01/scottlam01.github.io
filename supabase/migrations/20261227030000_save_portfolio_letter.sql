-- Counts the letters of the last day and saves a new one in a single step. The lock lets only one
-- letter in at a time, so many letters at the same moment can't get past the limits.
create function public.save_portfolio_letter(
  letter_name text,
  letter_contact text,
  letter_message text,
  letter_skills text,
  letter_sender text,
  most_from_one integer,
  most_in_all integer
) returns text
language plpgsql
set search_path = ''
as $$
declare
  from_one integer;
  in_all integer;
begin
  perform pg_advisory_xact_lock(hashtext('portfolio_letters'));

  select count(*) filter (where sender_hash = letter_sender), count(*)
  into from_one, in_all
  from public.portfolio_letters
  where created_at >= now() - interval '1 day';

  if from_one >= most_from_one then
    return 'too-many';
  end if;
  if in_all >= most_in_all then
    return 'full';
  end if;

  insert into public.portfolio_letters (name, contact, message, skills, sender_hash)
  values (letter_name, letter_contact, letter_message, letter_skills, letter_sender);
  return 'saved';
end;
$$;

-- Only the portfolio-letter function on Supabase can call it, and it can only read and add letters
revoke all on function public.save_portfolio_letter from public, anon, authenticated;
grant execute on function public.save_portfolio_letter to service_role;
revoke all on public.portfolio_letters from service_role;
grant select, insert on public.portfolio_letters to service_role;
