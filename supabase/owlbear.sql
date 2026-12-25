-- Plugin do Owlbear: rodar uma vez no SQL Editor do Projeto Players (drkcfrhjgkztdtneuofr).
-- Só cria três funções. Não altera tabelas, políticas nem dados.
-- Para desfazer:
--   drop function public.condicoes_owlbear();
--   drop function public.owlbear_recurso(text, text, integer, integer, integer);
--   drop function public.owlbear_condicao(text, uuid, uuid, boolean);
begin;

-- 1) Lista de condições, lida sem login: as do Códice e as de jogadores que o Mestre
--    aprovou e deixou ativas. Quem enviou a condição continua privado.
create or replace function public.condicoes_owlbear()
returns table (id uuid, nome text, descricao text, liberada boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nome, c.descricao, c.liberada
  from public.condicoes c
  where c.status = 'aprovada' and (c.origem = 'compendio' or c.liberada)
  order by c.nome;
$$;
revoke execute on function public.condicoes_owlbear() from public;
grant execute on function public.condicoes_owlbear() to anon, authenticated;

-- 2) Muda PV ou PM de uma ficha, e nada mais. Só o dono da ficha ou o Mestre.
--    p_delta negativo gasta (temporário primeiro); positivo recupera até o máximo.
--    p_atual e p_temp definem o valor direto.
create or replace function public.owlbear_recurso(
  p_ficha text, p_recurso text,
  p_delta integer default null, p_atual integer default null, p_temp integer default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  f record;
  r jsonb;
  i integer;
  v_atual integer;
  v_temp integer;
  v_max integer;
  v_gasto integer;
  v_chave text;
begin
  select x.owner_id, x.vida_atual, x.vida_temp, x.conteudo_dinamico, x.pv_base_nivel_1, x.pv_por_nivel, x.nivel
    into f from public.fichas x where x.id = p_ficha for update;
  if not found or auth.uid() is null
     or not (f.owner_id is not distinct from auth.uid() or public.eh_mestre()) then
    raise exception 'Sem permissão para mudar esta ficha' using errcode = '42501';
  end if;
  -- limite folgado: evita estourar integer com número digitado por engano
  if greatest(abs(coalesce(p_delta, 0)::bigint), coalesce(p_atual, 0), coalesce(p_temp, 0)) > 1000000 then
    raise exception 'Valor grande demais' using errcode = '22003';
  end if;

  if p_recurso = 'pv' then
    v_atual := greatest(0, coalesce(f.vida_atual, 0));
    v_temp := greatest(0, coalesce(f.vida_temp, 0));
    select s.pv_max into v_max from public.ficha_resumo_combate s where s.ficha_id = p_ficha;
    v_max := coalesce(v_max, coalesce(f.pv_base_nivel_1, 0)
      + coalesce(f.pv_por_nivel, 0) * greatest(0, coalesce(f.nivel, 1) - 1));
  elsif p_recurso = 'pm' then
    -- a mana é o primeiro recurso chamado PM ou Mana, como em pm-ficha.js
    select (e.n - 1)::integer, e.v into i, r
      from jsonb_array_elements(case when jsonb_typeof(f.conteudo_dinamico::jsonb -> 'recursos') = 'array'
        then f.conteudo_dinamico::jsonb -> 'recursos' else '[]'::jsonb end) with ordinality as e(v, n)
      where lower(coalesce(e.v ->> 'name', e.v ->> 'nome', '')) ~ '(^|[^a-z])(pm|mana)([^a-z]|$)'
      order by e.n limit 1;
    if i is null then
      raise exception 'Esta ficha não tem um recurso de PM' using errcode = 'P0002';
    end if;
    v_chave := case when r ? 'current' or not r ? 'atual' then 'current' else 'atual' end;
    v_atual := greatest(0, coalesce(floor(nullif(r ->> v_chave, '')::numeric), 0));
    v_temp := greatest(0, coalesce(floor(nullif(r ->> 'temp', '')::numeric), 0));
    v_max := coalesce(floor(nullif(coalesce(r ->> 'max', r ->> 'maximo'), '')::numeric), v_atual);
  else
    raise exception 'Recurso desconhecido' using errcode = '22023';
  end if;

  if p_delta < 0 then
    v_gasto := least(v_temp, -p_delta);
    v_temp := v_temp - v_gasto;
    v_atual := greatest(0, v_atual + p_delta + v_gasto);
  elsif p_delta > 0 then
    -- quem já está acima do máximo não perde nada ao curar
    v_atual := greatest(v_atual, least(v_max, v_atual + p_delta));
  end if;
  if p_atual is not null then v_atual := least(greatest(0, p_atual), greatest(v_max, v_atual)); end if;
  if p_temp is not null then v_temp := greatest(0, p_temp); end if;

  if p_recurso = 'pv' then
    update public.fichas set vida_atual = v_atual, vida_temp = v_temp, updated_at = now() where id = p_ficha;
  else
    update public.fichas
      set conteudo_dinamico = jsonb_set(conteudo_dinamico::jsonb, array['recursos', i::text],
            r || jsonb_build_object(v_chave, v_atual, 'temp', v_temp)),
          updated_at = now()
      where id = p_ficha;
  end if;
end $$;
revoke execute on function public.owlbear_recurso(text, text, integer, integer, integer) from public, anon;
grant execute on function public.owlbear_recurso(text, text, integer, integer, integer) to authenticated;

-- 3) Põe ou tira uma condição da ficha. O jogador só põe as que o Mestre liberou,
--    como já é no site; o Mestre põe qualquer uma aprovada.
--    p_linha serve para condições da ficha que perderam o vínculo com a lista.
create or replace function public.owlbear_condicao(
  p_ficha text, p_condicao uuid, p_linha uuid, p_ativa boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_mestre boolean := public.eh_mestre();
begin
  if auth.uid() is null or not (v_mestre or exists (
    select 1 from public.fichas f where f.id = p_ficha and f.owner_id = auth.uid())) then
    raise exception 'Sem permissão para mudar esta ficha' using errcode = '42501';
  end if;
  if p_ativa then
    insert into public.ficha_condicoes (ficha_id, condicao_id, nome, descricao, efeitos)
      select p_ficha, c.id, c.nome, c.descricao, c.efeitos from public.condicoes c
      where c.id = p_condicao and c.status = 'aprovada' and (c.liberada or v_mestre)
      on conflict (ficha_id, condicao_id) do nothing;
    if not found and not exists (
      select 1 from public.ficha_condicoes x where x.ficha_id = p_ficha and x.condicao_id = p_condicao) then
      raise exception 'Condição não liberada pelo Mestre' using errcode = '42501';
    end if;
  else
    delete from public.ficha_condicoes x
      where x.ficha_id = p_ficha and (x.condicao_id = p_condicao or x.id = p_linha);
  end if;
end $$;
revoke execute on function public.owlbear_condicao(text, uuid, uuid, boolean) from public, anon;
grant execute on function public.owlbear_condicao(text, uuid, uuid, boolean) to authenticated;

commit;
