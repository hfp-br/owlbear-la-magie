-- Lista de condições para o plugin do Owlbear, que lê sem login.
-- Entram as do Códice e as de jogadores que o Mestre aprovou e deixou ativas.
-- Só devolve id, nome e descrição: quem enviou a condição continua privado.
-- Não altera tabelas, dados nem políticas. Para desfazer:
--   drop function public.condicoes_owlbear();
create or replace function public.condicoes_owlbear()
returns table (id uuid, nome text, descricao text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.nome, c.descricao
  from public.condicoes c
  where c.status = 'aprovada' and (c.origem = 'compendio' or c.liberada)
  order by c.nome;
$$;

revoke execute on function public.condicoes_owlbear() from public;
grant execute on function public.condicoes_owlbear() to anon, authenticated;
