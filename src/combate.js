// Combate na cena do Owlbear. A iniciativa mora em cada token; a rodada e a vez, na cena.
// Só o Mestre grava. O jogador pede por mensagem e o cliente do Mestre confere, assim
// funciona mesmo que a sala não deixe jogadores editarem tokens.
import OBR from "@owlbear-rodeo/sdk";
import { ehToken, lerEstado } from "./dados.js";
import { avancar, comecar, d20, normalizarIni, ordenar } from "./iniciativa.js";
import { mudarSala } from "./sala.js";

const CHAVE_INI = "com.lamagie.tokens/iniciativa";
const CHAVE_COMBATE = "com.lamagie.tokens/combate";
const CANAL = "com.lamagie.tokens/pedido";

export const nomeDoToken = t => t.text?.plainText || t.name;
export const lerIni = t => {
  const ini = normalizarIni(t.metadata[CHAVE_INI]), daFicha = lerEstado(t).ini;
  return { ...ini, daFicha, bonus: ini.ajuste ?? daFicha ?? 0 };
};
export const participantes = itens => itens.filter(i => ehToken(i) && lerIni(i).dentro)
  .map(i => ({ id: i.id, nome: nomeDoToken(i), item: i, ...lerIni(i) }));

const ler = m => m?.[CHAVE_COMBATE] ?? null;
export const lerCombate = async () => ler(await OBR.scene.getMetadata());
export const aoMudarCombate = f => OBR.scene.onMetadataChange(m => f(ler(m)));
const gravar = c => OBR.scene.setMetadata({ [CHAVE_COMBATE]: c });

const mudarIni = (ids, mudar) => ids.length ? OBR.scene.items.updateItems(ids, itens => {
  for (const i of itens) i.metadata[CHAVE_INI] = normalizarIni(mudar(lerIni(JSON.parse(JSON.stringify(i)))));
}) : undefined;

/* ---------- Mestre ---------- */
export const por = ids => mudarIni(ids, e => ({ ...e, dentro: true }));
export const tirar = ids => mudarIni(ids, e => ({ ...e, dentro: false }));
export const definirValor = (id, valor, dado = null) => mudarIni([id], e => ({ ...e, valor, dado }));
/** `ajuste` null volta a usar o bônus da ficha. Mudar depois de rolar corrige o total. */
export const definirBonus = (id, ajuste) => mudarIni([id], e => ({ ...e, ajuste, valor: e.dado === null ? e.valor : e.dado + (ajuste ?? e.daFicha ?? 0) }));
export const rolar = ids => mudarIni(ids, e => { const dado = d20(); return { ...e, dado, valor: dado + e.bonus }; });

const ordemAtual = async () => ordenar(participantes(await OBR.scene.items.getItems())).ordem;

export async function iniciar() {
  const c = comecar(await ordemAtual());
  if (!c) return;
  await gravar(c);
  await mudarSala({ modo: "combate" });
}
export async function passar(passo = 1) {
  const c = await lerCombate();
  if (c) await gravar(avancar(c, await ordemAtual(), passo));
}
export async function encerrar() {
  await gravar(null);
  await tirar(participantes(await OBR.scene.items.getItems()).map(p => p.id));
  await mudarSala({ modo: "livre" });
}

/* ---------- Jogador ---------- */
const pedir = pedido => OBR.broadcast.sendMessage(CANAL, pedido, { destination: "REMOTE" });
export function pedirRolagem(p) { const dado = d20(); return pedir({ tipo: "ini", id: p.id, dado, valor: dado + p.bonus }); }
export const pedirValor = (p, valor) => pedir({ tipo: "ini", id: p.id, dado: null, valor });
export const pedirPassar = c => pedir({ tipo: "passar", vez: c.vez, rodada: c.rodada });

/** Roda no fundo do Mestre. Com dois Mestres na sala, os dois chegam ao mesmo resultado. */
export const atenderPedidos = () => OBR.broadcast.onMessage(CANAL, async ({ data, connectionId }) => {
  const quem = (await OBR.party.getPlayers()).find(j => j.connectionId === connectionId);
  const id = data?.tipo === "passar" ? data.vez : data?.id;
  const [item] = typeof id === "string" ? await OBR.scene.items.getItems([id]) : [];
  if (!quem || !item || item.createdUserId !== quem.id) return;
  const ini = lerIni(item);
  if (data.tipo === "passar") {
    const c = await lerCombate();
    // pedido repetido ou atrasado não pula a vez de outra pessoa
    if (c && c.vez === data.vez && c.rodada === data.rodada) await gravar(avancar(c, await ordemAtual(), 1));
  } else if (ini.dentro && ini.valor === null && Number.isFinite(data.valor) && Math.abs(data.valor) < 1000) {
    await definirValor(id, data.valor, Number.isInteger(data.dado) && data.dado >= 1 && data.dado <= 20 ? data.dado : null);
  }
});
