-- 0008 — Ministérios: grupos de membros (Louvor, Jovens, Mulheres...) com mural PRIVADO do grupo:
-- avisos, reuniões com confirmação de presença ("Vou / Talvez / Não posso") e enquetes.
-- Só os participantes do ministério (e os administradores) enxergam o conteúdo. Pode rodar mais de uma vez.

create table if not exists public.ministries (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 2 and 80),
  description text,
  created_at timestamptz not null default now()
);
create table if not exists public.ministry_members (
  id uuid primary key default gen_random_uuid(),
  ministry_id uuid not null references public.ministries(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'membro' check (role in ('lider','membro')),
  created_at timestamptz not null default now(),
  unique (ministry_id, profile_id)
);
create index if not exists ministry_members_profile_idx on public.ministry_members (profile_id);
create table if not exists public.ministry_posts (
  id uuid primary key default gen_random_uuid(),
  ministry_id uuid not null references public.ministries(id) on delete cascade,
  kind text not null check (kind in ('aviso','reuniao','enquete')),
  title text not null check (length(title) between 1 and 160),
  body text,
  event_at timestamptz,
  location text,
  multiple boolean not null default false,
  closes_at timestamptz,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ministry_posts_ministry_idx on public.ministry_posts (ministry_id, created_at desc);
create table if not exists public.ministry_poll_options (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.ministry_posts(id) on delete cascade,
  label text not null check (length(label) between 1 and 80),
  position int not null default 0
);
create index if not exists ministry_poll_options_post_idx on public.ministry_poll_options (post_id);
create table if not exists public.ministry_votes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.ministry_posts(id) on delete cascade,
  option_id uuid not null references public.ministry_poll_options(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (option_id, profile_id)
);
create index if not exists ministry_votes_post_idx on public.ministry_votes (post_id);

-- ---------- funções de apoio (security definer: evitam recursão nas políticas) ----------
create or replace function public.is_ministry_member(mid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from ministry_members where ministry_id = mid and profile_id = auth.uid()) $$;
create or replace function public.is_ministry_leader(mid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from ministry_members where ministry_id = mid and profile_id = auth.uid() and role = 'lider') $$;
create or replace function public.can_see_ministry_post(pid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from ministry_posts p where p.id = pid and (is_admin() or (is_approved() and is_ministry_member(p.ministry_id)))) $$;
create or replace function public.can_manage_ministry_post(pid uuid) returns boolean language sql stable security definer set search_path=public as $$
  select exists (select 1 from ministry_posts p where p.id = pid and (is_admin() or (is_approved() and is_ministry_leader(p.ministry_id)))) $$;

-- ---------- segurança (RLS) ----------
alter table public.ministries enable row level security;
alter table public.ministry_members enable row level security;
alter table public.ministry_posts enable row level security;
alter table public.ministry_poll_options enable row level security;
alter table public.ministry_votes enable row level security;

drop policy if exists min_read on public.ministries;
create policy min_read on public.ministries for select to authenticated using (is_admin() or (is_approved() and is_ministry_member(id)));
drop policy if exists min_write on public.ministries;
create policy min_write on public.ministries for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists minm_read on public.ministry_members;
create policy minm_read on public.ministry_members for select to authenticated using (is_admin() or (is_approved() and is_ministry_member(ministry_id)));
drop policy if exists minm_write on public.ministry_members;
create policy minm_write on public.ministry_members for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists minp_read on public.ministry_posts;
create policy minp_read on public.ministry_posts for select to authenticated using (is_admin() or (is_approved() and is_ministry_member(ministry_id)));
drop policy if exists minp_insert on public.ministry_posts;
create policy minp_insert on public.ministry_posts for insert to authenticated with check (is_admin() or (is_approved() and is_ministry_leader(ministry_id)));
drop policy if exists minp_update on public.ministry_posts;
create policy minp_update on public.ministry_posts for update to authenticated using (is_admin() or (is_approved() and is_ministry_leader(ministry_id))) with check (is_admin() or (is_approved() and is_ministry_leader(ministry_id)));
drop policy if exists minp_delete on public.ministry_posts;
create policy minp_delete on public.ministry_posts for delete to authenticated using (is_admin() or (is_approved() and is_ministry_leader(ministry_id)));

drop policy if exists mino_read on public.ministry_poll_options;
create policy mino_read on public.ministry_poll_options for select to authenticated using (can_see_ministry_post(post_id));
drop policy if exists mino_write on public.ministry_poll_options;
create policy mino_write on public.ministry_poll_options for all to authenticated using (can_manage_ministry_post(post_id)) with check (can_manage_ministry_post(post_id));

-- votos: ninguém grava direto; só pela função ministry_vote. Admin pode ler.
drop policy if exists minv_read on public.ministry_votes;
create policy minv_read on public.ministry_votes for select to authenticated using (is_admin());

-- ---------- mural do ministério (posts + opções + contagem + quem confirmou) em uma chamada ----------
create or replace function public.ministry_feed(p_ministry uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not (is_admin() or (is_approved() and is_ministry_member(p_ministry))) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.kind, p.title, p.body, p.event_at, p.location, p.multiple, p.closes_at, p.created_at,
             coalesce(a.full_name, '') as author,
             (select coalesce(jsonb_agg(jsonb_build_object(
                'id', o.id, 'label', o.label,
                'count', (select count(*) from ministry_votes v where v.option_id = o.id),
                'mine', exists (select 1 from ministry_votes v where v.option_id = o.id and v.profile_id = auth.uid()),
                'voters', case when p.kind = 'reuniao' then
                   (select coalesce(jsonb_agg(pr.full_name order by pr.full_name), '[]'::jsonb) from ministry_votes v join profiles pr on pr.id = v.profile_id where v.option_id = o.id)
                   else '[]'::jsonb end
              ) order by o.position), '[]'::jsonb) from ministry_poll_options o where o.post_id = p.id) as options
        from ministry_posts p left join profiles a on a.id = p.author_id
       where p.ministry_id = p_ministry
    ) x), '[]'::jsonb);
end $$;

-- ---------- participantes do ministério (só nome, foto e função) ----------
create or replace function public.ministry_people(p_ministry uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
  if not (is_admin() or (is_approved() and is_ministry_member(p_ministry))) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'name', pr.full_name, 'avatar', pr.avatar_url, 'role', mm.role)
                   order by (mm.role = 'lider') desc, pr.full_name)
                     from ministry_members mm join profiles pr on pr.id = mm.profile_id
                    where mm.ministry_id = p_ministry and pr.active), '[]'::jsonb);
end $$;

-- ---------- votar / confirmar presença (clicar de novo na mesma opção desmarca) ----------
create or replace function public.ministry_vote(p_option uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_post uuid; v_min uuid; v_multi boolean; v_close timestamptz;
begin
  if auth.uid() is null or not is_approved() then return jsonb_build_object('ok', false, 'error', 'Sem permissão.'); end if;
  select o.post_id, p.ministry_id, p.multiple, p.closes_at into v_post, v_min, v_multi, v_close
    from ministry_poll_options o join ministry_posts p on p.id = o.post_id where o.id = p_option;
  if v_post is null then return jsonb_build_object('ok', false, 'error', 'Opção não encontrada.'); end if;
  if not is_ministry_member(v_min) then return jsonb_build_object('ok', false, 'error', 'Só participantes do ministério podem responder.'); end if;
  if v_close is not null and v_close < now() then return jsonb_build_object('ok', false, 'error', 'Esta enquete já foi encerrada.'); end if;
  if exists (select 1 from ministry_votes where option_id = p_option and profile_id = auth.uid()) then
    delete from ministry_votes where option_id = p_option and profile_id = auth.uid();
  else
    if not v_multi then delete from ministry_votes where post_id = v_post and profile_id = auth.uid(); end if;
    insert into ministry_votes(post_id, option_id, profile_id) values (v_post, p_option, auth.uid());
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ministry_feed(uuid), public.ministry_people(uuid), public.ministry_vote(uuid) from public, anon;
grant execute on function public.ministry_feed(uuid), public.ministry_people(uuid), public.ministry_vote(uuid) to authenticated;

-- ---------- auditoria ----------
do $$ declare t text; begin
  foreach t in array array['ministries','ministry_members','ministry_posts'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
  end loop; end $$;

-- ---------- ministérios iniciais (edite, apague ou crie outros no painel) ----------
insert into public.ministries(name, description) values
  ('Louvor', 'Equipe de louvor e adoração'),
  ('Jovens', 'Ministério de jovens'),
  ('Mulheres', 'Ministério de mulheres'),
  ('Homens', 'Ministério de homens'),
  ('Diaconato', 'Equipe de diáconos'),
  ('Financeiro', 'Equipe financeira'),
  ('Secretaria', 'Equipe de secretaria')
on conflict (name) do nothing;
