-- =====================================================================
--  Гильдии: заявка из кабинета и проверка администрацией.
--  Запустить один раз в Supabase → SQL Editor (после guilds.sql).
--  · Новая гильдия попадает на витрину со статусом «На проверке» (review).
--  · Пока гильдия на проверке, в неё нельзя вступить.
--  · Мастер одобряет (гильдия «собирается») или отклоняет (в архив).
-- =====================================================================

alter table public.guilds drop constraint if exists guilds_status_check;
alter table public.guilds add constraint guilds_status_check check (status in ('review', 'forming', 'active', 'archived'));
alter table public.guilds add column if not exists clan text not null default '' check (char_length(clan) <= 60);          -- название клана в игре
alter table public.guilds add column if not exists curator text not null default '' check (char_length(curator) <= 200);  -- кандидат в кураторы (ГИ)
alter table public.guilds add column if not exists review_note text not null default '' check (char_length(review_note) <= 1000);

-- Статус по числу участников не трогает гильдии на проверке и в архиве
create or replace function public.guild_refresh(gid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('mh.guild_refresh', '1', true);
  update public.guilds g set status = case
      when (select count(*) from public.guild_members m where m.guild_id = gid and m.rank <> 'pending') >= 3 then 'active'
      else 'forming' end
  where g.id = gid and g.status not in ('archived', 'review');
  perform set_config('mh.guild_refresh', '', true);
end $$;
revoke execute on function public.guild_refresh(bigint) from anon, authenticated, public;

-- Заявка на гильдию: короткая анкета, статус «На проверке»
create or replace function public.guild_submit(p_name text, p_kind text, p_house text, p_short text, p_district text,
  p_about text, p_goals text, p_clan text, p_curator text, p_char uuid)
returns bigint
language plpgsql security definer set search_path = public as $$
declare gid bigint;
begin
  if auth.uid() is null then raise exception 'Войди в кабинет'; end if;
  if not public.guild_char_ok(p_char) then raise exception 'Подать заявку может только принятый персонаж'; end if;
  if (select count(*) from public.guilds where leader = auth.uid() and status <> 'archived') >= 2 then
    raise exception 'Во главе у тебя уже две гильдии — больше нельзя';
  end if;
  if exists (select 1 from public.guilds where lower(name) = lower(trim(p_name))) then
    raise exception 'Гильдия с таким названием уже есть';
  end if;
  insert into public.guilds (name, kind, house, short, district, about, goals, clan, curator, status, leader, leader_char)
    values (trim(p_name), coalesce(nullif(p_kind, ''), 'guild'), coalesce(p_house, ''), left(coalesce(p_short, ''), 160),
            left(coalesce(p_district, ''), 60), left(coalesce(p_about, ''), 4000), left(coalesce(p_goals, ''), 2000),
            left(coalesce(p_clan, ''), 60), left(coalesce(p_curator, ''), 200), 'review', auth.uid(), p_char)
    returning id into gid;
  insert into public.guild_members (guild_id, character_id, profile_id, rank) values (gid, p_char, auth.uid(), 'leader');
  return gid;
end $$;

-- Старое «Основать гильдию» тоже отправляет на проверку
create or replace function public.guild_create(p_name text, p_kind text, p_house text, p_short text, p_char uuid)
returns bigint
language sql security definer set search_path = public as $$
  select public.guild_submit(p_name, p_kind, p_house, p_short, '', '', '', '', '', p_char);
$$;

-- Мастер: одобрить или отклонить заявку
create or replace function public.guild_review(gid bigint, p_ok boolean, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Только для мастеров'; end if;
  perform set_config('mh.guild_refresh', '1', true);
  update public.guilds set status = case when p_ok then 'forming' else 'archived' end,
                           review_note = left(coalesce(p_note, ''), 1000)
    where id = gid and status = 'review';
  perform set_config('mh.guild_refresh', '', true);
  if p_ok then perform public.guild_refresh(gid); end if;
end $$;

-- Вступить можно только в одобренную гильдию
create or replace function public.guild_join_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.rank = 'pending' and exists (select 1 from public.guilds where id = new.guild_id and status = 'review') then
    raise exception 'Гильдия ещё на проверке — вступить можно после одобрения';
  end if;
  return new;
end $$;
drop trigger if exists guild_members_join_guard on public.guild_members;
create trigger guild_members_join_guard before insert on public.guild_members for each row execute function public.guild_join_guard();

-- Витрина: добавить клан и куратора в список
drop function if exists public.guild_list();
create or replace function public.guild_list()
returns table (id bigint, name text, kind text, house text, district text, short text, recruit text, recruit_open boolean,
               emblem_url text, status text, official boolean, members bigint, leader_name text, created_at timestamptz, clan text)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.kind, g.house, g.district, g.short, g.recruit, g.recruit_open, g.emblem_url, g.status, g.official,
         (select count(*) from public.guild_members m where m.guild_id = g.id and m.rank <> 'pending'),
         public.guild_char_name(g.leader_char), g.created_at, g.clan
  from public.guilds g
  order by g.official desc, (g.status = 'archived'), g.created_at desc;
$$;

grant execute on function public.guild_list() to anon, authenticated;
grant execute on function public.guild_submit(text, text, text, text, text, text, text, text, text, uuid),
  public.guild_create(text, text, text, text, uuid), public.guild_review(bigint, boolean, text) to authenticated;
