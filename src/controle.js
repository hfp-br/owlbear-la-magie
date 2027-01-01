// Janela do botão La Magie na barra do Owlbear.
import OBR from "@owlbear-rodeo/sdk";
import { montarClima, montarQualidade } from "./clima/clima-ui.js";
import { montarConta } from "./conta-ui.js";
import { aoMudarConta, contas } from "./conta.js";
import { ehToken, explicarErro, lerEstado, ligar, mesmaFicha } from "./dados.js";
import { listarFichas, listarMonstros, listarNpcs } from "./fichas.js";
import { abrirJanela } from "./janelas.js";
import { montarIniciativa } from "./iniciativa-ui.js";
import { paresPeloNome, semAcento } from "./regras.js";
import { VERSAO } from "./versao.js";
import { aoMudarSala, lerSala, mudarSala } from "./sala.js";

const $ = s => document.querySelector(s);
const TIPOS = { jogador: "Jogador", npc: "NPC", monstro: "Monstro" };
let fichas = [], tokens = [], selecao = [], tipo = "", falhou = false, souMestre = false, ocupado = false;

const nomeDo = t => t.text?.plainText || t.name;
// quem não é o Mestre do site só liga os próprios tokens
const meus = () => souMestre ? tokens : tokens.filter(t => t.createdUserId === OBR.player.id);
const escolhidos = () => meus().filter(t => selecao.includes(t.id));

function pintarSala({ modo, condicoes }) {
  document.querySelectorAll("[name=modo]").forEach(r => { r.checked = r.value === modo; });
  $("#mostrarCondicoes").checked = condicoes;
}

/* ---------- Ligar fichas em série ---------- */
const pares = () => paresPeloNome(meus().map(t => ({ item: t, nome: nomeDo(t), estado: lerEstado(t) })), fichas);

function pintarFichas() {
  const alvo = escolhidos();
  $("#alvo").textContent = !alvo.length ? `Selecione um ou mais tokens ${souMestre ? "" : "seus "}no mapa e clique na ficha deles.`
    : alvo.length === 1 ? `Clique na ficha de ${nomeDo(alvo[0])}.` : `Clique na ficha destes ${alvo.length} tokens.`;
  const n = pares().length;
  $("#peloNome").hidden = !n;
  $("#peloNome").textContent = n === 1 ? "Ligar 1 token com nome igual ao da ficha" : `Ligar ${n} tokens com nome igual ao da ficha`;
  $("#peloNome").disabled = ocupado;

  const busca = semAcento($("#buscaFicha").value.trim());
  const visiveis = fichas.filter(f => (!tipo || f.tipo === tipo) && semAcento(f.nome).includes(busca));
  const vinculos = tokens.map(t => lerEstado(t).vinculo).filter(Boolean);
  $("#listaFichas").replaceChildren(...visiveis.map(f => {
    const b = document.createElement("button");
    const noMapa = vinculos.filter(v => mesmaFicha(v, f)).length;
    b.type = "button";
    b.disabled = ocupado || !alvo.length;
    b.classList.toggle("atual", alvo.length > 0 && alvo.every(t => mesmaFicha(lerEstado(t).vinculo, f)));
    const nome = Object.assign(document.createElement("span"), { textContent: f.nome });
    const info = Object.assign(document.createElement("small"), { textContent: [TIPOS[f.tipo], noMapa && `${noMapa} no mapa`].filter(Boolean).join(", ") });
    b.append(nome, info);
    b.onclick = () => fazer(() => ligar(escolhidos(), f));
    return b;
  }));
  $("#semFichas").hidden = visiveis.length > 0;
  $("#semFichas").textContent = falhou ? "Não deu para carregar as fichas. Feche e abra de novo."
    : fichas.length ? "Nada encontrado." : "Entre com a conta do site para ver as fichas.";
}

async function fazer(acao) {
  ocupado = true;
  $("#aviso").hidden = true;
  pintarFichas();
  try { await acao(); } catch (erro) {
    console.error(erro);
    $("#aviso").textContent = explicarErro(erro);
    $("#aviso").hidden = false;
  }
  ocupado = false;
  pintarFichas();
}

async function carregarFichas() {
  const c = await contas();
  souMestre = c.mestre;
  // sem as duas contas, o login aparece também na aba das fichas
  document.body.classList.toggle("faltaConta", !c.jogadores || (c.mestre && !c.npcs));
  const r = await Promise.allSettled([c.jogadores ? listarFichas() : [], c.npcs ? listarNpcs() : [], c.npcs ? listarMonstros() : []]);
  falhou = r.some(x => x.status === "rejected");
  fichas = r.flatMap(x => x.value ?? []);
  pintarFichas();
}

async function iniciarMestre() {
  $("#mestre").hidden = $("#fichas").hidden = $("#clima").hidden = $("#abas").hidden = $("#comandos").hidden = false;
  document.body.dataset.aba = "iniciativa";
  document.querySelectorAll("[data-ir]").forEach(b => {
    b.onclick = () => {
      document.body.dataset.aba = b.dataset.ir;
      document.querySelectorAll("[data-ir]").forEach(x => { x.ariaPressed = String(x === b); });
    };
  });
  pintarSala(await lerSala());
  aoMudarSala(pintarSala);
  document.querySelectorAll("[name=modo]").forEach(r => { r.onchange = () => mudarSala({ modo: r.value }); });
  $("#mostrarCondicoes").onchange = ev => mudarSala({ condicoes: ev.target.checked });

  const usar = itens => { tokens = itens.filter(ehToken); pintarFichas(); };
  const lerCena = async () => usar(await OBR.scene.isReady() ? await OBR.scene.items.getItems() : []);
  selecao = await OBR.player.getSelection() ?? [];
  await lerCena();
  OBR.scene.onReadyChange(lerCena);
  OBR.scene.items.onChange(usar);
  OBR.player.onChange(p => { selecao = p.selection ?? []; pintarFichas(); });

  $("#buscaFicha").oninput = pintarFichas;
  document.querySelectorAll("[data-tipo]").forEach(b => {
    b.onclick = () => {
      tipo = b.dataset.tipo;
      document.querySelectorAll("[data-tipo]").forEach(x => { x.ariaPressed = String(x === b); });
      pintarFichas();
    };
  });
  $("#peloNome").onclick = () => fazer(async () => {
    const porFicha = Map.groupBy(pares(), ([, f]) => f);
    for (const [f, l] of porFicha) await ligar(l.map(([t]) => t.item), f);
  });
}

OBR.onReady(async () => {
  const ehMestre = await OBR.player.getRole() === "GM";
  const mudou = ehMestre ? carregarFichas : async () => { $("#minhaFicha").hidden = !(await contas()).jogadores; };
  const pintarConta = montarConta($("#conta"), { gm: ehMestre, aoMudar: mudou });
  $("#minhaFicha").onclick = () => abrirJanela({ tipo: "jogador", nome: "Minha ficha" });
  OBR.viewport.getHeight().then(h => OBR.action.setHeight(Math.max(430, Math.min(ehMestre ? 760 : 600, h - 100))));
  montarQualidade();
  $("#versao").textContent = `Versão ${VERSAO}`;
  if (ehMestre) { await iniciarMestre(); await montarClima($("#clima")); }
  await montarIniciativa({ ehMestre });
  await mudou();
  // login feito no painel do token vale aqui também
  aoMudarConta(() => { pintarConta(); mudou(); });
});
