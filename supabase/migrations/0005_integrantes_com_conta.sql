-- 0005 — Integrantes cadastrados já com conta (e-mail + senha) ou como criança (sem conta). Rode depois da 0003/0004.
-- Pode rodar mais de uma vez.
--  * Integrante com conta é criado pelo servidor (chave de serviço) JÁ vinculado à família do responsável.
--  * O acesso dele só abre depois que o responsável confirma o e-mail (trigger libera o e-mail dos integrantes).
--  * Aprovar o responsável no painel aprova a família toda (os integrantes pendentes).

alter table public.profiles add column if not exists sponsor_id uuid references public.profiles(id) on delete set null;
alter table public.family_members add column if not exists is_child boolean not null default false;
create index if not exists profiles_sponsor_idx on public.profiles (sponsor_id);

-- Usuário novo. O vínculo por "sponsor_id" vem de app_metadata (só a chave de serviço consegue definir; o cadastro público não).
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare m jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb); f jsonb := m->'family'; fid uuid; mem jsonb;
        a jsonb := coalesce(new.raw_app_meta_data,'{}'::jsonb); sid uuid; sfid uuid; rel text; pname text;
begin
  pname := coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1));
  insert into profiles(id, full_name, email, birth_date, phone, address, cep, city, state, avatar_url, status)
  values (new.id, pname, new.email,
    nullif(m->>'birth_date','')::date, m->>'phone', m->>'address', m->>'cep', m->>'city', m->>'state',
    nullif(m->>'avatar_url',''), 'pendente');
  if jsonb_typeof(f) = 'object' and coalesce(f->>'name','') <> '' then
    insert into families(name, guardian_id, phone, address)
      values (f->>'name', new.id, coalesce(f->>'phone', m->>'phone'), coalesce(f->>'address', m->>'address'))
      returning id into fid;
    insert into family_members(family_id, profile_id, full_name, birth_date, relationship, phone, email)
      values (fid, new.id, coalesce(nullif(f->>'guardian_name',''), m->>'full_name'), nullif(m->>'birth_date','')::date, 'Responsável', m->>'phone', new.email);
    for mem in select * from jsonb_array_elements(coalesce(f->'members','[]'::jsonb)) loop
      insert into family_members(family_id, full_name, birth_date, relationship, phone, email, is_child)
      values (fid, mem->>'full_name', nullif(mem->>'birth_date','')::date,
        case when mem->>'relationship' in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro') then mem->>'relationship' else 'Outro' end,
        nullif(mem->>'phone',''), case when coalesce((mem->>'is_child')::boolean,false) then null else nullif(mem->>'email','') end,
        coalesce((mem->>'is_child')::boolean,false));
    end loop;
  end if;
  -- integrante com conta criado pelo servidor
  begin sid := nullif(a->>'sponsor_id','')::uuid; sfid := nullif(a->>'family_id','')::uuid; exception when others then sid := null; sfid := null; end;
  if sid is not null and sfid is not null and exists(select 1 from families where id = sfid and guardian_id = sid) then
    rel := case when a->>'relationship' in ('Pai','Mãe','Filho','Filha','Cônjuge','Outro') then a->>'relationship' else 'Outro' end;
    update profiles set sponsor_id = sid where id = new.id;
    update family_members set profile_id = new.id, relationship = rel
     where family_id = sfid and profile_id is null and lower(email) = lower(new.email);     -- já havia um registro com esse e-mail
    if not found then
      insert into family_members(family_id, profile_id, full_name, birth_date, relationship, phone, email)
      values (sfid, new.id, pname, nullif(m->>'birth_date','')::date, rel, m->>'phone', new.email);
    end if;
  end if;
  perform public.grant_bootstrap_admin(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

-- Quando o responsável confirma o e-mail, o acesso dos integrantes que ele cadastrou é liberado
create or replace function public.on_user_confirmed() returns trigger language plpgsql security definer set search_path=public as $$
begin
  perform public.grant_bootstrap_admin(new.id, new.email, new.email_confirmed_at);
  update auth.users set email_confirmed_at = now()
   where email_confirmed_at is null and id in (select id from public.profiles where sponsor_id = new.id);
  return new;
end $$;

-- Perfil: a API também não altera sponsor_id
create or replace function public.guard_profile() returns trigger language plpgsql set search_path=public as $$
begin
  if current_user in ('authenticated','anon') and not public.is_admin() then
    new.active := old.active; new.email := old.email; new.created_at := old.created_at; new.id := old.id; new.status := old.status; new.sponsor_id := old.sponsor_id;
  end if;
  return new;
end $$;

-- Aprovar / recusar o responsável vale para os integrantes pendentes dele
create or replace function public.admin_set_profile_status(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r record;
begin
  if not public.is_admin() then raise exception 'Sem permissão.'; end if;
  if p_status not in ('pendente','aprovado','recusado') then raise exception 'Status inválido.'; end if;
  if p_id = auth.uid() then raise exception 'Você não pode alterar a própria conta.'; end if;
  update profiles set status = p_status where id = p_id;
  if p_status in ('aprovado','recusado') then
    update profiles set status = p_status where sponsor_id = p_id and status = 'pendente';
  end if;
  if p_status = 'aprovado' then
    perform public.match_pending_invites(p_id);
    for r in select id from profiles where sponsor_id = p_id and status = 'aprovado' loop perform public.match_pending_invites(r.id); end loop;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_set_profile_status(uuid,text) from public, anon;
grant execute on function public.admin_set_profile_status(uuid,text) to authenticated;
