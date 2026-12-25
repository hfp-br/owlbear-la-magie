// Regras puras de PV, PM e condições. Não conhecem Owlbear nem Supabase.

export const VISIBILIDADES = ["todos", "barra", "mestre"];

export const estadoVazio = () => ({
  v: 1,
  pv: { atual: 0, max: 0, temp: 0 },
  pm: { atual: 0, max: 0, temp: 0 },
  condicoes: [],
  // quem vê PV e PM: todos | barra (jogadores sem números) | mestre
  visivel: "todos",
  // reservado para ligar o token a uma ficha do site (versão 2)
  fichaId: null,
});

const inteiro = v => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : 0;
};
const entre = (n, min, max) => Math.min(max, Math.max(min, n));

function normalizarRecurso(r) {
  const max = Math.max(0, inteiro(r?.max));
  return { max, atual: entre(inteiro(r?.atual), 0, max), temp: Math.max(0, inteiro(r?.temp)) };
}

export function normalizar(bruto) {
  const e = bruto && typeof bruto === "object" ? bruto : {};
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
    fichaId: e.fichaId ?? null,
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

/** O que este jogador pode ver de PV e PM: "tudo", "barra" ou "nada". */
export const oQueVe = (estado, ehMestre) =>
  ehMestre || estado.visivel === "todos" ? "tudo" : estado.visivel === "barra" ? "barra" : "nada";

export const semAcento = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const chaveDoNome = nome => semAcento(nome).trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
