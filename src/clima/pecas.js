// Decide quais efeitos cada pessoa desenha. Puro: devolve peças simples.
import { CHAO, diante, sombra, TOM, VEU } from "./efeitos.js";
import { comNiveis, rgb, somarFiltros } from "./modelo.js";

const f = v => v / 100;
const escurecer = c => ({ x: c.x * 0.5, y: c.y * 0.5, z: c.z * 0.5 });

/**
 * `lugares`: { cena: climas, mapas: [{ id, climas, largura }] }, largura em quadrados e só com os mapas que esta pessoa vê.
 * `modo`: "completo", "leve" ou "nenhum". Peça com `alvo` null toma a tela; senão fica presa ao mapa.
 */
export function pecasDoClima({ cena, mapas }, modo, dpi) {
  if (modo === "nenhum") return [];
  const leve = modo === "leve";
  return [{ id: null, climas: cena }, ...mapas].flatMap(l => pecasDoLugar(l, l.climas.map(comNiveis), leve, dpi));
}

function pecasDoLugar({ id: alvo, largura = 0 }, climas, leve, dpi) {
  const pecas = [], lugar = alvo ?? "cena";
  climas.forEach((c, ordem) => {
    const angulo = c.direcao * Math.PI / 180;
    const comum = { dpi, largura, cor3: rgb(c.cor3) };
    const slot = `${lugar}:${c.id}`;
    const raios = leve ? 0 : f(c.raios);
    if (c.forma !== "nada" || c.nevoa || raios) pecas.push({
      slot: `${slot}:${c.forma}`, alvo, camada: "RULER", ordem: 10 + ordem, sksl: diante(c.forma),
      valores: {
        ...comum, cor1: rgb(c.cor1), cor2: rgb(c.cor2), direcao: { x: Math.cos(angulo), y: Math.sin(angulo) },
        quantidade: f(c.quantidade), tamanho: 0.4 + 1.5 * f(c.tamanho), velocidade: (0.05 + 1.6 * f(c.velocidade) ** 1.3) * c.rajada,
        brilho: f(c.brilho), nevoa: f(c.nevoa), raios, camadas: leve ? Math.ceil(c.camadas / 3) : c.camadas,
      },
    });
    if (c.chao && !leve) pecas.push({
      slot: `${slot}:chao`, alvo, camada: "DRAWING", ordem, sksl: CHAO,
      valores: { ...comum, chao: f(c.chao), semente: ordem * 23.7, ondas: c.forma === "gota" || c.forma === "bolha" ? 1 : 0 },
    });
  });
  const soma = climas.length ? somarFiltros(climas) : null;
  if (!soma) return pecas;
  if (leve) {
    const forca = Math.min(0.5, soma.filtro * 0.4 + soma.escuro * 0.4);
    if (forca) pecas.push({ slot: `${lugar}:filtro:leve`, alvo, camada: "RULER", ordem: 0, sksl: VEU, valores: { corFiltro: escurecer(soma.corFiltro), forca } });
    return pecas;
  }
  // abaixo das partículas, para elas ficarem com a cor escolhida
  const { corFiltro, filtro, cinza, escuro, borda } = soma;
  if (filtro || cinza) pecas.push({ slot: `${lugar}:tom`, alvo, camada: "RULER", ordem: 0, mistura: "COLOR", sksl: TOM, valores: { corFiltro, filtro, cinza } });
  if (escuro || borda) pecas.push({ slot: `${lugar}:sombra`, alvo, camada: "RULER", ordem: 1, sksl: sombra(alvo !== null), valores: { dpi, largura, corFiltro, escuro, borda } });
  return pecas;
}
