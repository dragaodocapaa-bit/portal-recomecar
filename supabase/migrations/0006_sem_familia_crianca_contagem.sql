-- 0006 — Remove o cadastro de famílias do fluxo público, identifica crianças e conta homens/mulheres/crianças.
-- Rode depois da 0005. Pode rodar mais de uma vez. NÃO apaga nenhuma tabela nem dado de família já existente
-- (as tabelas families / family_members continuam no banco, só não são mais usadas pelo site).

alter table public.profiles add column if not exists gender text check (gender in ('M','F'));
alter table public.profiles add column if not exists guardian_email text;   -- preenchido só quando é criança (menor de 12): e-mail real do responsável
create index if not exists profiles_guardian_email_idx on public.profiles (lower(guardian_email));

-- Novo usuário: perfil individual. A criança é detectada AQUI, no banco, pela data de nascimento (o navegador não decide).
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare m jsonb := coalesce(new.raw_user_meta_data,'{}'::jsonb); bd date; kid boolean;
begin
  begin bd := nullif(m->>'birth_date','')::date; exception when others then bd := null; end;
  kid := bd is not null and bd > (current_date - interval '12 years');
  insert into profiles(id, full_name, email, birth_date, phone, address, cep, city, state, avatar_url, status, gender, guardian_email)
  values (new.id, coalesce(nullif(m->>'full_name',''), split_part(new.email,'@',1)), new.email, bd,
    m->>'phone', m->>'address', m->>'cep', m->>'city', m->>'state', nullif(m->>'avatar_url',''), 'pendente',
    case when m->>'gender' in ('M','F') then m->>'gender' end,
    case when kid then lower(nullif(m->>'guardian_email','')) end);
  perform public.grant_bootstrap_admin(new.id, new.email, new.email_confirmed_at);
  return new;
end $$;

-- Pela API, ninguém (exceto admin) altera o e-mail do responsável
create or replace function public.guard_profile() returns trigger language plpgsql set search_path=public as $$
begin
  if current_user in ('authenticated','anon') and not public.is_admin() then
    new.active := old.active; new.email := old.email; new.created_at := old.created_at; new.id := old.id; new.status := old.status;
    new.sponsor_id := old.sponsor_id; new.guardian_email := old.guardian_email;
  end if;
  return new;
end $$;

-- Contagem da igreja: SÓ ADMIN. Criança = menor de 12 anos (ou com e-mail de responsável); o restante por sexo informado.
create or replace function public.church_counts() returns table(men int, women int, children int, unknown int, total int)
language sql stable security definer set search_path=public as $$
  with p as (
    select gender, (guardian_email is not null or (birth_date is not null and birth_date > current_date - interval '12 years')) as kid
      from profiles where active and status = 'aprovado'
  )
  select count(*) filter (where not kid and gender = 'M')::int,
         count(*) filter (where not kid and gender = 'F')::int,
         count(*) filter (where kid)::int,
         count(*) filter (where not kid and gender is null)::int,
         count(*)::int
    from p where public.is_admin() $$;
revoke all on function public.church_counts() from public, anon;
grant execute on function public.church_counts() to authenticated;
