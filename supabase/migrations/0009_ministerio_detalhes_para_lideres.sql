-- 0009 — Quem respondeu (nomes e horário) e quem ainda não respondeu: só líderes do ministério e administradores.
-- Participantes comuns veem apenas as contagens. Pode rodar mais de uma vez (substitui a função da 0008).
create or replace function public.ministry_feed(p_ministry uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_mgr boolean;
begin
  if not (is_admin() or (is_approved() and is_ministry_member(p_ministry))) then return '[]'::jsonb; end if;
  v_mgr := is_admin() or is_ministry_leader(p_ministry);
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select p.id, p.kind, p.title, p.body, p.event_at, p.location, p.multiple, p.closes_at, p.created_at,
             coalesce(a.full_name, '') as author,
             (select coalesce(jsonb_agg(jsonb_build_object(
                'id', o.id, 'label', o.label,
                'count', (select count(*) from ministry_votes v where v.option_id = o.id),
                'mine', exists (select 1 from ministry_votes v where v.option_id = o.id and v.profile_id = auth.uid()),
                'voters', case when v_mgr then
                   (select coalesce(jsonb_agg(jsonb_build_object('name', pr.full_name, 'at', v.created_at) order by pr.full_name), '[]'::jsonb)
                      from ministry_votes v join profiles pr on pr.id = v.profile_id where v.option_id = o.id)
                   else '[]'::jsonb end
              ) order by o.position), '[]'::jsonb) from ministry_poll_options o where o.post_id = p.id) as options,
             case when v_mgr and p.kind <> 'aviso' then
               (select coalesce(jsonb_agg(pr.full_name order by pr.full_name), '[]'::jsonb)
                  from ministry_members mm join profiles pr on pr.id = mm.profile_id
                 where mm.ministry_id = p.ministry_id and pr.active
                   and not exists (select 1 from ministry_votes v where v.post_id = p.id and v.profile_id = mm.profile_id))
               else '[]'::jsonb end as pending
        from ministry_posts p left join profiles a on a.id = p.author_id
       where p.ministry_id = p_ministry
    ) x), '[]'::jsonb);
end $$;
revoke all on function public.ministry_feed(uuid) from public, anon;
grant execute on function public.ministry_feed(uuid) to authenticated;
