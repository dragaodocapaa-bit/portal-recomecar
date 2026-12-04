-- 0011 — E-mails de eventos e lembretes.
--  * profiles.notify_email: cada pessoa pode desligar os e-mails em Perfil (padrão: ligado).
--  * email_log: guarda quais lembretes já foram enviados, para não repetir (só o servidor acessa).
-- Pode rodar mais de uma vez.
alter table public.profiles add column if not exists notify_email boolean not null default true;

create table if not exists public.email_log (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  ref_id uuid not null,
  sent_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, ref_id)
);
alter table public.email_log enable row level security;  -- sem políticas: apenas a chave de serviço (servidor) acessa
