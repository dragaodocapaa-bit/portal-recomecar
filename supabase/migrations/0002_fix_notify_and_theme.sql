-- 0002 — para o banco JÁ CRIADO (pode rodar mais de uma vez).
-- 1) Corrige o erro ao criar/editar eventos e publicações (função de notificações).
-- 2) Troca a cor de destaque padrão para cinza (tema preto, branco e cinza).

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

update public.app_settings set value = '#9A9A9A' where key = 'accent_color';
