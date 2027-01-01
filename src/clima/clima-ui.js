// Editor de clima do Mestre: a aba Clima (com escolha do lugar) e a janela do botão direito no mapa.
import OBR from "@owlbear-rodeo/sdk";
import { aoMudarAtivos, aoMudarModo, aoMudarSalvos, climasDoMapa, gravarAtivos, gravarNosMapas, gravarSalvos, lerAtivos, lerModo, lerSalvos, mudarModo } from "./guarda.js";
import { distribuir, FORMAS, MAX_ATIVOS, MAX_SALVOS, NIVEIS, normalizar, NUMEROS, PRONTOS } from "./modelo.js";

let raiz = document;
const $ = s => raiz.querySelector(s);
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

const MOLDE = `
  <label class="campo" id="campoLugar">Onde
    <select id="lugarClima"></select>
  </label>
  <strong id="tituloAtivos"></strong>
  <p id="erroClima" role="alert" hidden></p>
  <div id="climasAtivos"></div>
  <strong>Climas prontos</strong>
  <div id="climasProntos" class="climas"></div>
  <strong id="tituloSalvos" hidden>Meus climas</strong>
  <div id="climasSalvos" class="climas"></div>
  <button type="button" id="criarClima">Criar um clima do zero</button>`;

const GRUPOS = [
  ["Partículas", [["cor1", "Cor"], ["cor2", "Segunda cor e raios"], ["quantidade", "Quantidade"], ["tamanho", "Tamanho"], ["velocidade", "Velocidade"], ["direcao", "Ângulo exato"], ["brilho", "Brilho"]]],
  ["Ambiente", [["cor3", "Cor da névoa e do chão"], ["nevoa", "Névoa"], ["chao", "Poças ou acúmulo no chão"], ["raios", "Raios"]]],
  ["Filtro no mapa", [["corFiltro", "Cor do filtro"], ["filtro", "Força da cor"], ["cinza", "Tirar as cores"], ["escuro", "Escurecer"], ["borda", "Fechar as bordas"], ["tremor", "Tremor"]]],
];
// graus no sentido do relógio a partir da direita, na ordem da grade 3 x 3
const ROSA = [[225, "cima e esquerda"], [270, "cima"], [315, "cima e direita"], [180, "esquerda"], null, [0, "direita"], [135, "baixo e esquerda"], [90, "baixo"], [45, "baixo e direita"]];

// alvo: [] é a cena toda; senão, os ids dos mapas que recebem o mesmo clima
let alvo = [], ativos = [], daCena = [], salvos = [], mapas = [], editando = null, finos = false;
let relogio = 0, porGravar = false, gravando = Promise.resolve();

function avisar(texto) { $("#erroClima").textContent = texto; $("#erroClima").hidden = !texto; }

/* Grava no máximo uma vez a cada 150 ms, para a barra correr sem encher a rede. */
function gravar() {
  porGravar = true;
  relogio ||= setTimeout(enviar, 150);
}
function enviar() {
  clearTimeout(relogio);
  relogio = 0;
  if (!porGravar) return gravando;
  porGravar = false;
  const lista = ativos, ids = alvo;
  gravando = gravando.then(() => ids.length ? gravarNosMapas(ids, lista) : gravarAtivos(lista)).then(() => avisar(""), erro => {
    console.error(erro);
    avisar("Não deu para mudar o clima. Veja se a cena está aberta e se o mapa ainda existe.");
  });
  return gravando;
}

const mudar = (id, mudanca) => { ativos = ativos.map(c => c.id === id ? { ...c, ...mudanca } : c); gravar(); };
const tirar = id => { ativos = ativos.filter(c => c.id !== id); if (editando === id) editando = null; gravar(); pintar(); };
function ligar(clima) {
  if (ativos.length >= MAX_ATIVOS) return;
  ativos = [...ativos, normalizar({ ...clima, onde: null })];
  // quem acabou de ligar quer escolher a intensidade
  editando = clima.id;
  finos = false;
  gravar();
  pintar();
}

const amostra = c => {
  const s = el("span", { className: "amostra", ariaHidden: "true" });
  s.style.background = `linear-gradient(135deg, ${c.cor1} 0 34%, ${c.cor2} 34% 67%, ${c.cor3} 67%)`;
  return s;
};

function botaoClima(c) {
  const ligado = ativos.some(a => a.id === c.id);
  const b = el("button", { type: "button", disabled: !ligado && ativos.length >= MAX_ATIVOS }, amostra(c), c.nome);
  b.ariaPressed = String(ligado);
  b.dataset.clima = c.id;
  b.onclick = () => ligado ? tirar(c.id) : ligar(c);
  return b;
}

function campo(c, chave, rotulo) {
  if (!NUMEROS[chave]) {
    const cor = el("input", { type: "color", value: c[chave] });
    cor.oninput = () => mudar(c.id, { [chave]: cor.value });
    return el("label", { className: "ajuste" }, el("span", { textContent: rotulo }), cor);
  }
  const barra = el("input", { type: "range", min: 0, max: NUMEROS[chave][1], step: chave === "direcao" ? 5 : 1, value: c[chave] });
  const valor = el("output");
  const mostrar = () => {
    if (chave !== "direcao") { valor.textContent = barra.value; return; }
    valor.textContent = "→";
    valor.className = "seta";
    valor.style.transform = `rotate(${barra.value}deg)`;
  };
  mostrar();
  barra.dataset.campo = chave;
  barra.mostrar = mostrar;
  barra.oninput = () => {
    mostrar();
    if (chave === "direcao") barra.closest(".editor").querySelector(".rosa").marcar(+barra.value);
    mudar(c.id, { [chave]: +barra.value });
  };
  return el("label", { className: "ajuste" }, el("span", { textContent: rotulo }), barra, valor);
}

function niveis(c, chave, rotulo) {
  const grupo = el("fieldset", { className: "niveis" }, el("legend", { textContent: rotulo }));
  NIVEIS[chave].forEach((nome, i) => {
    const b = el("button", { type: "button", textContent: nome });
    b.ariaPressed = String(c[chave] === i + 1);
    b.onclick = () => {
      mudar(c.id, { [chave]: i + 1 });
      grupo.querySelectorAll("button").forEach(x => { x.ariaPressed = String(x === b); });
    };
    grupo.append(b);
  });
  return grupo;
}

function direcao(c) {
  const grade = el("div", { className: "rosa" });
  const marcar = graus => grade.querySelectorAll("button").forEach(b => { b.ariaPressed = String((Math.round(graus / 45) * 45) % 360 === +b.dataset.graus); });
  for (const r of ROSA) {
    if (!r) { grade.append(el("span")); continue; }
    const b = el("button", { type: "button", ariaLabel: `Para ${r[1]}`, title: `Para ${r[1]}` }, el("i", { textContent: "→", ariaHidden: "true" }));
    b.dataset.graus = r[0];
    b.firstChild.style.transform = `rotate(${r[0]}deg)`;
    b.onclick = () => {
      mudar(c.id, { direcao: r[0] });
      marcar(r[0]);
      const barra = grade.closest(".editor").querySelector("[data-campo=direcao]");
      barra.value = r[0];
      barra.mostrar();
    };
    grade.append(b);
  }
  marcar(c.direcao);
  grade.marcar = marcar;
  return el("fieldset", {}, el("legend", { textContent: "Direção" }), grade);
}

function editor(c) {
  const nome = el("input", { type: "text", value: c.nome, maxLength: 40 });
  nome.oninput = () => { mudar(c.id, { nome: nome.value }); nome.closest("article").querySelector("header b").textContent = nome.value; };
  const forma = el("select");
  for (const f in FORMAS) forma.append(el("option", { value: f, textContent: FORMAS[f], selected: f === c.forma }));
  forma.onchange = () => mudar(c.id, { forma: forma.value });
  const guardar = el("button", { type: "button", className: "principal", textContent: salvos.some(s => s.id === c.id) ? "Atualizar em Meus climas" : "Salvar em Meus climas" });
  guardar.onclick = () => salvar(c.id);
  const ajustes = el("details", { open: finos }, el("summary", { textContent: "Ajustes finos" }),
    el("label", { className: "campo" }, "Nome", nome),
    el("label", { className: "campo" }, "Forma da partícula", forma),
    ...GRUPOS.map(([titulo, campos]) => el("fieldset", {}, el("legend", { textContent: titulo }), ...campos.map(([k, r]) => campo(c, k, r)))));
  ajustes.ontoggle = () => { finos = ajustes.open; };
  return el("div", { className: "editor" }, niveis(c, "intensidade", "Intensidade"), niveis(c, "vento", "Vento"), direcao(c), ajustes, guardar);
}

async function salvar(id) {
  const c = normalizar(ativos.find(a => a.id === id));
  const jaTinha = salvos.some(s => s.id === id);
  if (!jaTinha && salvos.length >= MAX_SALVOS) return avisar(`Cabem ${MAX_SALVOS} climas salvos. Apague um antes de salvar outro.`);
  // um clima pronto editado vira outro clima, sem tomar o lugar do original
  const novo = { ...c, id: PRONTOS.some(p => p.id === id) ? crypto.randomUUID() : id };
  try {
    // os mapas são desta cena; o clima salvo serve para qualquer uma
    const lista = jaTinha ? salvos.map(s => s.id === id ? { ...novo, onde: null } : s) : [...salvos, { ...novo, onde: null }];
    await gravarSalvos(lista);
    salvos = lista;
  } catch (erro) {
    console.error(erro);
    return avisar("Não deu para salvar. A sala pode estar sem espaço: apague um clima salvo e tente de novo.");
  }
  if (novo.id !== id) { ativos = ativos.map(a => a.id === id ? novo : a); editando = novo.id; gravar(); }
  avisar("");
  pintar();
}

async function apagarSalvo(c, botao) {
  // dois cliques: apagar não tem volta
  if (!botao.dataset.certeza) { botao.dataset.certeza = "1"; botao.textContent = "Apagar?"; return; }
  const lista = salvos.filter(s => s.id !== c.id);
  try { await gravarSalvos(lista); salvos = lista; pintar(); } catch (erro) { console.error(erro); avisar("Não deu para apagar. Tente de novo."); }
}

function pintarLugares() {
  const conta = n => n ? ` (${n})` : "";
  $("#lugarClima").replaceChildren(
    ...mapas.map(m => el("option", { value: m.id, textContent: `${m.name || "Mapa sem nome"}${conta(climasDoMapa(m).length)}` })),
    el("option", { value: "", textContent: `Cena toda${conta(daCena.length)}` }));
  $("#lugarClima").value = alvo[0] ?? "";
}

function pintar() {
  pintarLugares();
  $("#tituloAtivos").textContent = ativos.length ? `Ligados aqui: ${ativos.length} de ${MAX_ATIVOS}` : `Nenhum clima aqui. Dá para ligar até ${MAX_ATIVOS} juntos.`;
  $("#climasAtivos").replaceChildren(...ativos.map(c => {
    const aberto = editando === c.id;
    const ajustar = el("button", { type: "button", textContent: aberto ? "Fechar" : "Ajustar" });
    ajustar.ariaExpanded = String(aberto);
    ajustar.onclick = () => { editando = aberto ? null : c.id; pintar(); };
    const fora = el("button", { type: "button", textContent: "Tirar" });
    fora.onclick = () => tirar(c.id);
    return el("article", {}, el("header", {}, amostra(c), el("b", { textContent: c.nome }), ajustar, fora), ...(aberto ? [editor(c)] : []));
  }));
  $("#criarClima").disabled = ativos.length >= MAX_ATIVOS;
  $("#climasProntos").replaceChildren(...PRONTOS.map(botaoClima));
  $("#tituloSalvos").hidden = !salvos.length;
  $("#climasSalvos").replaceChildren(...salvos.map(c => {
    const x = el("button", { type: "button", className: "apagar", textContent: "×" });
    x.ariaLabel = `Apagar ${c.nome}`;
    x.onclick = () => apagarSalvo(c, x);
    return el("div", { className: "salvo" }, botaoClima(c), x);
  }));
}

const listaDoAlvo = () => {
  const mapa = mapas.find(m => m.id === alvo[0]);
  return alvo.length ? mapa ? climasDoMapa(mapa) : [] : daCena;
};
async function escolherLugar(ids) {
  await enviar();
  alvo = ids;
  editando = null;
  ativos = listaDoAlvo();
  pintar();
}

/** A versão 0.6.0 guardava na cena o clima preso a mapas: passa cada um para o seu mapa. */
async function levarParaMapas(cena, itens) {
  if (!cena.some(c => c.onde)) return false;
  const antes = itens.map(m => ({ id: m.id, climas: climasDoMapa(m) }));
  const novo = distribuir(cena, antes);
  for (const [i, m] of novo.mapas.entries()) if (m.climas.length !== antes[i].climas.length) await gravarNosMapas([m.id], m.climas);
  await gravarAtivos(novo.cena);
  return true;
}

/** `fixos`: ids dos mapas do botão direito. Sem eles, o Mestre escolhe o lugar na lista. */
export async function montarClima(onde, fixos = null) {
  raiz = onde;
  raiz.innerHTML = MOLDE;
  $("#campoLugar").hidden = !!fixos;
  $("#lugarClima").onchange = ev => escolherLugar(ev.target.value ? [ev.target.value] : []);
  $("#criarClima").onclick = () => { ligar({ id: crypto.randomUUID(), nome: "Novo clima" }); finos = true; pintar(); };

  const buscarMapas = () => OBR.scene.items.getItems(i => i.layer === "MAP");
  async function lerCena() {
    // o que ainda não foi gravado era da cena anterior
    clearTimeout(relogio);
    relogio = 0;
    porGravar = false;
    editando = null;
    const pronta = await OBR.scene.isReady();
    [daCena, mapas] = pronta ? await Promise.all([lerAtivos(), buscarMapas()]) : [[], []];
    if (pronta && await levarParaMapas(daCena, mapas).catch(erro => { console.error(erro); return false; })) [daCena, mapas] = await Promise.all([lerAtivos(), buscarMapas()]);
    const selecao = await OBR.player.getSelection() ?? [];
    const mapa = mapas.find(m => selecao.includes(m.id)) ?? mapas.find(m => climasDoMapa(m).length) ?? (daCena.length ? null : mapas[0]);
    alvo = fixos ?? (mapa ? [mapa.id] : []);
    ativos = listaDoAlvo();
    pintar();
  }
  function veioDeFora() {
    // o mapa escolhido foi apagado: volta para um lugar que existe
    if (!fixos && alvo.length && !mapas.some(m => m.id === alvo[0])) { porGravar = false; escolherLugar(mapas[0] ? [mapas[0].id] : []); return; }
    const lista = listaDoAlvo();
    pintarLugares();
    // com o editor aberto, o que está na tela manda; o eco da própria gravação não redesenha
    if (porGravar || JSON.stringify(lista) === JSON.stringify(ativos.map(normalizar))) return;
    if (editando && document.activeElement?.closest(".editor")) return;
    ativos = lista;
    pintar();
  }
  let assinatura = "";
  OBR.scene.items.onChange(itens => {
    const novos = itens.filter(i => i.layer === "MAP");
    const nova = JSON.stringify(novos.map(m => [m.id, m.name, climasDoMapa(m)]));
    if (nova === assinatura) return;
    assinatura = nova;
    mapas = novos;
    veioDeFora();
  });
  aoMudarAtivos(lista => { daCena = lista.filter(c => !c.onde); veioDeFora(); });
  aoMudarSalvos(lista => { if (JSON.stringify(lista) !== JSON.stringify(salvos)) { salvos = lista; pintar(); } });
  OBR.scene.onReadyChange(lerCena);
  addEventListener("pagehide", enviar);
  salvos = await lerSalvos();
  await lerCena();
}

export function montarQualidade() {
  const s = document.querySelector("#modoClima");
  s.value = lerModo();
  s.onchange = () => { if (!mudarModo(s.value)) s.value = lerModo(); };
  aoMudarModo(m => { s.value = m; });
}
