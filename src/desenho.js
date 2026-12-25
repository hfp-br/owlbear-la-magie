// Calcula onde ficam barras e selos de um token. Puro: devolve peças simples.
import { oQueVe } from "./regras.js";

export const MAX_SELOS = 8;
export const CORES = { pv: "#b3312c", pvBaixo: "#e0632a", pm: "#2f6fb5", temp: "#e9c46a", fundo: "#14120f", vez: "#f3c55b" };

/** Retângulo do token na cena, sem rotação. */
export function caixaDoToken(item, dpi) {
  const k = dpi / item.grid.dpi;
  const sx = k * item.scale.x, sy = k * item.scale.y;
  const x1 = item.position.x - item.grid.offset.x * sx, x2 = x1 + item.image.width * sx;
  const y1 = item.position.y - item.grid.offset.y * sy, y2 = y1 + item.image.height * sy;
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/** `sala`: em modo "livre" ninguém vê barras, nem o Mestre; `condicoes` false esconde os selos. */
/** Anel dourado em volta do token da vez. A posição de um círculo é o centro. */
export const anelDaVez = (caixa, dpi) => ({
  slot: "vez", tipo: "anel", x: caixa.x + caixa.w / 2, y: caixa.y + caixa.h / 2,
  w: Math.max(caixa.w, caixa.h) + dpi * 0.2, cor: CORES.vez, traco: dpi * 0.05,
});

export function pecasDoToken(caixa, estado, ehMestre, dpi, sala = { modo: "combate", condicoes: true }) {
  const pecas = [];
  const u = dpi * Math.min(2, Math.max(0.5, caixa.w / dpi));
  const ve = sala.modo === "livre" ? "nada" : oQueVe(estado, ehMestre);
  const altura = u * 0.17, folga = u * 0.025, borda = u * 0.012;

  if (ve !== "nada") {
    const barras = ["pv", "pm"].filter(t => estado[t].max > 0);
    barras.forEach((tipo, i) => {
      const r = estado[tipo];
      const x = caixa.x, w = caixa.w;
      const y = caixa.y + caixa.h - (barras.length - i) * (altura + folga);
      const total = Math.max(r.max, r.atual + r.temp);
      const wi = w - 2 * borda, hi = altura - 2 * borda;
      const wAtual = wi * r.atual / total;
      // sem números, o temporário também não aparece: ele entregaria um valor
      const wTemp = ve === "tudo" ? wi * r.temp / total : 0;
      const cor = tipo === "pv" && r.atual <= r.max / 2 ? CORES.pvBaixo : CORES[tipo];
      pecas.push({ slot: `${tipo}-fundo`, tipo: "ret", x, y, w, h: altura, cor: CORES.fundo, opacidade: 0.82 });
      if (wAtual > 0) pecas.push({ slot: `${tipo}-atual`, tipo: "ret", x: x + borda, y: y + borda, w: wAtual, h: hi, cor, opacidade: 1 });
      if (wTemp > 0) pecas.push({ slot: `${tipo}-temp`, tipo: "ret", x: x + borda + wAtual, y: y + borda, w: wTemp, h: hi, cor: CORES.temp, opacidade: 1 });
      if (ve === "tudo") pecas.push({
        slot: `${tipo}-texto`, tipo: "texto", x, y, w, h: altura, tamanho: altura * 0.78,
        texto: `${r.atual}/${r.max}${r.temp ? ` +${r.temp}` : ""}`,
      });
    });
  }

  if (!sala.condicoes) return pecas;
  const lado = u * 0.27;
  const porLinha = Math.max(1, Math.floor((caixa.w + 0.001) / lado));
  const cabe = estado.condicoes.length > MAX_SELOS ? MAX_SELOS - 1 : estado.condicoes.length;
  const lugar = i => ({ x: caixa.x + (i % porLinha) * lado, y: caixa.y + Math.floor(i / porLinha) * lado, w: lado, h: lado });
  estado.condicoes.slice(0, cabe).forEach((c, i) => pecas.push({ slot: `cond-${i}`, tipo: "selo", nome: c.nome, ...lugar(i) }));
  if (estado.condicoes.length > cabe) {
    const l = lugar(cabe);
    pecas.push({ slot: "mais-fundo", tipo: "ret", ...l, cor: CORES.fundo, opacidade: 0.82 });
    pecas.push({ slot: "mais-texto", tipo: "texto", ...l, tamanho: lado * 0.55, texto: `+${estado.condicoes.length - cabe}` });
  }
  return pecas;
}
