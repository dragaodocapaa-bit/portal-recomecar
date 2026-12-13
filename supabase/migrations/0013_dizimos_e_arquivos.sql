-- 0013 — Dízimos (registro mensal por membro) e Arquivos da administração (pastas + upload).
-- Pode rodar mais de uma vez.
--
-- DÍZIMOS
--  * public.tithes: um registro por membro e por mês (ref_month = dia 1 do mês) com o valor.
--  * Só administradores COM permissão financeira leem/gravam (policy usa has_finance()), igual ao financeiro.
--  * member_name guarda o nome na hora do registro: se a conta do membro for excluída, o histórico e os totais continuam.
--
-- ARQUIVOS
--  * public.file_folders (árvore de pastas) e public.file_items (arquivos). Só administradores.
--  * "Somente financeiro" (finance_only): pasta/arquivo visível apenas para quem tem permissão financeira.
--    Subpastas e arquivos criados dentro de uma pasta "somente financeiro" herdam a restrição.
--  * Os arquivos ficam no bucket PRIVADO "arquivos". O acesso é sempre pelo servidor (link temporário de 60 s),
--    depois de conferir a permissão — o bucket não tem policy para usuários comuns.

-- ============ DÍZIMOS ============
create table if not exists public.tithes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.profiles(id) on delete set null,
  member_name text not null,
  ref_month date not null check (ref_month = date_trunc('month', ref_month)::date),
  amount numeric(12,2) not null check (amount > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id, ref_month)
);
create index if not exists tithes_ref_month_idx on public.tithes (ref_month);
create index if not exists tithes_member_idx on public.tithes (member_id);
alter table public.tithes enable row level security;
drop policy if exists tithes_all on public.tithes;
create policy tithes_all on public.tithes for all to authenticated using (has_finance()) with check (has_finance());

drop trigger if exists audit_tithes on public.tithes;
create trigger audit_tithes after insert or update or delete on public.tithes for each row execute function public.audit();

-- A auditoria de dízimos é tão sigilosa quanto a do financeiro.
drop policy if exists audit_read on public.audit_logs;
create policy audit_read on public.audit_logs for select to authenticated
  using (is_admin() and (table_name not like 'financial%' and table_name <> 'tithes' or has_finance()));

-- ============ ARQUIVOS ============
create table if not exists public.file_folders (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.file_folders(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  finance_only boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists file_folders_name_uq
  on public.file_folders (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index if not exists file_folders_parent_idx on public.file_folders (parent_id);

create table if not exists public.file_items (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid references public.file_folders(id) on delete cascade, -- null = raiz
  name text not null check (char_length(name) between 1 and 200),
  storage_path text not null unique,
  size_bytes bigint not null default 0,
  mime_type text,
  finance_only boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists file_items_folder_idx on public.file_items (folder_id);

alter table public.file_folders enable row level security;
alter table public.file_items enable row level security;
drop policy if exists ff_all on public.file_folders;
create policy ff_all on public.file_folders for all to authenticated
  using (is_admin() and (not finance_only or has_finance()))
  with check (is_admin() and (not finance_only or has_finance()));
drop policy if exists fi_all on public.file_items;
create policy fi_all on public.file_items for all to authenticated
  using (is_admin() and (not finance_only or has_finance()))
  with check (is_admin() and (not finance_only or has_finance()));

-- Bucket privado (25 MB por arquivo; PDF, Office, CSV, texto, imagens e ZIP).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (
  'arquivos', 'arquivos', false, 26214400,
  array['application/pdf',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'text/csv','text/plain','application/zip',
        'image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
