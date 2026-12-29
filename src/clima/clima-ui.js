// Aba Clima do Mestre: liga até três climas e edita cada um ao vivo.
import OBR from "@owlbear-rodeo/sdk";
import { aoMudarAtivos, aoMudarModo, aoMudarSalvos, gravarAtivos, gravarSalvos, lerAtivos, lerModo, lerSalvos, mudarModo } from "./guarda.js";
import { FORMAS, MAX_ATIVOS, MAX_SALVOS, normalizar, NUMEROS, PRONTOS } from "./modelo.js";

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

const GRUPOS = [
  ["Partículas", [["cor1", "Cor"], ["cor2", "Segunda cor e raios"], ["quantidade", "Quantidade"], ["tamanho", "Tamanho"], ["velocidade", "Velocidade"], ["direcao", "Direção"], ["brilho", "Brilho"]]],
  ["Ambiente", [["cor3", "Cor da névoa e do chão"], ["nevoa", "Névoa"], ["chao", "Poças ou acúmulo no chão"], ["raios", "Raios"]]],
  ["Filtro na cena", [["corFiltro", "Cor do filtro"], ["filtro", "Força da cor"], ["cinza", "Tirar as cores"], ["escuro", "Escurecer"], ["borda", "Fechar as bordas"], ["tremor", "Tremor"]]],
];

let ativos = [], salvos = [], mapas = [], editando = null;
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
  const lista = ativos;
  gravando = gravando.then(() => gravarAtivos(lista)).then(() => avisar(""), erro => {
    console.error(erro);
    avisar("Não deu para mudar o clima. Veja se há uma cena aberta.");
  });
  return gravando;
}

const mudar = (id, mudanca) => { ativos = ativos.map(c => c.id === id ? { ...c, ...mudanca } : c); gravar(); };
const tirar = id => { ativos = ativos.filter(c => c.id !== id); if (editando === id) editando = null; gravar(); pintar(); };
function ligar(clima) {
  if (ativos.length >= MAX_ATIVOS) return;
  ativos = [...ativos, normalizar(clima)];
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
  barra.oninput = () => { mostrar(); mudar(c.id, { [chave]: +barra.value }); };
  return el("label", { className: "ajuste" }, el("span", { textContent: rotulo }), barra, valor);
}

function lugar(c) {
  const caixa = el("fieldset", { className: "onde" }, el("legend", { textContent: "Onde aparece" }));
  const opcao = (texto, marcado, aoMudar) => {
    const i = el("input", { type: "checkbox", checked: marcado });
    i.onchange = () => aoMudar(i.checked);
    return el("label", { className: "chave" }, i, ` ${texto}`);
  };
  caixa.append(opcao("Cena toda", !c.onde, sim => { mudar(c.id, { onde: sim ? null : [] }); pintar(); }));
  if (c.onde) {
    const lista = el("div", { className: "mapas" });
    for (const m of mapas) lista.append(opcao(m.name || "Mapa sem nome", c.onde.includes(m.id), sim => {
      const onde = ativos.find(a => a.id === c.id).onde ?? [];
      mudar(c.id, { onde: sim ? [...onde, m.id] : onde.filter(i => i !== m.id) });
    }));
    caixa.append(mapas.length ? lista : el("p", { className: "fraco", textContent: "Esta cena não tem mapas." }));
  }
  return caixa;
}

function editor(c) {
  const nome = el("input", { type: "text", value: c.nome, maxLength: 40 });
  nome.oninput = () => { mudar(c.id, { nome: nome.value }); nome.closest("article").querySelector("header b").textContent = nome.value; };
  const forma = el("select");
  for (const f in FORMAS) forma.append(el("option", { value: f, textContent: FORMAS[f], selected: f === c.forma }));
  forma.onchange = () => mudar(c.id, { forma: forma.value });
  const guardar = el("button", { type: "button", className: "principal", textContent: salvos.some(s => s.id === c.id) ? "Atualizar em Meus climas" : "Salvar em Meus climas" });
  guardar.onclick = () => salvar(c.id);
  return el("div", { className: "editor" },
    el("label", { className: "campo" }, "Nome", nome),
    el("label", { className: "campo" }, "Forma da partícula", forma),
    ...GRUPOS.map(([titulo, campos]) => el("fieldset", {}, el("legend", { textContent: titulo }), ...campos.map(([k, r]) => campo(c, k, r)))),
    lugar(c), guardar);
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

function pintar() {
  $("#tituloAtivos").textContent = ativos.length ? `Na cena agora: ${ativos.length} de ${MAX_ATIVOS}` : `Sem clima na cena. Dá para ligar até ${MAX_ATIVOS} juntos.`;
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

export async function montarClima() {
  $("#criarClima").onclick = () => {
    const id = crypto.randomUUID();
    editando = id;
    ligar({ id, nome: "Novo clima" });
  };
  const usarMapas = itens => {
    const novos = itens.filter(i => i.layer === "MAP");
    const mudou = JSON.stringify(novos.map(m => [m.id, m.name])) !== JSON.stringify(mapas.map(m => [m.id, m.name]));
    mapas = novos;
    if (mudou) pintar();
  };
  async function lerCena() {
    // o que ainda não foi gravado era da cena anterior
    clearTimeout(relogio);
    relogio = 0;
    porGravar = false;
    editando = null;
    const pronta = await OBR.scene.isReady();
    [ativos, mapas] = pronta ? await Promise.all([lerAtivos(), OBR.scene.items.getItems(i => i.layer === "MAP")]) : [[], []];
    pintar();
  }
  aoMudarAtivos(lista => {
    // com o editor aberto, o que está na tela manda; o eco da própria gravação não redesenha
    if (porGravar || JSON.stringify(lista) === JSON.stringify(ativos.map(normalizar))) return;
    if (editando && document.activeElement?.closest(".editor")) return;
    ativos = lista;
    pintar();
  });
  aoMudarSalvos(lista => { if (JSON.stringify(lista) !== JSON.stringify(salvos)) { salvos = lista; pintar(); } });
  OBR.scene.onReadyChange(lerCena);
  OBR.scene.items.onChange(usarMapas);
  addEventListener("pagehide", enviar);
  salvos = await lerSalvos();
  await lerCena();
}

export function montarQualidade() {
  const s = $("#modoClima");
  s.value = lerModo();
  s.onchange = () => { if (!mudarModo(s.value)) s.value = lerModo(); };
  aoMudarModo(m => { s.value = m; });
}
