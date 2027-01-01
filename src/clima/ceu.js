// Desenha o clima da cena em cada cliente, com efeitos locais.
import OBR, { buildEffect } from "@owlbear-rodeo/sdk";
import { aoMudarAtivos, aoMudarModo, climasDoMapa, lerAtivos, lerModo } from "./guarda.js";
import { distribuir } from "./modelo.js";
import { pecasDoClima } from "./pecas.js";

const MARCA = "com.lamagie.tokens/clima-peca";
const uniformes = valores => Object.entries(valores).map(([name, value]) => ({ name, value }));

// quantos quadrados o mapa ocupa de lado a lado
const larguraDoMapa = m => m.image ? m.image.width / m.grid.dpi * Math.abs(m.scale.x) : 0;

function montar(peca, mapa) {
  const b = buildEffect().name(`La Magie: clima ${peca.slot}`).effectType(mapa ? "ATTACHMENT" : "VIEWPORT")
    .sksl(peca.sksl).uniforms(uniformes(peca.valores)).layer(peca.camada).zIndex(peca.ordem).disableAutoZIndex(true)
    .blendMode(peca.mistura ?? "SRC_OVER").locked(true).disableHit(true).metadata({ [MARCA]: true });
  if (mapa) b.attachedTo(mapa.id).position(mapa.position).rotation(mapa.rotation).disableAttachmentBehavior(["COPY", "LOCKED"]);
  return b.build();
}

export function iniciarClima() {
  const feitos = new Map(); // slot -> { id, assinatura }
  let ativos = [], mapas = [], dpi = 150, modo = lerModo(), pronta = false, limpar = true, pendente = false, rodando = false;

  async function desenhar() {
    if (limpar) {
      limpar = false;
      feitos.clear();
      const sobras = await OBR.scene.local.getItems(i => i.metadata[MARCA]);
      if (sobras.length) await OBR.scene.local.deleteItems(sobras.map(i => i.id));
    }
    const pecas = pecasDoClima(distribuir(ativos, mapas.map(m => ({ id: m.id, climas: climasDoMapa(m), largura: larguraDoMapa(m) }))), modo, dpi);
    const vivos = new Set(pecas.map(p => p.slot)), criar = [], mudar = new Map(), apagar = [];
    for (const [slot, { id }] of feitos) if (!vivos.has(slot)) { apagar.push(id); feitos.delete(slot); }
    for (const p of pecas) {
      const assinatura = JSON.stringify([p.valores, p.ordem]);
      const antes = feitos.get(p.slot);
      if (antes?.assinatura === assinatura) continue;
      if (antes) { mudar.set(antes.id, p); antes.assinatura = assinatura; continue; }
      const item = montar(p, p.alvo && mapas.find(m => m.id === p.alvo));
      criar.push(item);
      feitos.set(p.slot, { id: item.id, assinatura });
    }
    if (apagar.length) await OBR.scene.local.deleteItems(apagar);
    if (mudar.size) await OBR.scene.local.updateItems([...mudar.keys()], itens => {
      for (const i of itens) { const p = mudar.get(i.id); i.uniforms = uniformes(p.valores); i.zIndex = p.ordem; }
    });
    if (criar.length) await OBR.scene.local.addItems(criar);
  }

  // Uma passada por vez; mudanças no meio do caminho pedem só mais uma.
  async function agendar() {
    pendente = true;
    if (rodando) return;
    rodando = true;
    try {
      while (pendente && pronta) {
        pendente = false;
        try { await desenhar(); } catch (erro) { console.error("La Magie: falha ao desenhar o clima", erro); limpar = true; }
      }
    } finally { rodando = false; }
  }

  let assinaturaMapas = "";
  function usarItens(itens) {
    mapas = itens.filter(i => i.layer === "MAP" && i.visible);
    const nova = JSON.stringify(mapas.map(m => [m.id, climasDoMapa(m), larguraDoMapa(m)]));
    if (nova === assinaturaMapas) return;
    assinaturaMapas = nova;
    agendar();
  }
  async function mudouCena(estaPronta) {
    pronta = estaPronta;
    limpar = true;
    if (!pronta) return;
    let itens;
    [ativos, dpi, itens] = await Promise.all([lerAtivos(), OBR.scene.grid.getDpi(), OBR.scene.items.getItems()]);
    usarItens(itens);
    agendar();
  }

  aoMudarAtivos(a => { ativos = a; agendar(); });
  aoMudarModo(m => { modo = m; agendar(); });
  OBR.scene.items.onChange(usarItens);
  OBR.scene.grid.onChange(g => { if (g.dpi !== dpi) { dpi = g.dpi; agendar(); } });
  OBR.scene.onReadyChange(mudouCena);
  OBR.scene.isReady().then(sim => { if (sim) mudouCena(true); });
}
