-- RECOMEÇAR CHURCH — esquema, funções de autorização, RLS, storage
create extension if not exists pgcrypto;

-- ============ CONFIG ============
create table public.app_settings (key text primary key, value text not null);
insert into public.app_settings values
 ('church_name','Recomeçar Church'),
 ('welcome_message','Que bom ter você aqui. Acompanhe o que acontece na nossa igreja.'),
 ('accent_color','#9A9A9A');
-- E-mail do administrador principal: sem nenhuma policy => inacessível pela API. Só funções SECURITY DEFINER leem.
create table public.bootstrap_admin (email text primary key);
alter table public.bootstrap_admin enable row level security;

-- ============ TABELAS ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 150),
  email text not null,
  birth_date date,
  phone text,
  address text, cep text, city text, state text,
  avatar_url text,
  show_birthday boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.profiles (lower(full_name));
create index on public.profiles (created_at);
create unique index on public.profiles (lower(email));

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  guardian_id uuid not null references public.profiles(id),
  phone text, address text,
  created_at timestamptz not null default now()
);
create unique index on public.families (guardian_id);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  birth_date date,
  relationship text not null check (relationship in ('Responsável','Pai','Mãe','Filho','Filha','Cônjuge','Outro')),
  phone text, email text,
  show_birthday boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.family_members (family_id);
create unique index on public.family_members (family_id, profile_id) where profile_id is not null;
create index on public.family_members (lower(email));

create table public.admin_permissions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  can_finance boolean not null default false,
  can_manage_admins boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  cover_url text, category text not null default 'Geral',
  event_date date, event_time time,
  cta_label text, cta_url text,
  featured boolean not null default false,
  published_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.posts (published_at desc);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text,
  category text not null default 'Geral' check (category in ('Importante','Geral','Ministério','Programação','Reuniões','Informações')),
  priority text not null default 'normal' check (priority in ('normal','importante','urgente')),
  image_url text, pinned boolean not null default false,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.announcements (published_at desc);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  starts_at timestamptz not null, ends_at timestamptz,
  location text, image_url text,
  category text not null default 'Culto',
  responsible text,
  status text not null default 'confirmado' check (status in ('confirmado','cancelado')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index on public.events (starts_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text, link text,
  kind text not null default 'aviso',
  created_at timestamptz not null default now()
);
create index on public.notifications (created_at desc);
create table public.notification_reads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  primary key (user_id, notification_id)
);

create table public.financial_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, type text not null check (type in ('receita','despesa')),
  unique (name, type)
);
create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('receita','despesa')),
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid references public.financial_categories(id),
  description text,
  occurred_on date not null default current_date,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.financial_transactions (occurred_on desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid, table_name text not null, action text not null,
  row_id text, old_data jsonb, new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (created_at desc);

-- ============ FUNÇÕES DE AUTORIZAÇÃO (servidor/banco) ============
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from admin_permissions where user_id = auth.uid()) $$;
create or replace function public.has_finance() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from admin_permissions where user_id = auth.uid() and can_finance) $$;
create or replace function public.can_manage_admins() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from admin_permissions where user_id = auth.uid() and can_manage_admins) $$;
create or replace function public.is_guardian_of(fid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from families where id = fid and guardian_id = auth.uid()) $$;
create or replace function public.in_family(fid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from families where id = fid and guardian_id = auth.uid())
   or exists(select 1 from family_members where family_id = fid and profile_id = auth.uid()) $$;
create or replace function public.can_see_profile(pid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select pid = auth.uid() or exists(
     select 1 from family_members fm where fm.profile_id = pid and public.in_family(fm.family_id)) $$;

-- ============ NOVO USUÁRIO ============
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare m jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb); f jsonb := m->'family'; fid uuid; mem jsonb;
begin
  insert into profiles(id, full_name, email, birth_date, phone, address, cep, city, state, avatar_url)
  values (new.id, coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1)), new.email,
    nullif(m->>'birth_date','')::date, m->>'phone', m->>'address', m->>'cep', m->>'city', m->>'state',
    nullif(m->>'avatar_url',''));
  -- vincula a integrante pré-cadastrado com o mesmo e-mail (sem duplicar)
  update family_members set profile_id = new.id
   where profile_id is null and lower(email) = lower(new.email)
     and not exists (select 1 from family_members x where x.profile_id = new.id and x.family_id = family_members.family_id);
  if jsonb_typeof(f) = 'object' and coalesce(f->>'name','') <> '' then
    insert into families(name, guardian_id, phone, address)
      values (f->>'name', new.id, coalesce(f->>'phone', m->>'phone'), coalesce(f->>'address', m->>'address'))
      returning id into fid;
    insert into family_members(family_id, profile_id, full_name, birth_date, relationship, phone, email)
      values (fid, new.id, coalesce(nullif(f->>'guardian_name',''), m->>'full_name'), nullif(m->>'birth_date','')::date, 'Responsável', m->>'phone', new.email);
    for mem in select * from jsonb_array_elements(coalesce(f->'members','[]'::jsonb)) loop
      insert into family_members(family_id, full_name, birth_date, relationship, phone, email)
      values (fid, mem->>'full_name', nullif(mem->>'birth_date','')::date,
        case when mem->>'relationship' in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro') then mem->>'relationship' else 'Outro' end,
        nullif(mem->>'phone',''), nullif(mem->>'email',''));
    end loop;
  end if;
  perform public.grant_bootstrap_admin(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

create or replace function public.grant_bootstrap_admin(uid uuid, mail text, confirmed timestamptz) returns void
language plpgsql security definer set search_path=public as $$
begin
  if confirmed is not null and exists(select 1 from bootstrap_admin where lower(email) = lower(mail)) then
    insert into admin_permissions(user_id, can_finance, can_manage_admins) values (uid, true, true) on conflict do nothing;
  end if;
end $$;
revoke all on function public.grant_bootstrap_admin(uuid,text,timestamptz) from public, anon, authenticated;

create or replace function public.on_user_confirmed() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.grant_bootstrap_admin(new.id, new.email, new.email_confirmed_at); return new; end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null) execute function public.on_user_confirmed();

-- Impede não-admins de mexer em campos administrativos do perfil
create or replace function public.guard_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then
    new.active := old.active; new.email := old.email; new.created_at := old.created_at; new.id := old.id;
  end if; return new;
end $$;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

-- Admin nunca remove o próprio acesso nem o último gerente
create or replace function public.guard_admin_perm() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op = 'DELETE' and old.user_id = auth.uid() then raise exception 'Você não pode remover seu próprio acesso.'; end if;
  return coalesce(new, old);
end $$;
create trigger guard_admin_perm before delete on public.admin_permissions for each row execute function public.guard_admin_perm();

-- ============ NOTIFICAÇÕES AUTOMÁTICAS ============
create or replace function public.notify_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name = 'announcements' then
    if tg_op = 'INSERT' and new.published_at <= now() then
      insert into notifications(title, body, link, kind)
      values ((case when new.priority='urgente' then 'Aviso urgente: ' else 'Novo aviso: ' end)||new.title, left(new.body,140), '/avisos', 'aviso');
    end if;
  elsif tg_table_name = 'events' then
    if tg_op = 'INSERT' then
      insert into notifications(title, body, link, kind)
      values ('Novo evento: '||new.title, to_char(new.starts_at at time zone 'America/Sao_Paulo','DD/MM "às" HH24:MI'), '/agenda', 'evento');
    elsif tg_op = 'UPDATE' and (old.starts_at, old.status, old.location) is distinct from (new.starts_at, new.status, new.location) then
      insert into notifications(title, body, link, kind)
      values ((case when new.status='cancelado' then 'Evento cancelado: ' else 'Evento atualizado: ' end)||new.title, null, '/agenda', 'evento');
    end if;
  elsif tg_table_name = 'posts' then
    if tg_op = 'INSERT' and new.published_at <= now() then
      insert into notifications(title, body, link, kind)
      values ('Acontece na Recomeçar: '||new.title, left(new.description,140), '/dashboard', 'publicacao');
    end if;
  end if;
  return new;
end $$;
create trigger n_ann after insert on public.announcements for each row execute function public.notify_change();
create trigger n_evt after insert or update on public.events for each row execute function public.notify_change();
create trigger n_post after insert on public.posts for each row execute function public.notify_change();

-- ============ AUDITORIA ============
create or replace function public.audit() returns trigger language plpgsql security definer set search_path=public as $$
declare rid text;
begin
  rid := coalesce((case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'user_id');
  insert into audit_logs(actor_id, table_name, action, row_id, old_data, new_data)
  values (auth.uid(), tg_table_name, tg_op, rid, case when tg_op<>'INSERT' then to_jsonb(old) end, case when tg_op<>'DELETE' then to_jsonb(new) end);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['posts','announcements','events','financial_transactions','financial_categories','admin_permissions','families','family_members','profiles'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit()', t);
  end loop; end $$;

-- ============ FUNÇÕES PÚBLICAS SEGURAS ============
-- Aniversariantes: expõe só nome, foto, dia/mês e família, respeitando privacidade
create or replace function public.birthdays(p_month int) returns table(name text, avatar_url text, day int, month int, family_name text)
language sql stable security definer set search_path=public as $$
  select p.full_name, p.avatar_url, extract(day from p.birth_date)::int, extract(month from p.birth_date)::int,
         (select f.name from families f where f.guardian_id = p.id or f.id in (select family_id from family_members where profile_id = p.id) limit 1)
    from profiles p where auth.uid() is not null and p.active and p.show_birthday and p.birth_date is not null and extract(month from p.birth_date) = p_month
  union all
  select fm.full_name, null, extract(day from fm.birth_date)::int, extract(month from fm.birth_date)::int, f.name
    from family_members fm join families f on f.id = fm.family_id
   where auth.uid() is not null and fm.profile_id is null and fm.show_birthday and fm.birth_date is not null and extract(month from fm.birth_date) = p_month
  order by 3, 1
$$;
create or replace function public.church_stats() returns table(members int, families int, family_people int)
language sql stable security definer set search_path=public as $$
  select (select count(*) from profiles where active)::int, (select count(*) from families)::int, (select count(*) from family_members)::int
   where auth.uid() is not null $$;
revoke all on function public.birthdays(int), public.church_stats() from public, anon;
grant execute on function public.birthdays(int), public.church_stats() to authenticated;

-- ============ RLS ============
do $$ declare t text; begin
  foreach t in array array['app_settings','profiles','families','family_members','admin_permissions','posts','announcements','events','notifications','notification_reads','financial_categories','financial_transactions','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop; end $$;

create policy settings_read on app_settings for select to authenticated using (true);
create policy settings_admin on app_settings for all to authenticated using (is_admin()) with check (is_admin());

create policy prof_select on profiles for select to authenticated using (is_admin() or can_see_profile(id));
create policy prof_update on profiles for update to authenticated using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());

create policy fam_select on families for select to authenticated using (is_admin() or in_family(id));
create policy fam_update on families for update to authenticated using (is_admin() or guardian_id = auth.uid()) with check (is_admin() or guardian_id = auth.uid());
create policy fam_insert on families for insert to authenticated with check (guardian_id = auth.uid() or is_admin());
create policy fam_delete on families for delete to authenticated using (is_admin());

create policy fm_select on family_members for select to authenticated using (is_admin() or in_family(family_id));
create policy fm_write on family_members for all to authenticated using (is_admin() or is_guardian_of(family_id)) with check (is_admin() or is_guardian_of(family_id));

create policy ap_select on admin_permissions for select to authenticated using (is_admin());
create policy ap_write on admin_permissions for all to authenticated using (can_manage_admins()) with check (can_manage_admins());

create policy posts_read on posts for select to authenticated using (published_at <= now() or is_admin());
create policy posts_write on posts for all to authenticated using (is_admin()) with check (is_admin());
create policy ann_read on announcements for select to authenticated using ((published_at <= now() and (expires_at is null or expires_at > now())) or is_admin());
create policy ann_write on announcements for all to authenticated using (is_admin()) with check (is_admin());
create policy evt_read on events for select to authenticated using (true);
create policy evt_write on events for all to authenticated using (is_admin()) with check (is_admin());

create policy notif_read on notifications for select to authenticated using (true);
create policy nr_own on notification_reads for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy fc_all on financial_categories for all to authenticated using (has_finance()) with check (has_finance());
create policy ft_all on financial_transactions for all to authenticated using (has_finance()) with check (has_finance());
create policy audit_read on audit_logs for select to authenticated
  using (is_admin() and (table_name not like 'financial%' or has_finance()));

insert into financial_categories(name,type) values ('Dízimos','receita'),('Ofertas','receita'),('Doações','receita'),('Eventos','receita'),
 ('Aluguel','despesa'),('Água e luz','despesa'),('Manutenção','despesa'),('Ministérios','despesa'),('Missões','despesa');

-- ============ STORAGE ============
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('media','media',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('avatars','avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy media_admin_write on storage.objects for all to authenticated
  using (bucket_id='media' and public.is_admin()) with check (bucket_id='media' and public.is_admin());
create policy avatars_own_write on storage.objects for all to authenticated
  using (bucket_id='avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))
  with check (bucket_id='avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
-- Foto enviada durante o cadastro (ainda sem sessão): só na pasta signup/
create policy avatars_signup on storage.objects for insert to anon
  with check (bucket_id='avatars' and (storage.foldername(name))[1] = 'signup');
