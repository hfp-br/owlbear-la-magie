// Mantém os tokens ligados iguais às fichas do site. Roda no fundo de cada cliente;
// cada um copia só o que a própria conta consegue ler, e valores iguais não gravam nada.
import OBR from "@owlbear-rodeo/sdk";
import { aoMudarConta, contas } from "./conta.js";
import { ehToken, espelhar, lerEstado } from "./dados.js";
import { lerFichas, lerMonstros, lerNpcs, ouvirFichas } from "./fichas.js";

export function iniciarEspelho() {
  let ligados = [], assinatura = "", desligar = null, relogio = 0, rodando = false, deNovo = false;

  async function copiar() {
    if (rodando) { deNovo = true; return; }
    rodando = true;
    try {
      const { jogadores, npcs } = await contas();
      const ids = tipo => [...new Set(ligados.map(i => lerEstado(i).vinculo).filter(v => v.tipo === tipo).map(v => v.id))];
      const [f, n, m] = await Promise.all([jogadores ? lerFichas(ids("jogador")) : new Map(), npcs ? lerNpcs(ids("npc")) : new Map(), npcs ? lerMonstros(ids("monstro")) : new Map()]);
      const valores = new Map([...[...f].map(([id, v]) => [`jogador:${id}`, v]), ...[...n].map(([id, v]) => [`npc:${id}`, v]), ...[...m].map(([id, v]) => [`monstro:${id}`, v])]);
      const itens = (await OBR.scene.items.getItems(ligados.map(i => i.id)));
      // um por vez: jogador pode não ter permissão em algum dos tokens
      for (const item of itens) await espelhar([item], valores).catch(() => {});
    } catch (erro) { console.warn("La Magie: não deu para ler as fichas agora.", erro); } finally { rodando = false; }
    if (deNovo) { deNovo = false; agendar(); }
  }
  const agendar = () => { clearTimeout(relogio); relogio = setTimeout(copiar, 250); };

  async function reavaliar() {
    const c = await contas();
    const precisa = ligados.length > 0 && (c.jogadores || c.npcs);
    desligar?.();
    desligar = precisa ? ouvirFichas(agendar) : null;
    if (precisa) agendar();
  }
  aoMudarConta(reavaliar);

  return itens => {
    ligados = itens.filter(i => ehToken(i) && lerEstado(i).vinculo);
    const nova = JSON.stringify(ligados.map(i => [i.id, lerEstado(i).vinculo.id]));
    if (nova === assinatura) return;
    assinatura = nova;
    reavaliar();
  };
}
