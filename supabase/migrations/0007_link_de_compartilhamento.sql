-- 0007 — Link de compartilhamento para publicações, avisos e eventos.
-- Cada item ganha um link próprio (/c/<código>) que abre SEM login, e uma visibilidade:
--   'membros' = aparece no portal para todos os membros (como era antes)
--   'link'    = escondido dos membros; só quem tem o link vê (admin continua vendo no painel)
-- Pode rodar mais de uma vez. Itens que já existem continuam como 'membros'.

alter table public.posts         add column if not exists visibility text not null default 'membros' check (visibility in ('membros','link'));
alter table public.announcements add column if not exists visibility text not null default 'membros' check (visibility in ('membros','link'));
alter table public.events        add column if not exists visibility text not null default 'membros' check (visibility in ('membros','link'));

alter table public.posts         add column if not exists share_token text;
alter table public.announcements add column if not exists share_token text;
alter table public.events        add column if not exists share_token text;
update public.posts         set share_token = replace(gen_random_uuid()::text,'-','') where share_token is null;
update public.announcements set share_token = replace(gen_random_uuid()::text,'-','') where share_token is null;
update public.events        set share_token = replace(gen_random_uuid()::text,'-','') where share_token is null;
alter table public.posts         alter column share_token set default replace(gen_random_uuid()::text,'-',''), alter column share_token set not null;
alter table public.announcements alter column share_token set default replace(gen_random_uuid()::text,'-',''), alter column share_token set not null;
alter table public.events        alter column share_token set default replace(gen_random_uuid()::text,'-',''), alter column share_token set not null;
create unique index if not exists posts_share_token_key         on public.posts (share_token);
create unique index if not exists announcements_share_token_key on public.announcements (share_token);
create unique index if not exists events_share_token_key        on public.events (share_token);

-- Membros só enxergam o que é 'membros'. Admin enxerga tudo.
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated
  using ((published_at <= now() and is_approved() and visibility = 'membros') or is_admin());
drop policy if exists ann_read on public.announcements;
create policy ann_read on public.announcements for select to authenticated
  using ((published_at <= now() and (expires_at is null or expires_at > now()) and is_approved() and visibility = 'membros') or is_admin());
drop policy if exists evt_read on public.events;
create policy evt_read on public.events for select to authenticated
  using ((is_approved() and visibility = 'membros') or is_admin());

-- Item "só com o link" NÃO gera notificação para os membros
create or replace function public.notify_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.visibility <> 'membros' then return new; end if;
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

-- Abre UM item pelo código do link, sem login. Só devolve os campos que aparecem na prévia pública.
create or replace function public.shared_item(p_token text) returns jsonb
language sql stable security definer set search_path=public as $$
  select case when p_token is null or length(p_token) <> 32 then null else coalesce(
    (select jsonb_build_object('kind','publicacao','title',title,'description',description,'image',cover_url,'category',category,
        'event_date',event_date,'event_time',to_char(event_time,'HH24:MI'),'cta_label',cta_label,'cta_url',cta_url)
       from posts where share_token = p_token),
    (select jsonb_build_object('kind','aviso','title',title,'description',body,'image',image_url,'category',category,'priority',priority)
       from announcements where share_token = p_token),
    (select jsonb_build_object('kind','evento','title',title,'description',description,'image',image_url,'category',category,
        'starts_at',starts_at,'ends_at',ends_at,'location',location,'responsible',responsible,'status',status)
       from events where share_token = p_token)) end $$;
revoke all on function public.shared_item(text) from public;
grant execute on function public.shared_item(text) to anon, authenticated;
