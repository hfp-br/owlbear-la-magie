// O que é um clima: valores, limites, climas prontos e a soma dos filtros. Sem dependências.
export const MAX_ATIVOS = 3;
export const MAX_SALVOS = 15;

export const FORMAS = {
  nada: "Sem partículas", gota: "Gota", floco: "Floco", cinza: "Cinza", brasa: "Brasa", petala: "Pétala",
  areia: "Areia", runa: "Runa", bolha: "Bolha",
};

// [padrão, máximo]; o mínimo é sempre 0
export const NUMEROS = {
  quantidade: [50, 100], tamanho: [40, 100], velocidade: [40, 100], direcao: [100, 359], brilho: [0, 100],
  nevoa: [0, 100], raios: [0, 100], chao: [0, 100],
  filtro: [0, 100], cinza: [0, 100], escuro: [0, 100], borda: [0, 100], tremor: [0, 100],
};

// Níveis rápidos, de 1 a 4. O 2 é o clima como foi montado nos ajustes finos.
export const NIVEIS = {
  intensidade: ["Fraca", "Média", "Forte", "Extrema"],
  vento: ["Calmo", "Normal", "Forte", "Vendaval"],
};
const CORES = { cor1: "#c9dcec", cor2: "#ffffff", cor3: "#8b9aa8", corFiltro: "#8094b0" };

const numero = (v, [padrao, max]) => Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : padrao;

/** Completa e limita um clima vindo da cena, da sala ou do editor. */
export function normalizar(c = {}) {
  const r = {
    id: typeof c?.id === "string" && c.id ? c.id : "sem-id",
    nome: (typeof c?.nome === "string" && c.nome.trim().slice(0, 40)) || "Sem nome",
    forma: Object.hasOwn(FORMAS, c?.forma) ? c.forma : "gota",
    // só da versão 0.6.0, que guardava na cena a lista de mapas; `distribuir` leva para os mapas
    onde: Array.isArray(c?.onde) ? c.onde.filter(i => typeof i === "string") : null,
  };
  for (const k in NIVEIS) r[k] = [1, 2, 3, 4].includes(c?.[k]) ? c[k] : 2;
  for (const k in CORES) r[k] = /^#[0-9a-f]{6}$/i.test(c?.[k]) ? c[k].toLowerCase() : CORES[k];
  for (const k in NUMEROS) r[k] = numero(c?.[k], NUMEROS[k]);
  return r;
}

export const lerLista = (v, max) => (Array.isArray(v) ? v : []).slice(0, max).map(normalizar);

export const PRONTOS = [
  { id: "sangue", nome: "Chuva de sangue", forma: "gota", cor1: "#d3141c", cor2: "#ff5a4a", cor3: "#5c0508", corFiltro: "#c22a26", quantidade: 65, tamanho: 45, velocidade: 50, direcao: 105, nevoa: 12, chao: 55, filtro: 35, escuro: 22, borda: 35 },
  { id: "mana", nome: "Tempestade de mana", forma: "runa", cor1: "#7fd8ff", cor2: "#b26bff", cor3: "#4a2a9c", corFiltro: "#6a55d8", quantidade: 45, tamanho: 45, velocidade: 25, direcao: 300, brilho: 85, nevoa: 35, raios: 55, filtro: 30, escuro: 25, borda: 30, tremor: 12 },
  { id: "cinzas", nome: "Cinzas", forma: "cinza", cor1: "#a29c95", cor2: "#5d5853", cor3: "#6e6963", corFiltro: "#8d8378", quantidade: 60, tamanho: 40, velocidade: 18, direcao: 110, nevoa: 30, chao: 30, filtro: 15, cinza: 70, escuro: 20, borda: 25 },
  { id: "miasma", nome: "Miasma", forma: "bolha", cor1: "#b6e05a", cor2: "#6fa83a", cor3: "#5f8a2c", corFiltro: "#7fa03c", quantidade: 25, tamanho: 30, velocidade: 10, direcao: 280, brilho: 20, nevoa: 80, chao: 20, filtro: 25, escuro: 15, borda: 20 },
  { id: "areia", nome: "Tempestade de areia", forma: "areia", cor1: "#e8c98d", cor2: "#c39a5b", cor3: "#c8a066", corFiltro: "#d8a75c", quantidade: 80, tamanho: 45, velocidade: 75, direcao: 12, nevoa: 65, filtro: 35, borda: 65 },
  { id: "vazio", nome: "Vazio", forma: "brasa", cor1: "#d9d2ff", cor2: "#6f5aa8", cor3: "#120c22", corFiltro: "#4b3f70", quantidade: 40, tamanho: 35, velocidade: 15, direcao: 270, brilho: 60, nevoa: 45, filtro: 15, cinza: 90, escuro: 35, borda: 75 },
  { id: "brasas", nome: "Brasas", forma: "brasa", cor1: "#ff9a3c", cor2: "#ff4a1c", cor3: "#4a2a20", corFiltro: "#e07a3a", quantidade: 50, tamanho: 35, velocidade: 30, direcao: 290, brilho: 90, nevoa: 20, filtro: 20, borda: 15 },
  { id: "chuva", nome: "Chuva", forma: "gota", quantidade: 60, tamanho: 40, velocidade: 55, chao: 25, corFiltro: "#7d92ad", cor3: "#4b5c6c", nevoa: 8, filtro: 15, escuro: 12 },
  { id: "tempestade", nome: "Tempestade", forma: "gota", cor2: "#dfe9ff", cor3: "#4b5a6b", corFiltro: "#5f7393", quantidade: 90, tamanho: 45, velocidade: 80, direcao: 115, nevoa: 25, raios: 60, chao: 45, filtro: 25, escuro: 30, borda: 25 },
  { id: "neve", nome: "Neve", forma: "floco", cor1: "#ffffff", cor2: "#dcebf7", cor3: "#e6eef5", corFiltro: "#a9c4de", quantidade: 65, tamanho: 40, velocidade: 15, direcao: 110, nevoa: 12, chao: 30, filtro: 12 },
  { id: "petalas", nome: "Pétalas", forma: "petala", cor1: "#f6b8cc", cor2: "#e88aa8", cor3: "#f3dbe2", corFiltro: "#f0b9c6", quantidade: 40, tamanho: 45, velocidade: 20, direcao: 30, filtro: 8 },
].map(normalizar);

export const rgb = hex => ({ x: parseInt(hex.slice(1, 3), 16) / 255, y: parseInt(hex.slice(3, 5), 16) / 255, z: parseInt(hex.slice(5, 7), 16) / 255 });

/** Aplica os níveis: menos é parte do valor, mais é um pedaço do que falta até o máximo. */
export function comNiveis(c) {
  const nivel = (v, n) => n === 1 ? v * 0.4 : n === 2 || !v ? v : v + (100 - v) * (n === 3 ? 0.3 : 0.6);
  const r = { ...c, camadas: c.intensidade + 1, rajada: [0.35, 1, 1.8, 3][c.vento - 1] };
  for (const k of ["quantidade", "nevoa", "raios"]) r[k] = nivel(c[k], c.intensidade);
  // o que cobre ou escurece o mapa cresce menos, para ele continuar legível
  for (const [k, passo] of [["chao", 0.15], ["filtro", 0.2], ["borda", 0.2], ["escuro", 0.1]]) r[k] = c.intensidade === 1 ? c[k] * 0.4 : Math.min(100, c[k] * (1 + passo * (c.intensidade - 2)));
  return r;
}

/** Separa o clima da cena toda do clima de cada mapa. `mapas`: [{ id, climas }]. */
export function distribuir(cena, mapas) {
  const presos = cena.filter(c => c.onde);
  return {
    cena: cena.filter(c => !c.onde),
    mapas: mapas.map(m => ({ id: m.id, climas: [...m.climas, ...presos.filter(c => c.onde.includes(m.id) && !m.climas.some(x => x.id === c.id)).map(c => ({ ...c, onde: null }))].slice(0, MAX_ATIVOS) })),
  };
}

/** Soma os filtros de vários climas num só, para a cena passar por um filtro apenas. */
export function somarFiltros(climas) {
  const junto = k => 1 - climas.reduce((n, c) => n * (1 - c[k] / 100), 1);
  const maior = k => Math.max(0, ...climas.map(c => c[k] / 100));
  const peso = climas.reduce((n, c) => n + c.filtro, 0);
  const cor = { x: 0, y: 0, z: 0 };
  for (const c of climas) { const v = rgb(c.corFiltro); for (const e in cor) cor[e] += v[e] * (peso ? c.filtro / peso : 1 / climas.length); }
  const f = { filtro: junto("filtro"), cinza: junto("cinza"), escuro: Math.min(junto("escuro"), Math.max(0.4, maior("escuro"))), borda: maior("borda"), tremor: maior("tremor"), corFiltro: cor };
  return f.filtro || f.cinza || f.escuro || f.borda || f.tremor ? f : null;
}
