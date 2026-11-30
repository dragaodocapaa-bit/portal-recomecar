-- 0003 — PACOTE DE SEGURANÇA (pode rodar mais de uma vez)
--  1) Corrige a brecha: usuário logado se vincular à família de outra pessoa pela API e ler o perfil dela.
--  2) Aprovação de contas novas pelo admin (tela "aguardando aprovação").
--  3) Pedido de entrada em família: o responsável aprova ou recusa cada pessoa que entra depois da criação do grupo.
-- Contas JÁ existentes continuam aprovadas. Só contas criadas depois desta migração entram como "pendente".

-- ======================================================================
-- 1. STATUS DA CONTA
-- ======================================================================
alter table public.profiles add column if not exists status text not null default 'aprovado'; -- contas existentes ficam aprovadas
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_status_check') then
    alter table public.profiles add constraint profiles_status_check check (status in ('pendente','aprovado','recusado'));
  end if;
end $$;
alter table public.profiles alter column status set default 'pendente';           -- contas novas começam pendentes
create index if not exists profiles_status_idx on public.profiles (status);

-- Conta aprovada = admin, ou perfil ativo com status 'aprovado'
create or replace function public.is_approved() returns boolean language sql stable security definer set search_path=public as
$$ select public.is_admin() or exists(select 1 from profiles where id = auth.uid() and status = 'aprovado' and active) $$;

-- O admin principal (bootstrap) já nasce aprovado
create or replace function public.grant_bootstrap_admin(uid uuid, mail text, confirmed timestamptz) returns void
language plpgsql security definer set search_path=public as $$
begin
  if confirmed is not null and exists(select 1 from bootstrap_admin where lower(email) = lower(mail)) then
    insert into admin_permissions(user_id, can_finance, can_manage_admins) values (uid, true, true) on conflict do nothing;
    update profiles set status = 'aprovado' where id = uid;
  end if;
end $$;
revoke all on function public.grant_bootstrap_admin(uuid,text,timestamptz) from public, anon, authenticated;

-- ======================================================================
-- 2. CORREÇÃO DA BRECHA (vínculo a família de terceiros)
-- Quem acessa pela API (papéis authenticated/anon) NÃO pode mais:
--   - gravar profile_id de outra pessoa em family_members (só admin, ou o próprio responsável criando a própria linha);
--   - trocar profile_id / family_id de um integrante, nem virar/deixar de ser "Responsável";
--   - estar em duas famílias.
-- O vínculo de contas agora só acontece pelas funções abaixo (pedido + aprovação do responsável).
-- ======================================================================
create or replace function public.guard_family_member() returns trigger language plpgsql set search_path=public as $$
begin
  if current_user not in ('authenticated','anon') then return new; end if;   -- funções do banco / SQL Editor
  if public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.relationship = 'Responsável' and not (new.profile_id = auth.uid() and public.is_guardian_of(new.family_id)) then
      raise exception 'Operação não permitida.';
    end if;
    if new.profile_id is not null then
      if not (new.profile_id = auth.uid() and new.relationship = 'Responsável' and public.is_guardian_of(new.family_id)) then
        raise exception 'Vínculo de conta não permitido. Use o pedido de entrada na família.';
      end if;
      if exists(select 1 from family_members x where x.profile_id = new.profile_id and x.family_id <> new.family_id) then
        raise exception 'Você já faz parte de outra família.';
      end if;
    end if;
  else
    if new.profile_id is distinct from old.profile_id or new.family_id <> old.family_id then
      raise exception 'Não é permitido alterar o vínculo do integrante.';
    end if;
    if (new.relationship = 'Responsável') is distinct from (old.relationship = 'Responsável') then
      raise exception 'Somente a administração altera o responsável da família.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_family_member on public.family_members;
create trigger guard_family_member before insert or update on public.family_members
  for each row execute function public.guard_family_member();

-- Perfil: quem usa a API não altera campos administrativos (agora inclui status).
-- (sem SECURITY DEFINER: assim só restringe chamadas da API, não as funções internas)
create or replace function public.guard_profile() returns trigger language plpgsql set search_path=public as $$
begin
  if current_user in ('authenticated','anon') and not public.is_admin() then
    new.active := old.active; new.email := old.email; new.created_at := old.created_at; new.id := old.id; new.status := old.status;
  end if;
  return new;
end $$;

-- ======================================================================
-- 3. NOVO USUÁRIO: entra como PENDENTE e NÃO é mais vinculado automaticamente por e-mail
-- ======================================================================
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare m jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb); f jsonb := m->'family'; fid uuid; mem jsonb;
begin
  insert into profiles(id, full_name, email, birth_date, phone, address, cep, city, state, avatar_url, status)
  values (new.id, coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1)), new.email,
    nullif(m->>'birth_date','')::date, m->>'phone', m->>'address', m->>'cep', m->>'city', m->>'state',
    nullif(m->>'avatar_url',''), 'pendente');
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

-- ======================================================================
-- 4. CÓDIGO DA FAMÍLIA + PEDIDOS DE ENTRADA
-- ======================================================================
alter table public.families add column if not exists join_code text;
update public.families set join_code = upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)) where join_code is null;
alter table public.families alter column join_code set default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
alter table public.families alter column join_code set not null;
create unique index if not exists families_join_code_key on public.families (join_code);

create table if not exists public.family_join_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid references public.family_members(id) on delete set null,   -- integrante pré-cadastrado com o e-mail da pessoa
  relationship text not null default 'Outro' check (relationship in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro')),
  source text not null default 'codigo' check (source in ('codigo','email')),
  requester_confirmed boolean not null default true,                         -- 'email': a própria pessoa precisa aceitar o convite
  requester_name text not null,
  requester_email_masked text not null,
  family_name text not null,
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado','cancelado')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id)
);
create unique index if not exists fjr_one_pending on public.family_join_requests (family_id, requester_id) where status = 'pendente';
create index if not exists fjr_family_idx on public.family_join_requests (family_id, status);
create index if not exists fjr_requester_idx on public.family_join_requests (requester_id, status);

-- Tentativas de código (limite contra tentativa-e-erro). Sem policy => inacessível pela API.
create table if not exists public.family_join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null, ok boolean not null, created_at timestamptz not null default now()
);
create index if not exists fja_user_idx on public.family_join_attempts (user_id, created_at desc);

alter table public.family_join_requests enable row level security;
alter table public.family_join_attempts enable row level security;
drop policy if exists fjr_select on public.family_join_requests;
create policy fjr_select on public.family_join_requests for select to authenticated
  using (requester_id = auth.uid() or is_guardian_of(family_id) or is_admin());
-- Nenhuma policy de escrita: tudo passa pelas funções abaixo.
revoke insert, update, delete on public.family_join_requests from anon, authenticated;
revoke all on public.family_join_attempts from anon, authenticated;

drop trigger if exists audit_family_join_requests on public.family_join_requests;
create trigger audit_family_join_requests after insert or update or delete on public.family_join_requests
  for each row execute function public.audit();

create or replace function public.mask_email(e text) returns text language sql immutable as
$$ select case when position('@' in coalesce(e,'')) > 1 then left(split_part(e,'@',1),1) || '***@' || split_part(e,'@',2) else '***' end $$;

-- Pedido de entrada por código (a pessoa pede; o responsável decide)
create or replace function public.request_join_family(p_code text, p_relationship text default 'Outro') returns jsonb
language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); prof profiles%rowtype; fam families%rowtype; rel text; rid uuid;
        code text := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'));
begin
  if uid is null then raise exception 'Faça login para continuar.'; end if;
  select * into prof from profiles where id = uid;
  if not found or not prof.active or prof.status <> 'aprovado' then
    return jsonb_build_object('ok', false, 'error', 'Sua conta ainda não foi aprovada pela administração.');
  end if;
  if (select count(*) from family_join_attempts where user_id = uid and not ok and created_at > now() - interval '1 hour') >= 8 then
    return jsonb_build_object('ok', false, 'error', 'Muitas tentativas. Aguarde um pouco e tente de novo.');
  end if;
  if exists(select 1 from families where guardian_id = uid) or exists(select 1 from family_members where profile_id = uid) then
    return jsonb_build_object('ok', false, 'error', 'Você já faz parte de uma família.');
  end if;
  select * into fam from families where join_code = code;
  if not found then
    insert into family_join_attempts(user_id, ok) values (uid, false);   -- retorno (sem raise) para o registro não ser desfeito
    return jsonb_build_object('ok', false, 'error', 'Código de família inválido.');
  end if;
  if exists(select 1 from family_join_requests where family_id = fam.id and requester_id = uid and status = 'pendente') then
    return jsonb_build_object('ok', false, 'error', 'Você já tem um pedido pendente para esta família.');
  end if;
  if exists(select 1 from family_join_requests where family_id = fam.id and requester_id = uid and status = 'recusado' and decided_at > now() - interval '7 days') then
    return jsonb_build_object('ok', false, 'error', 'Seu pedido anterior foi recusado. Aguarde alguns dias para pedir novamente.');
  end if;
  if (select count(*) from family_join_requests where requester_id = uid and status = 'pendente') >= 3 then
    return jsonb_build_object('ok', false, 'error', 'Você já tem pedidos pendentes demais. Cancele algum antes de enviar outro.');
  end if;
  rel := case when p_relationship in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro') then p_relationship else 'Outro' end;
  insert into family_join_attempts(user_id, ok) values (uid, true);
  insert into family_join_requests(family_id, requester_id, relationship, source, requester_confirmed, requester_name, requester_email_masked, family_name)
  values (fam.id, uid, rel, 'codigo', true, prof.full_name, public.mask_email(prof.email), fam.name) returning id into rid;
  return jsonb_build_object('ok', true, 'id', rid, 'family_name', fam.name);
end $$;

-- Integrante pré-cadastrado com o e-mail da pessoa: gera um CONVITE (a pessoa confirma e o responsável aprova)
create or replace function public.match_pending_invites(uid uuid) returns void language plpgsql security definer set search_path=public as $$
declare p profiles%rowtype; r record;
begin
  select * into p from profiles where id = uid;
  if not found or p.status <> 'aprovado' or not p.active then return; end if;
  if exists(select 1 from family_members where profile_id = uid) or exists(select 1 from families where guardian_id = uid) then return; end if;
  for r in select fm.id, fm.family_id, fm.relationship, f.name from family_members fm join families f on f.id = fm.family_id
            where fm.profile_id is null and fm.email is not null and lower(fm.email) = lower(p.email) loop
    insert into family_join_requests(family_id, requester_id, member_id, relationship, source, requester_confirmed, requester_name, requester_email_masked, family_name)
    values (r.family_id, uid, r.id, case when r.relationship in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro') then r.relationship else 'Outro' end,
            'email', false, p.full_name, public.mask_email(p.email), r.name)
    on conflict (family_id, requester_id) where status = 'pendente' do nothing;
  end loop;
end $$;
revoke all on function public.match_pending_invites(uuid) from public, anon, authenticated;

-- A pessoa convidada por e-mail aceita ou recusa o convite
create or replace function public.respond_join_invite(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r family_join_requests%rowtype;
begin
  select * into r from family_join_requests where id = p_id and requester_id = auth.uid() for update;
  if not found or r.status <> 'pendente' then return jsonb_build_object('ok', false, 'error', 'Convite não encontrado.'); end if;
  if p_accept then update family_join_requests set requester_confirmed = true where id = r.id;
  else update family_join_requests set status = 'cancelado', decided_at = now(), decided_by = auth.uid() where id = r.id; end if;
  return jsonb_build_object('ok', true);
end $$;

-- A pessoa cancela o próprio pedido
create or replace function public.cancel_join_request(p_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  update family_join_requests set status = 'cancelado', decided_at = now(), decided_by = auth.uid()
   where id = p_id and requester_id = auth.uid() and status = 'pendente';
  return jsonb_build_object('ok', found);
end $$;

-- O RESPONSÁVEL aprova ou recusa
create or replace function public.decide_join_request(p_id uuid, p_approve boolean) returns jsonb
language plpgsql security definer set search_path=public as $$
declare uid uuid := auth.uid(); r family_join_requests%rowtype; p profiles%rowtype;
begin
  select * into r from family_join_requests where id = p_id for update;
  if not found or not public.is_guardian_of(r.family_id) then
    return jsonb_build_object('ok', false, 'error', 'Pedido não encontrado ou sem permissão.');
  end if;
  if r.status <> 'pendente' then return jsonb_build_object('ok', false, 'error', 'Este pedido já foi respondido.'); end if;
  if p_approve then
    if not r.requester_confirmed then
      return jsonb_build_object('ok', false, 'error', 'Aguardando a própria pessoa confirmar o convite.');
    end if;
    select * into p from profiles where id = r.requester_id;
    if not found or not p.active or p.status <> 'aprovado' then
      return jsonb_build_object('ok', false, 'error', 'A conta dessa pessoa não está aprovada.');
    end if;
    if exists(select 1 from family_members where profile_id = r.requester_id) or exists(select 1 from families where guardian_id = r.requester_id) then
      update family_join_requests set status = 'cancelado', decided_at = now() where id = r.id;
      return jsonb_build_object('ok', false, 'error', 'Essa pessoa já faz parte de uma família.');
    end if;
    if r.member_id is not null and exists(select 1 from family_members where id = r.member_id and family_id = r.family_id and profile_id is null) then
      update family_members set profile_id = r.requester_id where id = r.member_id;
    else
      insert into family_members(family_id, profile_id, full_name, birth_date, relationship, phone, email)
      values (r.family_id, r.requester_id, p.full_name, p.birth_date, r.relationship, p.phone, p.email);
    end if;
    update family_join_requests set status = 'aprovado', decided_at = now(), decided_by = uid where id = r.id;
    update family_join_requests set status = 'cancelado', decided_at = now()
     where requester_id = r.requester_id and status = 'pendente' and id <> r.id;      -- só uma família por pessoa
  else
    update family_join_requests set status = 'recusado', decided_at = now(), decided_by = uid where id = r.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- O responsável gera um novo código (invalida o anterior)
create or replace function public.regenerate_join_code(p_family uuid) returns text
language plpgsql security definer set search_path=public as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
begin
  if not public.is_guardian_of(p_family) then raise exception 'Sem permissão.'; end if;
  update families set join_code = c where id = p_family;
  return c;
end $$;

-- Admin aprova / recusa contas
create or replace function public.admin_set_profile_status(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Sem permissão.'; end if;
  if p_status not in ('pendente','aprovado','recusado') then raise exception 'Status inválido.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode alterar a própria conta.'; end if;
  update profiles set status = p_status where id = p_id;
  if p_status = 'aprovado' then perform public.match_pending_invites(p_id); end if;
  return jsonb_build_object('ok', found);
end $$;

revoke all on function public.request_join_family(text,text), public.respond_join_invite(uuid,boolean), public.cancel_join_request(uuid),
  public.decide_join_request(uuid,boolean), public.regenerate_join_code(uuid), public.admin_set_profile_status(uuid,text) from public, anon;
grant execute on function public.request_join_family(text,text), public.respond_join_invite(uuid,boolean), public.cancel_join_request(uuid),
  public.decide_join_request(uuid,boolean), public.regenerate_join_code(uuid), public.admin_set_profile_status(uuid,text) to authenticated;

-- ======================================================================
-- 5. CONTA PENDENTE NÃO ENXERGA NADA DO PORTAL (também na API, não só na tela)
-- ======================================================================
drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to authenticated using (is_approved());

drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using ((published_at <= now() and is_approved()) or is_admin());
drop policy if exists ann_read on public.announcements;
create policy ann_read on public.announcements for select to authenticated
  using ((published_at <= now() and (expires_at is null or expires_at > now()) and is_approved()) or is_admin());
drop policy if exists evt_read on public.events;
create policy evt_read on public.events for select to authenticated using (is_approved());
drop policy if exists notif_read on public.notifications;
create policy notif_read on public.notifications for select to authenticated using (is_approved());

drop policy if exists fam_insert on public.families;
create policy fam_insert on public.families for insert to authenticated with check ((guardian_id = auth.uid() and is_approved()) or is_admin());
drop policy if exists fam_update on public.families;
create policy fam_update on public.families for update to authenticated
  using (is_admin() or (guardian_id = auth.uid() and is_approved())) with check (is_admin() or (guardian_id = auth.uid() and is_approved()));
drop policy if exists fm_write on public.family_members;
create policy fm_write on public.family_members for all to authenticated
  using (is_admin() or (is_approved() and is_guardian_of(family_id))) with check (is_admin() or (is_approved() and is_guardian_of(family_id)));

-- Aniversariantes e estatísticas: só contas aprovadas
create or replace function public.birthdays(p_month int) returns table(name text, avatar_url text, day int, month int, family_name text)
language sql stable security definer set search_path=public as $$
  select p.full_name, p.avatar_url, extract(day from p.birth_date)::int, extract(month from p.birth_date)::int,
         (select f.name from families f where f.guardian_id = p.id or f.id in (select family_id from family_members where profile_id = p.id) limit 1)
    from profiles p where public.is_approved() and p.active and p.status = 'aprovado' and p.show_birthday and p.birth_date is not null and extract(month from p.birth_date) = p_month
  union all
  select fm.full_name, null, extract(day from fm.birth_date)::int, extract(month from fm.birth_date)::int, f.name
    from family_members fm join families f on f.id = fm.family_id
   where public.is_approved() and fm.profile_id is null and fm.show_birthday and fm.birth_date is not null and extract(month from fm.birth_date) = p_month
  order by 3, 1
$$;
create or replace function public.church_stats() returns table(members int, families int, family_people int)
language sql stable security definer set search_path=public as $$
  select (select count(*) from profiles where active and status = 'aprovado')::int, (select count(*) from families)::int, (select count(*) from family_members)::int
   where public.is_approved() $$;
revoke all on function public.birthdays(int), public.church_stats() from public, anon;
grant execute on function public.birthdays(int), public.church_stats() to authenticated;

-- ======================================================================
-- REVISÃO MANUAL (opcional): vínculos suspeitos que podem ter sido criados antes da correção.
-- Integrantes com conta vinculada, que não são o responsável e cujo e-mail do cadastro não bate com o da conta:
--   select f.name as familia, fm.full_name, fm.relationship, p.email as email_da_conta, fm.email as email_do_integrante, fm.created_at
--     from family_members fm join families f on f.id = fm.family_id join profiles p on p.id = fm.profile_id
--    where fm.relationship <> 'Responsável' and lower(coalesce(fm.email,'')) <> lower(p.email) order by fm.created_at desc;
-- ======================================================================
