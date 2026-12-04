-- 0010 — Agenda de reuniões dos ministérios.
--  * Participante de ministério: vê as reuniões do(s) PRÓPRIO(s) ministério(s) (e pode confirmar presença).
--  * Líder de qualquer ministério: além das suas, vê as reuniões dos OUTROS ministérios só como informação
--    (ministério, título, data e local — sem descrição e sem confirmar presença), para evitar choque de datas.
--  * Membro comum da igreja: não vê nenhuma reunião de ministério.
-- Pode rodar mais de uma vez.
create or replace function public.ministry_agenda(p_from timestamptz, p_to timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare v_leader boolean;
begin
  if auth.uid() is null or not is_approved() then return '[]'::jsonb; end if;
  select exists (select 1 from ministry_members where profile_id = auth.uid() and role = 'lider') into v_leader;
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.event_at) from (
      select p.id, p.ministry_id, m.name as ministry, p.title, p.event_at, p.location,
             mine.x as mine, case when mine.x then p.body end as body
        from ministry_posts p
        join ministries m on m.id = p.ministry_id
        cross join lateral (select exists (select 1 from ministry_members mm where mm.ministry_id = p.ministry_id and mm.profile_id = auth.uid()) as x) mine
       where p.kind = 'reuniao' and p.event_at >= p_from and (p_to is null or p.event_at < p_to) and (mine.x or v_leader)
       order by p.event_at limit 1000
    ) r), '[]'::jsonb);
end $$;
revoke all on function public.ministry_agenda(timestamptz, timestamptz) from public, anon;
grant execute on function public.ministry_agenda(timestamptz, timestamptz) to authenticated;
