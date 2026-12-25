// Roda escondido em cada cliente: registra o menu do token e desenha as barras.
// As barras são itens locais, então cada pessoa só recebe o que pode ver.
import OBR, { buildImage, buildShape, buildText } from "@owlbear-rodeo/sdk";
import { iconeDaCondicao } from "./codice.js";
import { CHAVE, ehToken, lerEstado, temEstado } from "./dados.js";
import { caixaDoToken, pecasDoToken } from "./desenho.js";
import { iniciarEspelho } from "./espelho.js";
import { abrirFicha } from "./janelas.js";
import { aoMudarSala, lerSala } from "./sala.js";

const base = import.meta.env.BASE_URL;
const MARCA = "com.lamagie.tokens/peca";
const Z = { ret: 1, selo: 2, texto: 3 };

const desenhados = new Map(); // id do token -> { assinatura, pecas: Map(slot -> item local) }
let papel = "PLAYER", dpi = 150, pronta = false, modo = "combate";
let espelho = () => {};
let pendente = false, rodando = false;

function montar(peca, token, ordem) {
  const comum = b => b
    .name(`La Magie: ${peca.slot}`).attachedTo(token.id).layer("ATTACHMENT").locked(true).disableHit(true)
    .disableAutoZIndex(true).zIndex(Z[peca.tipo] * 100 + ordem).visible(token.visible)
    .disableAttachmentBehavior(["SCALE", "ROTATION", "LOCKED", "COPY"])
    .metadata({ [MARCA]: true });
  const pos = { x: peca.x, y: peca.y };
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

const assinaturaDe = t => JSON.stringify([lerEstado(t), t.scale, t.image.width, t.image.height, t.grid, t.visible, papel, dpi, modo]);

async function desenhar() {
  const todos = await OBR.scene.items.getItems();
  espelho(todos);
  const tokens = todos.filter(i => ehToken(i) && temEstado(i) && (i.visible || papel === "GM"));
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
    pecasDoToken(caixaDoToken(token, dpi), lerEstado(token), papel === "GM", dpi, modo).forEach((p, i) => {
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
  dpi = await OBR.scene.grid.getDpi();
  agendar();
}

OBR.onReady(async () => {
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

  [papel, { modo }] = await Promise.all([OBR.player.getRole(), lerSala()]);
  espelho = iniciarEspelho();
  aoMudarSala(s => { if (s.modo !== modo) { modo = s.modo; agendar(); } });
  OBR.player.onChange(p => { if (p.role !== papel) { papel = p.role; agendar(); } });
  OBR.scene.items.onChange(() => agendar());
  OBR.scene.grid.onChange(g => { if (g.dpi !== dpi) { dpi = g.dpi; agendar(); } });
  OBR.scene.onReadyChange(mudouCena);
  if (await OBR.scene.isReady()) mudouCena(true);
});
