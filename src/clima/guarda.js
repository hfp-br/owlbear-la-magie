// Onde o clima fica guardado: os ativos no mapa ou na cena, os salvos na sala, a qualidade neste navegador.
import OBR from "@owlbear-rodeo/sdk";
import { lerLista, MAX_ATIVOS, MAX_SALVOS } from "./modelo.js";

const CHAVE = "com.lamagie.tokens/clima", CHAVE_SALVOS = "com.lamagie.tokens/climas", CHAVE_MODO = "lamagie-clima-modo";

const ativosDe = m => lerLista(m?.[CHAVE], MAX_ATIVOS);
export const climasDoMapa = item => lerLista(item.metadata?.[CHAVE], MAX_ATIVOS);
export const lerAtivos = async () => ativosDe(await OBR.scene.getMetadata());
export const aoMudarAtivos = fn => OBR.scene.onMetadataChange(m => fn(ativosDe(m)));
export const gravarAtivos = lista => OBR.scene.setMetadata({ [CHAVE]: lista.slice(0, MAX_ATIVOS) });
export const gravarNosMapas = (ids, lista) => OBR.scene.items.updateItems(ids, itens => {
  for (const i of itens) {
    if (lista.length) i.metadata[CHAVE] = lista.slice(0, MAX_ATIVOS);
    else delete i.metadata[CHAVE];
  }
});

const salvosDe = m => lerLista(m?.[CHAVE_SALVOS], MAX_SALVOS);
export const lerSalvos = async () => salvosDe(await OBR.room.getMetadata());
export const aoMudarSalvos = fn => OBR.room.onMetadataChange(m => fn(salvosDe(m)));
export const gravarSalvos = lista => OBR.room.setMetadata({ [CHAVE_SALVOS]: lista });

/** "completo", "leve" ou "nenhum": cada pessoa escolhe para o próprio computador. */
export function lerModo() {
  try { const m = localStorage.getItem(CHAVE_MODO); return m === "leve" || m === "nenhum" ? m : "completo"; } catch { return "completo"; }
}
export function mudarModo(modo) {
  try { localStorage.setItem(CHAVE_MODO, modo); } catch { return false; }
  return true;
}
// o painel e o fundo são páginas do mesmo site: o navegador avisa uma quando a outra grava
export const aoMudarModo = fn => addEventListener("storage", ev => { if (ev.key === CHAVE_MODO) fn(lerModo()); });
