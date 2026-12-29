// Decide quais efeitos cada pessoa desenha. Puro: devolve peças simples.
import { CHAO, diante, filtro, VEU } from "./efeitos.js";
import { rgb, somarFiltros } from "./modelo.js";

const f = v => v / 100;

/**
 * `mapas`: ids dos mapas que esta pessoa vê. `modo`: "completo", "leve" ou "nenhum".
 * `alvo` null toma a tela; senão a peça fica presa ao mapa.
 */
export function pecasDoClima(climas, mapas, modo, dpi) {
  if (modo === "nenhum") return [];
  const leve = modo === "leve", pecas = [];
  const alvosDe = c => c.onde ? mapas.filter(m => c.onde.includes(m)) : [null];
  climas.forEach((c, ordem) => {
    const angulo = c.direcao * Math.PI / 180;
    const comum = { dpi, cor3: rgb(c.cor3) };
    for (const alvo of alvosDe(c)) {
      const slot = `${alvo ?? "cena"}:${c.id}`;
      const raios = leve ? 0 : f(c.raios);
      if (c.forma !== "nada" || c.nevoa || raios) pecas.push({
        slot: `${slot}:${c.forma}`, alvo, camada: "RULER", ordem, sksl: diante(c.forma),
        valores: {
          ...comum, cor1: rgb(c.cor1), cor2: rgb(c.cor2), direcao: { x: Math.cos(angulo), y: Math.sin(angulo) },
          quantidade: f(c.quantidade), tamanho: 0.4 + 1.5 * f(c.tamanho), velocidade: 0.05 + 1.6 * f(c.velocidade) ** 1.3,
          brilho: f(c.brilho), nevoa: f(c.nevoa), raios, camadas: leve ? 1 : 3,
        },
      });
      if (c.chao && !leve) pecas.push({
        slot: `${slot}:chao`, alvo, camada: "DRAWING", ordem, sksl: CHAO,
        valores: { ...comum, chao: f(c.chao), semente: ordem * 23.7, ondas: c.forma === "gota" || c.forma === "bolha" ? 1 : 0 },
      });
    }
  });
  for (const alvo of new Set(climas.flatMap(alvosDe))) {
    const soma = somarFiltros(climas.filter(c => alvosDe(c).includes(alvo)));
    if (!soma) continue;
    const slot = `${alvo ?? "cena"}:filtro`;
    if (leve) {
      const forca = Math.min(0.5, soma.filtro * 0.4 + soma.escuro * 0.4);
      if (forca) pecas.push({ slot: `${slot}:leve`, alvo, camada: "RULER", ordem: 9, sksl: VEU, valores: { corFiltro: escurecer(soma.corFiltro), forca } });
    } else pecas.push({ slot, alvo, camada: "POST_PROCESS", ordem: 0, sksl: filtro(alvo !== null), valores: { dpi, ...soma } });
  }
  return pecas;
}
const escurecer = c => ({ x: c.x * 0.5, y: c.y * 0.5, z: c.z * 0.5 });
