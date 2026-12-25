// Lista de iniciativa do botão La Magie, para o Mestre e para os jogadores.
import OBR from "@owlbear-rodeo/sdk";
import { iconeDaCondicao } from "./codice.js";
import * as combate from "./combate.js";
import { aoMudarConta, contas } from "./conta.js";
import { ehToken, lerEstado } from "./dados.js";
import { lerNumero, ordenar } from "./iniciativa.js";
import { oQueVe } from "./regras.js";

const $ = s => document.querySelector(s);
const sinal = n => (n < 0 ? "" : "+") + n;
const criar = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };

export async function montarIniciativa({ ehMestre }) {
  const meuId = OBR.player.id;
  let itens = [], selecao = [], atual = null, pessoas = [], confirmar = 0, souMestre = false;

  const meu = p => p.item.createdUserId === meuId;
  const visivel = p => ehMestre || p.item.visible;
  const temMestre = () => ehMestre || pessoas.some(j => j.role === "GM");
  // do Mestre: nem ligado a ficha de jogador, nem de alguém da sala
  const doMestre = p => lerEstado(p.item).vinculo?.tipo !== "jogador" && !pessoas.some(j => j.role === "PLAYER" && j.id === p.item.createdUserId);

  async function fazer(acao) {
    $("#erroIni").hidden = true;
    try { await acao(); } catch (erro) {
      console.error(erro);
      $("#erroIni").textContent = "Não deu para salvar a iniciativa. Tente de novo.";
      $("#erroIni").hidden = false;
    }
  }

  async function mostrar(p) {
    const [b, escala, w, h] = await Promise.all([OBR.scene.items.getItemBounds([p.id]), OBR.viewport.getScale(), OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
    await OBR.viewport.animateTo({ scale: escala, position: { x: w / 2 - b.center.x * escala, y: h / 2 - b.center.y * escala } });
    if (ehMestre) await OBR.player.select([p.id], true);
  }

  function campo(p, valor, rotulo, classe, salvar, texto = String(valor ?? ""), vazio = false) {
    const c = criar("input", { value: texto, className: classe, inputMode: "decimal", ariaLabel: `${rotulo} de ${p.nome}`, title: rotulo, placeholder: "?" });
    c.onfocus = () => c.select();
    c.onkeydown = ev => { if (ev.key === "Enter") c.blur(); };
    c.onblur = () => {
      const n = lerNumero(c.value), voltar = vazio && !c.value.trim();
      if (voltar || (n !== null && n !== valor)) fazer(() => salvar(n)); else c.value = texto;
      // a lista espera o campo soltar o foco para se redesenhar
      setTimeout(pintar, 0);
    };
    return c;
  }

  function linha(p) {
    const e = lerEstado(p.item), ve = oQueVe(e, souMestre), possoRolar = !ehMestre && meu(p) && p.valor === null && temMestre();
    const li = criar("li", { className: [atual?.vez === p.id && "vez", ehMestre && !p.item.visible && "oculto", ve === "tudo" && e.pv.max && !e.pv.atual && "caido"].filter(Boolean).join(" ") });
    if (atual?.vez === p.id) li.setAttribute("aria-current", "true");
    li.append(ehMestre || possoRolar
      ? campo(p, p.valor, "Iniciativa", "ini", n => ehMestre ? combate.definirValor(p.id, n) : combate.pedirValor(p, n))
      : criar("b", { className: "ini", textContent: p.valor ?? "?" }));
    const info = [
      ve === "tudo" && e.pv.max > 0 && `PV ${e.pv.atual}/${e.pv.max}`,
      p.dado !== null && `d20: ${p.dado}`,
      ehMestre && !p.item.visible && "escondido",
    ].filter(Boolean).join(", ");
    li.append(criar("button", { type: "button", className: "quemE", title: `Mostrar ${p.nome} no mapa`, onclick: () => fazer(() => mostrar(p)) },
      criar("img", { src: p.item.image.url, alt: "", loading: "lazy" }),
      criar("span", {}, criar("span", { className: "nomeIni", textContent: p.nome }), criar("small", { textContent: info }),
        criar("span", { className: "condIni" }, ...e.condicoes.slice(0, 6).map(c => criar("img", { src: iconeDaCondicao(c.nome), alt: c.nome, title: c.nome }))))));
    if (ehMestre) li.append(
      campo(p, p.bonus, `Bônus de iniciativa ${p.ajuste !== null ? "digitado; apague para usar o da ficha" : p.daFicha !== null ? "da ficha" : "(sem valor na ficha)"}`,
        p.ajuste === null ? "bonus" : "bonus digitado", n => combate.definirBonus(p.id, n), sinal(p.bonus), true),
      criar("button", { type: "button", textContent: "d20", title: `Rolar por ${p.nome}`, onclick: () => fazer(() => combate.rolar([p.id])) }),
      criar("button", { type: "button", className: "tirar", textContent: "×", ariaLabel: `Tirar ${p.nome} do combate`, onclick: () => fazer(() => combate.tirar([p.id])) }));
    else if (possoRolar) li.append(criar("button", { type: "button", className: "principal", textContent: `Rolar ${sinal(p.bonus)}`, onclick: ev => { ev.target.disabled = true; fazer(() => combate.pedirRolagem(p)); } }));
    return li;
  }

  function pintar() {
    if ($("#ordem").contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
    const todos = combate.participantes(itens);
    const { ordem, faltam } = ordenar(todos.filter(visivel));
    const daVez = todos.find(p => p.id === atual?.vez);
    $("#rodada").textContent = atual ? `Rodada ${atual.rodada}` : "Iniciativa";
    $("#daVez").textContent = !atual ? "" : daVez && visivel(daVez) ? `Vez de ${daVez.nome}.` : ehMestre ? "O token da vez saiu do combate. Passe para o próximo." : "Aguardando o Mestre.";
    $("#daVez").hidden = !atual;
    $("#ordem").replaceChildren(...ordem.map(linha), ...faltam.map(linha));
    $("#semOrdem").hidden = ordem.length + faltam.length > 0;
    $("#semOrdem").textContent = ehMestre ? "Ninguém no combate. Selecione tokens no mapa ou adicione todos." : "Nenhum combate agora.";

    $("#passarVez").hidden = ehMestre || !daVez || !meu(daVez) || !temMestre();
    if (!ehMestre) return;
    const dentro = new Set(todos.map(p => p.id));
    const fora = itens.filter(i => ehToken(i) && !dentro.has(i.id)), escolhidos = fora.filter(i => selecao.includes(i.id));
    const novos = escolhidos.length ? escolhidos : fora;
    $("#adicionarIni").hidden = !novos.length;
    $("#adicionarIni").textContent = escolhidos.length ? `Adicionar selecionados (${novos.length})` : `Adicionar todos do mapa (${novos.length})`;
    $("#adicionarIni").onclick = () => fazer(() => combate.por(novos.map(i => i.id)));
    const inimigos = faltam.filter(doMestre);
    $("#rolarInimigos").hidden = !inimigos.length;
    $("#rolarInimigos").textContent = `Rolar inimigos (${inimigos.length})`;
    $("#rolarInimigos").onclick = () => fazer(() => combate.rolar(inimigos.map(p => p.id)));
    $("#rolarFaltam").hidden = faltam.length === inimigos.length;
    $("#rolarFaltam").textContent = `Rolar todos que faltam (${faltam.length})`;
    $("#rolarFaltam").onclick = () => fazer(() => combate.rolar(faltam.map(p => p.id)));
    $("#comecar").hidden = Boolean(atual) || !ordem.length;
    $("#turnos").hidden = !atual;
    $("#encerrar").hidden = !atual && !todos.length;
    $("#encerrar").textContent = confirmar ? "Clique de novo para encerrar" : atual ? "Encerrar combate" : "Limpar lista";
  }

  $("#comecar").onclick = () => fazer(combate.iniciar);
  $("#proximo").onclick = () => fazer(() => combate.passar(1));
  $("#anterior").onclick = () => fazer(() => combate.passar(-1));
  $("#passarVez").onclick = () => fazer(() => combate.pedirPassar(atual));
  $("#encerrar").onclick = () => {
    if (!confirmar) { confirmar = setTimeout(() => { confirmar = 0; pintar(); }, 4000); pintar(); return; }
    clearTimeout(confirmar);
    confirmar = 0;
    fazer(combate.encerrar);
  };

  async function lerCena() {
    const pronta = await OBR.scene.isReady();
    [itens, atual] = pronta ? await Promise.all([OBR.scene.items.getItems(), combate.lerCombate()]) : [[], null];
    pintar();
  }
  [pessoas, selecao] = await Promise.all([OBR.party.getPlayers(), OBR.player.getSelection().then(s => s ?? [])]);
  await lerCena();
  // vida escondida só aparece para o Mestre do site
  const verConta = async () => { souMestre = (await contas()).mestre; pintar(); };
  aoMudarConta(verConta);
  verConta();
  OBR.scene.onReadyChange(lerCena);
  OBR.scene.items.onChange(l => { itens = l; pintar(); });
  combate.aoMudarCombate(c => { atual = c; pintar(); });
  OBR.party.onChange(p => { pessoas = p; pintar(); });
  OBR.player.onChange(p => { selecao = p.selection ?? []; pintar(); });
}
