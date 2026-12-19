-- SSF Palakkad Division Council 2027-28
-- Run this whole file in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  serial_no integer not null unique,
  name text not null,
  sector text not null,
  position text not null,
  seat_number text not null unique,
  is_claimed boolean not null default false,
  is_present boolean not null default false,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.participants enable row level security;
drop policy if exists "Admin can read participants" on public.participants;
drop policy if exists "Admin can update attendance" on public.participants;
create policy "Admin can read participants" on public.participants for select to authenticated using (true);
create policy "Admin can update attendance" on public.participants for update to authenticated using (true) with check (true);
grant select, update on public.participants to authenticated;
revoke all on public.participants from anon;

create or replace function public.ssf_get_positions()
returns table(position text) language sql security definer set search_path=public as $$
  select distinct p.position from public.participants p where not p.is_claimed order by p.position;
$$;
create or replace function public.ssf_get_sectors(p_position text)
returns table(sector text) language sql security definer set search_path=public as $$
  select distinct p.sector from public.participants p where p.position=p_position and not p.is_claimed order by p.sector;
$$;
create or replace function public.ssf_get_available_people(p_position text,p_sector text)
returns table(id uuid,name text) language sql security definer set search_path=public as $$
  select p.id,p.name from public.participants p where p.position=p_position and p.sector=p_sector and not p.is_claimed order by p.name;
$$;
create or replace function public.ssf_claim_seat(p_participant_id uuid)
returns table(name text,seat_number text) language plpgsql security definer set search_path=public as $$
begin
  return query update public.participants p
    set is_claimed=true,is_present=true,claimed_at=now()
    where p.id=p_participant_id and p.is_claimed=false
    returning p.name,p.seat_number;
  if not found then raise exception 'This participant has already claimed a seat. Please refresh and select another name.'; end if;
end; $$;

grant execute on function public.ssf_get_positions() to anon,authenticated;
grant execute on function public.ssf_get_sectors(text) to anon,authenticated;
grant execute on function public.ssf_get_available_people(text,text) to anon,authenticated;
grant execute on function public.ssf_claim_seat(uuid) to anon,authenticated;

-- Import the supplied participants.csv into public.participants using Table Editor > Import data from CSV.
-- Map serial_no, name, sector, position, seat_number, is_claimed, is_present.
