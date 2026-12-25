// Única porta de leitura e gravação do estado de um token.
// Versão 1: tudo mora no metadata do token. Na versão 2, tokens com `fichaId`
// passam a ler e gravar na ficha do site por aqui; painel e desenho não mudam.
import OBR from "@owlbear-rodeo/sdk";
import { normalizar } from "./regras.js";

export const CHAVE = "com.lamagie.tokens/estado";

export const ehToken = item => item.type === "IMAGE" && ["CHARACTER", "MOUNT"].includes(item.layer);
export const temEstado = item => item.metadata[CHAVE] !== undefined;
export const lerEstado = item => normalizar(item.metadata[CHAVE]);

/**
 * Aplica `mudar(estado)` em cada token. Com ids, parte do valor mais novo da cena.
 * Com itens já lidos, grava numa mensagem só: serve para quando o menu está fechando
 * e não daria tempo de esperar a leitura.
 */
export const mudarEstados = (idsOuItens, mudar) => OBR.scene.items.updateItems(idsOuItens, itens => {
  for (const item of itens) if (ehToken(item)) item.metadata[CHAVE] = normalizar(mudar(normalizar(JSON.parse(JSON.stringify(item.metadata[CHAVE] ?? null)))));
});
