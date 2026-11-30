-- 0004 — Exclusão de conta pelo admin (pode rodar mais de uma vez). Rode depois da 0003.
-- Apaga o login (auth.users) e o perfil. Regras de proteção:
--  - não exclui a própria conta nem contas de administradores (remova o acesso admin antes);
--  - se a pessoa é responsável de uma família que tem OUTRAS contas vinculadas, bloqueia (troque o responsável antes);
--  - se a família não tem outras contas, a família e seus integrantes são excluídos junto;
--  - publicações, avisos, eventos e lançamentos criados pela pessoa são mantidos (autor fica em branco);
--  - se a pessoa era só integrante de uma família, o registro dela na família permanece, sem conta vinculada.
create or replace function public.admin_delete_account(p_id uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Sem permissão.'; end if;
  if p_id = auth.uid() then return jsonb_build_object('ok', false, 'error', 'Você não pode excluir a própria conta.'); end if;
  if exists(select 1 from admin_permissions where user_id = p_id) then
    return jsonb_build_object('ok', false, 'error', 'Esta conta é de um administrador. Remova o acesso de administrador antes de excluir.');
  end if;
  if exists(select 1 from families f join family_members fm on fm.family_id = f.id
             where f.guardian_id = p_id and fm.profile_id is not null and fm.profile_id <> p_id) then
    return jsonb_build_object('ok', false, 'error', 'Esta pessoa é responsável por uma família com outras contas. Troque o responsável antes de excluir.');
  end if;
  update posts set created_by = null where created_by = p_id;
  update announcements set created_by = null where created_by = p_id;
  update events set created_by = null where created_by = p_id;
  update financial_transactions set created_by = null where created_by = p_id;
  update admin_permissions set created_by = null where created_by = p_id;
  update family_join_requests set decided_by = null where decided_by = p_id;
  delete from families where guardian_id = p_id;
  delete from auth.users where id = p_id;        -- o perfil e pedidos da pessoa saem em cascata
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;
