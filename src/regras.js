// Regras puras de PV, PM e condições. Não conhecem Owlbear nem Supabase.

export const VISIBILIDADES = ["todos", "barra", "mestre"];

export const estadoVazio = () => ({
  v: 1,
  pv: { atual: 0, max: 0, temp: 0 },
  pm: { atual: 0, max: 0, temp: 0 },
  condicoes: [],
  // quem vê PV e PM: todos | barra (jogadores sem números) | mestre
  visivel: "todos",
  // ficha do site ligada ao token: { tipo: "jogador" | "npc" | "monstro", id, nome, copia }
  // copia: a ficha só dá os valores iniciais e a vida fica no token (vários goblins, um só modelo)
  vinculo: null,
  // repete `vinculo` como booleano porque os filtros de menu do Owlbear só comparam valores
  temFicha: false, ini: null,
});

const inteiro = v => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : 0;
};
const entre = (n, min, max) => Math.min(max, Math.max(min, n));

function normalizarVinculo(v) {
  return v && ["jogador", "npc", "monstro"].includes(v.tipo) && v.id
    ? { tipo: v.tipo, id: String(v.id), nome: String(v.nome ?? ""), copia: v.tipo === "monstro" || (v.tipo === "npc" && v.copia === true) } : null;
}

function normalizarRecurso(r) {
  const max = Math.max(0, inteiro(r?.max));
  return { max, atual: entre(inteiro(r?.atual), 0, max), temp: Math.max(0, inteiro(r?.temp)) };
}

export function normalizar(bruto) {
  const e = bruto && typeof bruto === "object" ? bruto : {};
  const vinculo = normalizarVinculo(e.vinculo);
  const vistos = new Set();
  const condicoes = (Array.isArray(e.condicoes) ? e.condicoes : [])
    .filter(c => c && typeof c.nome === "string" && c.nome && !vistos.has(c.id) && vistos.add(c.id))
    .map(c => ({ id: String(c.id), nome: c.nome }));
  return {
    v: 1,
    pv: normalizarRecurso(e.pv),
    pm: normalizarRecurso(e.pm),
    condicoes,
    visivel: VISIBILIDADES.includes(e.visivel) ? e.visivel : "todos",
    vinculo,
    temFicha: vinculo !== null,
    // bônus de iniciativa da ficha; null quando a ficha ainda não publicou
    ini: vinculo && Number.isFinite(e.ini) ? e.ini : null,
  };
}

/** Negativo gasta (temporário primeiro); positivo recupera até o máximo. */
export function aplicarDelta(recurso, delta) {
  const r = normalizarRecurso(recurso);
  const d = inteiro(delta);
  if (d >= 0) return { ...r, atual: Math.min(r.max, r.atual + d) };
  const doTemp = Math.min(r.temp, -d);
  return { ...r, temp: r.temp - doTemp, atual: Math.max(0, r.atual + d + doTemp) };
}

/** Define um campo digitado. Ao definir o primeiro máximo, o atual começa cheio. */
export function definirCampo(recurso, campo, valor) {
  const r = normalizarRecurso(recurso);
  const novo = { ...r, [campo]: Math.max(0, inteiro(valor)) };
  if (campo === "max" && r.max === 0) novo.atual = novo.max;
  // digitar um atual acima do máximo num token sem máximo cria os dois
  if (campo === "atual" && r.max === 0) novo.max = novo.atual;
  return normalizarRecurso(novo);
}

export const porCondicao = (estado, c) => estado.condicoes.some(x => x.id === c.id)
  ? estado
  : { ...estado, condicoes: [...estado.condicoes, { id: c.id, nome: c.nome }] };

export const tirarCondicao = (estado, id) =>
  ({ ...estado, condicoes: estado.condicoes.filter(c => c.id !== id) });

/** Aplica uma ação do painel ao estado. Ações: delta, campo, por, tirar, visivel. */
export function aplicarAcao(e, a) {
  switch (a.tipo) {
    case "delta": return { ...e, [a.recurso]: aplicarDelta(e[a.recurso], a.valor) };
    // `inicio` é o recurso como estava quando a pessoa começou a digitar
    case "campo": return { ...e, [a.recurso]: definirCampo(a.inicio ?? e[a.recurso], a.campo, a.valor) };
    case "por": return porCondicao(e, a.condicao);
    case "tirar": return tirarCondicao(e, a.id);
    case "visivel": return { ...e, visivel: a.valor };
    default: throw new Error(`Ação desconhecida: ${a.tipo}`);
  }
}

const norm = r => semAcento(r?.name ?? r?.nome);
/** O recurso de mana de uma ficha do site: o primeiro chamado PM ou Mana. */
export const acharMana = recursos => (Array.isArray(recursos) ? recursos : []).find(r => /(^|[^a-z])(pm|mana)([^a-z]|$)/.test(norm(r))) ?? null;

/** Converte valores da ficha em recurso. Máximo menor que o atual é estimativa ruim: vale o atual. */
export function recursoDaFicha(atual, max, temp) {
  const a = Math.max(0, inteiro(atual));
  return { atual: a, max: Math.max(a, inteiro(max)), temp: Math.max(0, inteiro(temp)) };
}
export const manaDaFicha = recursos => {
  const r = acharMana(recursos);
  return r ? recursoDaFicha(r.current ?? r.atual, r.max ?? r.maximo, r.temp) : recursoDaFicha(0, 0, 0);
};
export const vidaDaFicha = (f, pvMax) => recursoDaFicha(f.vida_atual,
  pvMax ?? f.vida_max ?? inteiro(f.pv_base_nivel_1) + inteiro(f.pv_por_nivel) * Math.max(0, (inteiro(f.nivel) || 1) - 1), f.vida_temp);

/** Monstro não publica resumo: vale "Iniciativa +X" escrito nas perícias, senão o modificador de Destreza. */
export function iniciativaDoMonstro(f) {
  const escrito = /iniciativa[\s:]*([+-]?\s*\d+)/.exec(semAcento(f?.pericias ?? "").replace(/[−–]/g, "-"));
  if (escrito) return Number(escrito[1].replace(/\s/g, ""));
  const des = parseInt(f?.destreza, 10);
  return Math.floor(((Number.isFinite(des) ? des : 10) - 10) / 2);
}

/** O que este jogador pode ver de PV e PM: "tudo", "barra" ou "nada". */
export const oQueVe = (estado, ehMestre) =>
  ehMestre || estado.visivel === "todos" ? "tudo" : estado.visivel === "barra" ? "barra" : "nada";

/** Nome para comparar token e ficha: "Goblin 3" e "goblin" são o mesmo. */
export const nomeBase = nome => semAcento(nome).trim().replace(/[\s#(]*\d+\)?$/, "");

/** Pares [token, ficha] que dá para ligar sem dúvida: token ainda vazio e um só nome igual entre as fichas. */
export function paresPeloNome(tokens, fichas) {
  const porNome = new Map();
  for (const f of fichas) porNome.set(nomeBase(f.nome), [...porNome.get(nomeBase(f.nome)) ?? [], f]);
  return tokens.filter(t => !t.estado.vinculo && !t.estado.pv.max && !t.estado.pm.max && nomeBase(t.nome))
    .map(t => [t, porNome.get(nomeBase(t.nome)) ?? []]).filter(([, l]) => l.length === 1).map(([t, [f]]) => [t, f]);
}

export const semAcento = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const chaveDoNome = nome => semAcento(nome).trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
