// Controle rápido dentro do menu do mapa: até três climas, com direção, vento e intensidade.
import "../versao.js";
import OBR from "@owlbear-rodeo/sdk";
import { aoMudarSalvos, climasDoMapa, gravarNosMapas, lerSalvos } from "./guarda.js";
import { abrirClima } from "./menu.js";
import { MAX_ATIVOS, NIVEIS, normalizar, PRONTOS } from "./modelo.js";

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

const DIRECOES = [["N", "↑", 270], ["NE", "↗", 315], ["L", "→", 0], ["SE", "↘", 45], ["S", "↓", 90], ["SO", "↙", 135], ["O", "←", 180], ["NO", "↖", 225]];
const pontos = l => `<svg viewBox="0 0 24 24" class="pontos">${l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join("")}</svg>`;
const malha = (linhas, passo) => linhas.flatMap((n, i) => Array.from({ length: n }, (_, k) => [12 + (k - (n - 1) / 2) * passo, 12 + (i - (linhas.length - 1) / 2) * passo]));
const DESENHOS = {
  vento: [
    `<svg viewBox="0 0 24 24"><path d="M7 9.5q2.5-2 5 0t5 0M7 14.5q2.5-2 5 0t5 0"/></svg>`,
    `<svg viewBox="0 0 24 24"><path d="M3 7q4.5-3 9 0t9 0M3 12q4.5-3 9 0t9 0M3 17q4.5-3 9 0t9 0"/></svg>`,
    `<svg viewBox="0 0 24 24"><path d="M3 9h11a2.8 2.8 0 1 0-2.8-2.8M3 13h15a2.8 2.8 0 1 1-2.8 2.8M3 17h7a2.2 2.2 0 1 1-2.2 2.2"/></svg>`,
    `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.6"/><path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5c0 4-2 7-5.5 9M12 18.5A6.5 6.5 0 0 1 5.5 12c0-4 2-7 5.5-9"/></svg>`,
  ],
  intensidade: [pontos(malha([2, 1], 5)), pontos(malha([1, 2, 1], 5)), pontos(malha([3, 2, 3], 5)), pontos(malha([4, 5, 4, 5], 4.4))],
};

let ids = [], lista = [], salvos = [], vaga = 0, fila = Promise.resolve(), gravando = 0;
const atual = () => lista[vaga];

function gravar() {
  const agora = lista, alvo = ids;
  gravando++;
  fila = fila.then(() => gravarNosMapas(alvo, agora)).then(() => { $("#erro").hidden = true; }, erro => {
    console.error(erro);
    $("#erro").textContent = "Não deu para mudar o clima.";
    $("#erro").hidden = false;
  }).finally(() => { gravando--; });
  pintar();
}
const mudar = mudanca => { lista = lista.map((c, i) => i === vaga ? { ...c, ...mudanca } : c); gravar(); };

function escolher(id) {
  const novo = [...PRONTOS, ...salvos].find(c => c.id === id);
  if (!novo) return;
  const antes = atual();
  // trocar o clima mantém os níveis já escolhidos nesta vaga
  const c = normalizar({ ...novo, onde: null, ...(antes && { intensidade: antes.intensidade, vento: antes.vento }) });
  lista = antes ? lista.map((x, i) => i === vaga ? c : x) : [...lista, c];
  gravar();
}

function pintar() {
  vaga = Math.min(vaga, lista.length, MAX_ATIVOS - 1);
  const c = atual();

  const vagas = lista.map((x, i) => {
    const bola = el("i", { ariaHidden: "true" });
    bola.style.background = x.cor1;
    return el("button", { type: "button", title: x.nome, ariaLabel: x.nome, ariaPressed: String(i === vaga), onclick: () => { vaga = i; pintar(); } }, bola, String(i + 1));
  });
  if (lista.length < MAX_ATIVOS) vagas.push(el("button", {
    type: "button", textContent: "+", title: "Somar outro clima", ariaLabel: "Somar outro clima", ariaPressed: String(!c), onclick: () => { vaga = lista.length; pintar(); },
  }));
  $("#vagas").replaceChildren(...vagas);
  $("#vagas").hidden = !lista.length;

  const usados = new Set(lista.filter(x => x !== c).map(x => x.id));
  const opcao = x => el("option", { value: x.id, textContent: x.nome, disabled: usados.has(x.id) });
  const grupo = (nome, l) => l.length ? [el("optgroup", { label: nome }, ...l.map(opcao))] : [];
  const conhecido = c && [...PRONTOS, ...salvos].some(x => x.id === c.id);
  $("#qual").replaceChildren(
    ...(c ? conhecido ? [] : [opcao(c)] : [el("option", { value: "", textContent: "Escolher", disabled: true })]),
    ...grupo("Climas prontos", PRONTOS), ...grupo("Meus climas", salvos));
  $("#qual").value = c?.id ?? "";

  $("#direcao").value = c ? String((Math.round(c.direcao / 45) * 45) % 360) : "90";
  $("#direcao").disabled = !c;
  for (const k of ["vento", "intensidade"]) $(`#${k}`).querySelectorAll("button").forEach((b, i) => {
    b.disabled = !c;
    b.ariaPressed = String(c?.[k] === i + 1);
  });
  $("#remover").disabled = !c;
}

function usarTema({ mode, text, background }) {
  const s = document.documentElement.style, claro = mode === "LIGHT";
  s.setProperty("--texto", text.primary);
  s.setProperty("--apagado", text.secondary);
  s.setProperty("--fundo", background.default);
  s.setProperty("--linha", claro ? "#0000003b" : "#ffffff3b");
  s.setProperty("--marcado", claro ? "#0000001f" : "#ffffff29");
  s.setProperty("--perigo", claro ? "#b3261e" : "#ff6b5e");
}

OBR.onReady(async () => {
  OBR.theme.getTheme().then(usarTema).catch(() => {});
  OBR.theme.onChange(usarTema);
  $("#direcao").append(...DIRECOES.map(([n, seta, g]) => el("option", { value: g, textContent: `${n} ${seta}` })));
  for (const k of ["vento", "intensidade"]) $(`#${k}`).append(...NIVEIS[k].map((nome, i) =>
    el("button", { type: "button", title: nome, ariaLabel: nome, innerHTML: DESENHOS[k][i], onclick: () => mudar({ [k]: i + 1 }) })));
  $("#qual").onchange = ev => escolher(ev.target.value);
  $("#direcao").onchange = ev => mudar({ direcao: +ev.target.value });
  $("#remover").onclick = () => { lista = lista.filter((_, i) => i !== vaga); vaga = Math.max(0, vaga - 1); gravar(); };
  $("#ajustes").onclick = () => abrirClima(ids);

  const usarItens = itens => {
    // no meio de uma gravação, o que chega pode ser mais velho do que a tela
    if (gravando) return;
    const mapa = itens.find(i => i.id === ids[0]);
    const nova = mapa ? climasDoMapa(mapa) : [];
    if (JSON.stringify(nova) === JSON.stringify(lista)) return;
    lista = nova;
    pintar();
  };
  const usarSelecao = async selecao => {
    if (selecao.join() === ids.join()) return;
    await fila;
    ids = selecao;
    vaga = 0;
    usarItens(await OBR.scene.items.getItems(ids));
    pintar();
  };
  OBR.scene.items.onChange(usarItens);
  OBR.player.onChange(p => { if (p.selection?.length) usarSelecao(p.selection); });
  aoMudarSalvos(s => { salvos = s; pintar(); });
  salvos = await lerSalvos();
  await usarSelecao(await OBR.player.getSelection() ?? []);
  $("main").hidden = false;
});
