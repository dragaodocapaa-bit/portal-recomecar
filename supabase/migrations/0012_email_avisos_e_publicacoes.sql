-- 0012 — E-mail para avisos e publicações da igreja (os de ministério já têm o deles).
--  * announcements.event_at: data/hora opcional do aviso, usada para os lembretes (1 dia e poucas horas antes).
--  * announcements.notify_email / posts.notify_email: se o admin marcou "Avisar todos por e-mail".
--    (Publicações já têm data e horário do evento: event_date / event_time.)
-- O controle do que já foi enviado fica na tabela email_log (criada na 0011).
-- Pode rodar mais de uma vez.
alter table public.announcements add column if not exists event_at timestamptz;
alter table public.announcements add column if not exists notify_email boolean not null default false;
alter table public.posts         add column if not exists notify_email boolean not null default false;
