import "./versao.js";
import OBR from "@owlbear-rodeo/sdk";
import { buscarCodice, codiceGuardado, iconeDaCondicao } from "./codice.js";
import { montarConta } from "./conta-ui.js";
import { aoMudarConta } from "./conta.js";
import { desligar, ehToken, executar, explicarErro, lerEstado, ligar, podeMudar } from "./dados.js";
import { listarFichas, listarMonstros, listarNpcs } from "./fichas.js";
import { abrirJanela, quemSou } from "./janelas.js";
import { oQueVe, semAcento } from "./regras.js";

const $ = s => document.querySelector(s);
let ids = [], tokens = [], codice = codiceGuardado(), aberta = null;
let eu = { ehMestre: false, gm: false, meuId: "", contas: {}, minhasFichas: new Set() };
let opcoes = { fichas: [], npcs: [], monstros: [] }, jogadores = [], pintarConta = () => {};

const criar = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
};
const posso = () => tokens.length > 0 && tokens.every(t => podeMudar(t, eu));

async function tentar(fazer) {
  $("#aviso").hidden = true;
  try {
    await fazer();
  } catch (erro) {
    console.error(erro);
    $("#aviso").textContent = explicarErro(erro);
    $("#aviso").hidden = false;
  }
  await atualizar();
}
const gravar = (acao, opcoes) => posso() ? tentar(() => executar(tokens, acao, opcoes)) : undefined;

/* ---------- PV e PM ---------- */
function ligarRecurso(secao) {
  const tipo = secao.dataset.recurso;
  const valor = secao.querySelector(".valor");
  const aplicar = sinal => {
    const texto = valor.value.replace(/[−–]/g, "-").replace(/\s/g, "");
    if (!/^[+-]?\d+$/.test(texto) || Number(texto) === 0) { valor.focus(); return; }
    // sinal digitado só vale no Enter; nos botões, quem manda é o botão
    const n = Math.abs(Number(texto));
    const s = sinal ?? (texto[0] === "+" ? 1 : -1);
    valor.value = "";
    gravar({ tipo: "delta", recurso: tipo, valor: s * n });
  };
  secao.querySelector(".gastar").onclick = () => aplicar(-1);
  secao.querySelector(".recuperar").onclick = () => aplicar(1);
  valor.onkeydown = ev => { if (ev.key === "Enter") aplicar(null); };

  for (const campo of secao.querySelectorAll("[data-campo]")) {
    // Salva enquanto digita: o Owlbear pode fechar o menu sem o campo perder o foco.
    // Cada gravação parte do recurso como estava no foco, senão digitar "60"
    // passaria por "6" e cortaria o PV atual no caminho.
    let inicio = null, relogio = 0;
    const salvar = () => {
      clearTimeout(relogio);
      const valor = campo.value.trim();
      if (!inicio || !tokens.length || valor === campo.dataset.original || !/^\d+$/.test(valor)) return;
      campo.dataset.original = valor;
      gravar({ tipo: "campo", recurso: tipo, campo: campo.dataset.campo, valor, inicio }, { direto: true });
    };
    campo.onfocus = () => { inicio = tokens.length === 1 ? lerEstado(tokens[0])[tipo] : null; campo.select(); };
    campo.oninput = () => { clearTimeout(relogio); relogio = setTimeout(salvar, 350); };
    campo.onkeydown = ev => { if (ev.key === "Enter") campo.blur(); };
    campo.onblur = () => { salvar(); inicio = null; pintar(); };
    addEventListener("pagehide", salvar);
  }
}

function pintarRecurso(secao, estados) {
  const tipo = secao.dataset.recurso;
  const varios = estados.length > 1;
  const escondido = estados.some(e => oQueVe(e, eu.ehMestre) !== "tudo");
  const r = estados[0][tipo];
  secao.classList.toggle("varios", varios || escondido);
  secao.querySelector(".resumo").textContent = escondido ? "valores ocultos" : varios ? `aplica nos ${estados.length}` : "";
  for (const campo of secao.querySelectorAll("[data-campo]")) {
    // com ficha ligada, quem calcula o máximo é a ficha
    const daFicha = campo.dataset.campo === "max" && estados[0].vinculo !== null && !estados[0].vinculo.copia;
    campo.disabled = daFicha || !posso();
    campo.title = daFicha ? "O máximo vem da ficha" : "";
    // não atropela quem está digitando
    if (document.activeElement === campo) continue;
    campo.value = campo.dataset.original = varios || escondido ? "" : String(r[campo.dataset.campo]);
  }
  const total = Math.max(r.max, r.atual + r.temp, 1);
  secao.querySelector(".cheio").style.width = `${varios || escondido ? 0 : 100 * r.atual / total}%`;
  secao.querySelector(".extra").style.width = `${varios || escondido ? 0 : 100 * r.temp / total}%`;
}

/* ---------- Condições ---------- */
function pintarCondicoes(estados) {
  const contagem = new Map();
  for (const e of estados) for (const c of e.condicoes) {
    const x = contagem.get(c.id) ?? { ...c, n: 0 };
    x.n++;
    contagem.set(c.id, x);
  }
  if (!contagem.has(aberta)) aberta = null;
  $("#ativas").replaceChildren(...[...contagem.values()].map(c => criar("span", { className: "ficha-cond" },
    criar("button", {
      type: "button", className: "nome", ariaExpanded: String(aberta === c.id),
      onclick: () => { aberta = aberta === c.id ? null : c.id; pintarCondicoes(estados); },
    }, criar("img", { src: iconeDaCondicao(c.nome), alt: "" }), c.nome + (c.n < estados.length ? ` (${c.n}/${estados.length})` : "")),
    criar("button", {
      type: "button", className: "tirar", ariaLabel: `Remover ${c.nome}`, title: `Remover ${c.nome}`,
      onclick: () => gravar({ tipo: "tirar", id: c.id }),
    }, "×"))));
  $("#semCondicoes").hidden = contagem.size > 0;
  const descricao = codice.find(c => c.id === aberta)?.descricao;
  $("#descricao").textContent = descricao || "Sem descrição no Códice.";
  $("#descricao").hidden = !aberta;

  const busca = semAcento($("#busca").value.trim());
  // na ficha do jogador só entra o que o Mestre liberou, como no site
  const soLiberadas = !eu.ehMestre && estados.some(e => e.vinculo?.tipo === "jogador");
  const faltam = codice.filter(c => (!soLiberadas || c.liberada) && contagem.get(c.id)?.n !== estados.length && semAcento(c.nome).includes(busca));
  $("#lista").replaceChildren(...faltam.map(c => criar("button", {
    type: "button", title: c.descricao || "",
    onclick: () => { $("#busca").value = ""; gravar({ tipo: "por", condicao: { id: c.id, nome: c.nome } }); },
  }, criar("img", { src: iconeDaCondicao(c.nome), alt: "" }), c.nome)));
  $("#nada").hidden = faltam.length > 0;
  $("#nada").textContent = soLiberadas && !busca ? "O Mestre ainda não liberou condições para as fichas." : "Nada encontrado no Códice.";
}

/* ---------- Ficha e dono ---------- */
const chaveDe = v => v ? `${v.tipo}:${v.id}` : "";

function pintarLigacao(estados) {
  const um = tokens.length === 1, v = um ? estados[0].vinculo : null;
  $("#ligacao").hidden = !um || !posso();
  if (!um) return;
  $("#abrirFicha").hidden = !v;

  const s = $("#vinculo");
  if (document.activeElement !== s) {
    const grupo = (label, itens) => itens.length ? [Object.assign(criar("optgroup", { label }, ...itens.map(o => criar("option", { value: chaveDe(o), textContent: o.nome }))))] : [];
    const lista = Object.values(opcoes).flat();
    s.replaceChildren(criar("option", { value: "", textContent: "nenhuma (valores só no token)" }),
      // a ligação atual aparece mesmo sem login para listar as fichas
      ...(v && !lista.some(o => chaveDe(o) === chaveDe(v)) ? [criar("option", { value: chaveDe(v), textContent: v.nome })] : []),
      ...grupo("Jogadores", opcoes.fichas), ...grupo("NPCs", opcoes.npcs), ...grupo("Monstros", opcoes.monstros));
    s.value = chaveDe(v);
  }

  $("#campoDono").hidden = !eu.ehMestre;
  const d = $("#dono"), dono = tokens[0].createdUserId;
  if (eu.ehMestre && document.activeElement !== d) {
    const pessoas = [{ id: eu.meuId, name: "Mestre (você)" }, ...jogadores.filter(j => j.id !== eu.meuId)];
    if (!pessoas.some(j => j.id === dono)) pessoas.push({ id: dono, name: "alguém fora da sala" });
    d.replaceChildren(...pessoas.map(j => criar("option", { value: j.id, textContent: j.name })));
    d.value = dono;
  }
}

/* ---------- Tela ---------- */
function pintar() {
  $("#painel").hidden = !tokens.length;
  $("#semToken").hidden = tokens.length > 0;
  if (!tokens.length) return;
  const estados = tokens.map(lerEstado), edita = posso();
  $("#titulo").textContent = tokens.length > 1 ? `${tokens.length} tokens` : tokens[0].text?.plainText || tokens[0].name;
  $("#painel").classList.toggle("leitura", !edita);
  $("#soLeitura").hidden = edita;
  document.querySelectorAll("[data-recurso]").forEach(s => pintarRecurso(s, estados));
  pintarCondicoes(estados);
  pintarLigacao(estados);
  $("#visibilidade").hidden = !eu.ehMestre;
  const v = new Set(estados.map(e => e.visivel));
  $("#visivel").value = v.size === 1 ? [...v][0] : "";
}

async function atualizar(itens) {
  const todos = itens ?? await OBR.scene.items.getItems(ids);
  tokens = todos.filter(i => ids.includes(i.id) && ehToken(i));
  pintar();
}

async function mudouConta() {
  eu = await quemSou();
  const doMestre = eu.ehMestre && eu.contas.npcs;
  const [fichas, npcs, monstros] = await Promise.all([
    eu.contas.jogadores ? listarFichas().catch(() => []) : [],
    doMestre ? listarNpcs().catch(() => []) : [],
    doMestre ? listarMonstros().catch(() => []) : [],
  ]);
  opcoes = { fichas, npcs, monstros };
  pintarConta();
  pintar();
}

OBR.onReady(async () => {
  document.querySelectorAll("[data-recurso]").forEach(ligarRecurso);
  $("#adicionar").ontoggle = ev => { if (ev.target.open) $("#busca").focus(); };
  $("#busca").oninput = pintar;
  $("#busca").onkeydown = ev => { if (ev.key === "Enter" && $("#busca").value.trim()) $("#lista button")?.click(); };
  $("#visivel").onchange = ev => gravar({ tipo: "visivel", valor: ev.target.value });
  $("#vinculo").onchange = ev => {
    const novo = Object.values(opcoes).flat().find(o => chaveDe(o) === ev.target.value);
    ev.target.blur();
    if (posso()) tentar(() => novo ? ligar([tokens[0]], novo) : desligar(tokens[0]));
  };
  $("#dono").onchange = ev => {
    const id = ev.target.value;
    ev.target.blur();
    tentar(() => OBR.scene.items.updateItems([tokens[0].id], ([item]) => { item.createdUserId = id; }));
  };
  $("#abrirFicha").onclick = () => abrirJanela(lerEstado(tokens[0]).vinculo);

  // os ids do endereço são os tokens do clique; valem até a seleção mudar
  ids = new URLSearchParams(location.search).get("ids")?.split(",").filter(Boolean) ?? [];
  if (!ids.length) ids = await OBR.player.getSelection() ?? [];
  [eu, jogadores] = await Promise.all([quemSou(), OBR.party.getPlayers()]);
  await atualizar();
  pintarConta = montarConta($("#conta"), { gm: eu.gm, compacto: true, aoMudar: mudouConta });
  OBR.scene.items.onChange(atualizar);
  OBR.party.onChange(p => { jogadores = p; pintar(); });
  OBR.player.onChange(p => {
    const nova = p.selection ?? [];
    // seleção vazia = janela fechando; manter os ids deixa o último campo editado salvar
    if (nova.length) ids = nova;
    if ((p.role === "GM") !== eu.gm) mudouConta();
    atualizar();
  });
  aoMudarConta(mudouConta);
  buscarCodice().then(l => { codice = l; pintar(); }, erro => console.warn("Códice: usando a lista guardada.", erro));
});
