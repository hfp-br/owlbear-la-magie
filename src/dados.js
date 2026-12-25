// Única porta de leitura e gravação do estado de um token.
// Token solto: tudo mora no metadata do token. Token ligado a uma ficha: quem manda
// é a ficha do site, e o metadata guarda uma cópia para todos verem as barras.
import OBR from "@owlbear-rodeo/sdk";
import { lerVinculo, mudarVinculo } from "./fichas.js";
import { aplicarAcao, normalizar } from "./regras.js";

export const CHAVE = "com.lamagie.tokens/estado";

export const ehToken = item => item.type === "IMAGE" && ["CHARACTER", "MOUNT"].includes(item.layer);
export const temEstado = item => item.metadata[CHAVE] !== undefined;
export const lerEstado = item => normalizar(item.metadata[CHAVE]);

/** Jogador só mexe no token de que é dono no Owlbear, ou no ligado à própria ficha. */
export const podeMudar = (item, { ehMestre, meuId, minhasFichas }) => {
  const v = lerEstado(item).vinculo;
  return ehMestre || item.createdUserId === meuId || (v?.tipo === "jogador" && minhasFichas.has(v.id));
};

/**
 * Aplica `mudar(estado)` em cada token. Com ids, parte do valor mais novo da cena.
 * Com itens já lidos, grava numa mensagem só: serve para quando a janela está
 * fechando e não daria tempo de esperar a leitura.
 */
export const mudarEstados = (idsOuItens, mudar) => OBR.scene.items.updateItems(idsOuItens, itens => {
  for (const item of itens) if (ehToken(item)) item.metadata[CHAVE] = normalizar(mudar(normalizar(JSON.parse(JSON.stringify(item.metadata[CHAVE] ?? null))), item));
});

// Condições de NPC ficam no token: a ficha de NPC do site não guarda condições.
const naFicha = (vinculo, acao) => vinculo && !vinculo.copia && acao.tipo !== "visivel" && !(vinculo.tipo === "npc" && ["por", "tirar"].includes(acao.tipo));
const soValores = ({ pv, pm, ini = null, condicoes }) => ({ pv, pm, ini, ...(condicoes && { condicoes }) });
// cópia tem vida própria: da ficha, depois de ligada, só acompanha a iniciativa
const daFicha = (vinculo, valores) => {
  const v = vinculo && valores.get(`${vinculo.tipo}:${vinculo.id}`);
  return v ? (vinculo.copia ? { ini: v.ini ?? null } : soValores(v)) : null;
};

/** Copia valores de ficha para os tokens, mexendo só no que mudou. `valores`: Map("tipo:id" -> estado). */
export async function espelhar(itens, valores) {
  const diferentes = itens.filter(i => {
    const e = lerEstado(i), v = daFicha(e.vinculo, valores);
    return v && JSON.stringify(normalizar({ ...e, ...v })) !== JSON.stringify(e);
  });
  if (diferentes.length) await mudarEstados(diferentes.map(i => i.id), e => ({ ...e, ...daFicha(e.vinculo, valores) }));
}

export async function executar(itens, acao, { direto = false } = {}) {
  const ligados = itens.filter(i => naFicha(lerEstado(i).vinculo, acao));
  const soltos = itens.filter(i => !ligados.includes(i));
  const tarefas = [];
  if (soltos.length) tarefas.push(mudarEstados(direto ? soltos : soltos.map(i => i.id), e => aplicarAcao(e, acao)));
  // dois tokens da mesma ficha contam uma vez só
  const vinculos = new Map(ligados.map(i => { const v = lerEstado(i).vinculo; return [`${v.tipo}:${v.id}`, v]; }));
  for (const [chave, v] of vinculos) tarefas.push((async () => {
    await mudarVinculo(v, acao);
    const novo = await lerVinculo(v);
    // sem permissão de mover o token, a cópia chega pelo cliente do Mestre
    if (novo) await espelhar(ligados, new Map([[chave, novo]])).catch(() => {});
  })());
  const falhas = (await Promise.allSettled(tarefas)).filter(r => r.status === "rejected");
  if (falhas.length) throw falhas[0].reason;
}

const cheio = r => ({ atual: r.max, max: r.max, temp: 0 });
export const mesmaFicha = (a, b) => a?.tipo === b?.tipo && a?.id === b?.id;

/** Liga tokens a uma ficha. Quem já está nela fica como está, para não curar cópias sem querer. */
export async function ligar(itens, vinculo) {
  const novos = itens.filter(i => !mesmaFicha(lerEstado(i).vinculo, vinculo));
  if (!novos.length) return;
  const valores = await lerVinculo(vinculo);
  if (!valores) throw Object.assign(new Error("Ficha não encontrada"), { code: "42501" });
  const iniciais = vinculo.copia ? { pv: cheio(valores.pv), pm: cheio(valores.pm), ini: valores.ini } : soValores(valores);
  await mudarEstados(novos.map(i => i.id), e => ({
    ...e, ...iniciais, vinculo: { ...vinculo, nome: valores.nome },
    // vida de NPC e monstro começa escondida dos jogadores; o Mestre abre se quiser
    visivel: vinculo.tipo === "jogador" ? e.visivel : "mestre",
  }));
}
export const desligar = item => mudarEstados([item.id], e => ({ ...e, vinculo: null }));

export function explicarErro(erro) {
  const c = erro?.code;
  if (c === "PGRST202") return "Falta rodar o arquivo owlbear.sql no banco das fichas.";
  if (c === "P0002") return "Esta ficha ainda não tem um recurso de PM.";
  if (c === "42501" || c === "PGRST301") return "Sua conta não pode fazer isso nesta ficha. Confira o login ou se o Mestre liberou a condição.";
  return "Não deu para salvar. Confira a conexão e se você pode mexer neste token.";
}
