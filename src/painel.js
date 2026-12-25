import OBR from "@owlbear-rodeo/sdk";
import { buscarCodice, codiceGuardado, iconeDaCondicao } from "./codice.js";
import { ehToken, lerEstado, mudarEstados } from "./dados.js";
import { aplicarDelta, definirCampo, oQueVe, porCondicao, semAcento, tirarCondicao } from "./regras.js";

const $ = s => document.querySelector(s);
let ids = [], tokens = [], ehMestre = false, codice = codiceGuardado(), aberta = null;

const criar = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
};

async function gravar(mudar, alvo = ids) {
  $("#aviso").hidden = true;
  try {
    await mudarEstados(alvo, mudar);
  } catch (erro) {
    console.error(erro);
    $("#aviso").textContent = "Não deu para salvar. Confira se você pode mexer neste token.";
    $("#aviso").hidden = false;
  }
  await atualizar();
}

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
    gravar(e => ({ ...e, [tipo]: aplicarDelta(e[tipo], s * n) }));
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
      const novo = definirCampo(inicio, campo.dataset.campo, valor);
      gravar(e => ({ ...e, [tipo]: novo }), tokens);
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
  const escondido = estados.some(e => oQueVe(e, ehMestre) !== "tudo");
  const r = estados[0][tipo];
  secao.classList.toggle("varios", varios || escondido);
  secao.querySelector(".resumo").textContent = escondido ? "valores ocultos" : varios ? `aplica nos ${estados.length}` : "";
  for (const campo of secao.querySelectorAll("[data-campo]")) {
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
      onclick: () => gravar(e => tirarCondicao(e, c.id)),
    }, "×"))));
  $("#semCondicoes").hidden = contagem.size > 0;
  const descricao = codice.find(c => c.id === aberta)?.descricao;
  $("#descricao").textContent = descricao || "Sem descrição no Códice.";
  $("#descricao").hidden = !aberta;

  const busca = semAcento($("#busca").value.trim());
  const faltam = codice.filter(c => contagem.get(c.id)?.n !== estados.length && semAcento(c.nome).includes(busca));
  $("#lista").replaceChildren(...faltam.map(c => criar("button", {
    type: "button", title: c.descricao || "",
    onclick: () => { $("#busca").value = ""; gravar(e => porCondicao(e, c)); },
  }, criar("img", { src: iconeDaCondicao(c.nome), alt: "" }), c.nome)));
  $("#nada").hidden = faltam.length > 0;
}

/* ---------- Tela ---------- */
function pintar() {
  $("#painel").hidden = !tokens.length;
  $("#semToken").hidden = tokens.length > 0;
  if (!tokens.length) return;
  const estados = tokens.map(lerEstado);
  $("#titulo").textContent = tokens.length > 1 ? `${tokens.length} tokens` : tokens[0].text?.plainText || tokens[0].name;
  document.querySelectorAll("[data-recurso]").forEach(s => pintarRecurso(s, estados));
  pintarCondicoes(estados);
  $("#visibilidade").hidden = !ehMestre;
  const v = new Set(estados.map(e => e.visivel));
  $("#visivel").value = v.size === 1 ? [...v][0] : "";
}

async function atualizar(itens) {
  const todos = itens ?? await OBR.scene.items.getItems(ids);
  tokens = todos.filter(i => ids.includes(i.id) && ehToken(i));
  pintar();
}

OBR.onReady(async () => {
  document.querySelectorAll("[data-recurso]").forEach(ligarRecurso);
  $("#busca").oninput = pintar;
  $("#busca").onkeydown = ev => { if (ev.key === "Enter" && $("#busca").value.trim()) $("#lista button")?.click(); };
  $("#visivel").onchange = ev => { const visivel = ev.target.value; gravar(e => ({ ...e, visivel })); };

  ehMestre = await OBR.player.getRole() === "GM";
  // os ids do endereço são os tokens do clique; valem até a seleção mudar
  ids = new URLSearchParams(location.search).get("ids")?.split(",").filter(Boolean) ?? [];
  if (!ids.length) ids = await OBR.player.getSelection() ?? [];
  await atualizar();
  OBR.scene.items.onChange(atualizar);
  OBR.player.onChange(p => {
    ehMestre = p.role === "GM";
    const nova = p.selection ?? [];
    // seleção vazia = menu fechando; manter os ids deixa o último campo editado salvar
    if (nova.length) ids = nova;
    atualizar();
  });
  buscarCodice().then(l => { codice = l; pintar(); }, erro => console.warn("Códice: usando a lista guardada.", erro));
});
