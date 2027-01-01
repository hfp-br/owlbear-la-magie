// Roda escondido em cada cliente: registra o menu do token e desenha as barras.
// As barras são itens locais, então cada pessoa só recebe o que pode ver.
import "./versao.js";
import OBR, { buildImage, buildShape, buildText } from "@owlbear-rodeo/sdk";
import { iconeDaCondicao } from "./codice.js";
import { CHAVE, ehToken, lerEstado, temEstado } from "./dados.js";
import { aoMudarCombate, atenderPedidos, lerCombate, nomeDoToken } from "./combate.js";
import { anelDaVez, caixaDoToken, pecasDoToken } from "./desenho.js";
import { iniciarClima } from "./clima/ceu.js";
import { registrarMenuClima } from "./clima/menu.js";
import { aoMudarConta, contas } from "./conta.js";
import { iniciarEspelho } from "./espelho.js";
import { abrirFicha } from "./janelas.js";
import { aoMudarSala, lerSala } from "./sala.js";

const base = import.meta.env.BASE_URL;
const MARCA = "com.lamagie.tokens/peca";
const Z = { anel: 0, ret: 1, selo: 2, texto: 3 };

const desenhados = new Map(); // id do token -> { assinatura, pecas: Map(slot -> item local) }
let papel = "PLAYER", souMestre = false, dpi = 150, pronta = false, sala = { modo: "combate", condicoes: true };
let espelho = () => {}, combate = null;
let pendente = false, rodando = false;

function montar(peca, token, ordem) {
  const comum = b => b
    .name(`La Magie: ${peca.slot}`).attachedTo(token.id).layer("ATTACHMENT").locked(true).disableHit(true)
    .disableAutoZIndex(true).zIndex(Z[peca.tipo] * 100 + ordem).visible(token.visible)
    .disableAttachmentBehavior(["SCALE", "ROTATION", "LOCKED", "COPY"])
    .metadata({ [MARCA]: true });
  const pos = { x: peca.x, y: peca.y };
  // PROP fica embaixo dos personagens: o anel aparece só em volta
  if (peca.tipo === "anel") return comum(buildShape()).layer("PROP").shapeType("CIRCLE").position(pos).width(peca.w).height(peca.w)
    .fillColor(peca.cor).fillOpacity(0.35).strokeColor(peca.cor).strokeOpacity(1).strokeWidth(peca.traco).build();
  if (peca.tipo === "ret") return comum(buildShape()).shapeType("RECTANGLE").position(pos).width(peca.w).height(peca.h)
    .fillColor(peca.cor).fillOpacity(peca.opacidade).strokeWidth(0).strokeOpacity(0).build();
  if (peca.tipo === "texto") return comum(buildText()).position(pos).width(peca.w).height(peca.h).textType("PLAIN")
    .plainText(peca.texto).fontSize(peca.tamanho).fontWeight(700).lineHeight(1).textAlign("CENTER").textAlignVertical("MIDDLE")
    .fillColor("#ffffff").strokeColor("#14120f").strokeOpacity(1).strokeWidth(peca.tamanho * 0.12).build();
  return comum(buildImage(
    { url: iconeDaCondicao(peca.nome), mime: "image/svg+xml", width: 128, height: 128 },
    { dpi: 128 * dpi / peca.w, offset: { x: 0, y: 0 } },
  )).position(pos).build();
}

const assinaturaDe = t => JSON.stringify([lerEstado(t), t.scale, t.image.width, t.image.height, t.grid, t.visible, papel, souMestre, dpi, sala, combate?.vez === t.id]);

async function desenhar() {
  const todos = await OBR.scene.items.getItems();
  espelho(todos);
  const tokens = todos.filter(i => ehToken(i) && (temEstado(i) || combate?.vez === i.id) && (i.visible || papel === "GM"));
  const vivos = new Set(tokens.map(t => t.id));
  const apagar = [], criar = [], trocar = new Map();

  for (const [id, d] of desenhados) if (!vivos.has(id)) {
    apagar.push(...[...d.pecas.values()].map(p => p.id));
    desenhados.delete(id);
  }
  for (const token of tokens) {
    const assinatura = assinaturaDe(token);
    const antes = desenhados.get(token.id);
    if (antes?.assinatura === assinatura) continue;
    const pecas = new Map();
    const caixa = caixaDoToken(token, dpi);
    const lista = pecasDoToken(caixa, lerEstado(token), souMestre, dpi, sala);
    if (combate?.vez === token.id) lista.push(anelDaVez(caixa, dpi));
    lista.forEach((p, i) => {
      const item = montar(p, token, i);
      const velho = antes?.pecas.get(p.slot);
      if (velho) { item.id = velho.id; trocar.set(item.id, item); } else criar.push(item);
      pecas.set(p.slot, item);
    });
    for (const [slot, p] of antes?.pecas ?? []) if (!pecas.has(slot)) apagar.push(p.id);
    desenhados.set(token.id, { assinatura, pecas });
  }

  if (apagar.length) await OBR.scene.local.deleteItems(apagar);
  if (trocar.size) await OBR.scene.local.updateItems([...trocar.keys()], itens => {
    for (const item of itens) {
      const n = trocar.get(item.id);
      for (const campo of ["name", "position", "visible", "zIndex", "width", "height", "style", "text", "image", "grid"])
        if (n[campo] !== undefined) item[campo] = n[campo];
    }
  });
  if (criar.length) await OBR.scene.local.addItems(criar);
}

async function recomecar() {
  desenhados.clear();
  const sobras = await OBR.scene.local.getItems(i => i.metadata[MARCA]);
  if (sobras.length) await OBR.scene.local.deleteItems(sobras.map(i => i.id));
}

// Uma passada por vez; mudanças no meio do caminho pedem só mais uma.
let limpar = true;
async function agendar() {
  pendente = true;
  if (rodando) return;
  rodando = true;
  try {
    while (pendente && pronta) {
      pendente = false;
      try {
        if (limpar) { limpar = false; await recomecar(); }
        await desenhar();
      } catch (erro) {
        console.error("La Magie: falha ao desenhar", erro);
        limpar = true; // o mapa em memória pode não bater com a cena
      }
    }
  } finally { rodando = false; }
}

async function mudouCena(estaPronta) {
  pronta = estaPronta;
  desenhados.clear();
  limpar = true;
  if (!pronta) return;
  [dpi, combate] = await Promise.all([OBR.scene.grid.getDpi(), lerCombate()]);
  avisarVez();
  agendar();
}

/** Avisa o jogador quando chega a vez de um token dele. */
let vezAvisada = null;
async function avisarVez() {
  const vez = combate ? `${combate.rodada}:${combate.vez}` : null;
  if (vez === vezAvisada) return;
  vezAvisada = vez;
  const [token] = combate && papel === "PLAYER" ? await OBR.scene.items.getItems([combate.vez]) : [];
  const minha = token?.visible && token.createdUserId === OBR.player.id;
  await OBR.action.setBadgeText(minha ? "!" : undefined);
  if (minha) await OBR.notification.show(`Sua vez: ${nomeDoToken(token)}`, "INFO");
}

OBR.onReady(async () => {
  iniciarClima();
  registrarMenuClima();
  OBR.contextMenu.create({
    id: "com.lamagie.tokens/menu",
    icons: [{
      icon: `${base}icone.svg`,
      label: "La Magie",
      filter: {
        every: [
          { key: "layer", value: "CHARACTER", coordinator: "||" },
          { key: "layer", value: "MOUNT" },
        ],
      },
    }],
    // Janela própria: a largura do menu do token é fixa e estreita demais para o painel.
    async onClick(contexto, elemento) {
      const alturaTela = await OBR.viewport.getHeight();
      const ids = contexto.items.map(i => i.id).join(",");
      await OBR.popover.open({
        id: "com.lamagie.tokens/painel",
        url: `${base}painel.html?ids=${encodeURIComponent(ids)}`,
        width: 400,
        height: Math.max(320, Math.min(680, alturaTela - 100)),
        anchorElementId: elemento,
      });
    },
  });
  OBR.contextMenu.create({
    id: "com.lamagie.tokens/ficha",
    icons: [{
      icon: `${base}ficha.svg`,
      label: "Ficha La Magie",
      filter: { max: 1, every: [{ key: ["metadata", CHAVE, "temFicha"], value: true }] },
    }],
    onClick: contexto => abrirFicha(contexto.items[0]),
  });

  [papel, sala] = await Promise.all([OBR.player.getRole(), lerSala()]);
  espelho = iniciarEspelho();
  const verConta = async () => { const { mestre } = await contas(); if (mestre !== souMestre) { souMestre = mestre; agendar(); } };
  aoMudarConta(verConta);
  aoMudarSala(s => { sala = s; agendar(); });
  OBR.player.onChange(p => { if (p.role !== papel) { papel = p.role; agendar(); } });
  OBR.scene.items.onChange(() => agendar());
  aoMudarCombate(c => { combate = c; agendar(); avisarVez(); });
  if (papel === "GM") atenderPedidos();
  OBR.scene.grid.onChange(g => { if (g.dpi !== dpi) { dpi = g.dpi; agendar(); } });
  OBR.scene.onReadyChange(mudouCena);
  if (await OBR.scene.isReady()) mudouCena(true);
});
