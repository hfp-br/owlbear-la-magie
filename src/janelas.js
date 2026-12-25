// Abre a ficha inteira do site numa janela do Owlbear.
import OBR from "@owlbear-rodeo/sdk";
import { contas } from "./conta.js";
import { lerEstado, podeMudar } from "./dados.js";
import { listarFichas } from "./fichas.js";

export const ID_FICHA = "com.lamagie.tokens/ficha-janela";

/** Quem é a pessoa deste navegador, para decidir o que ela pode mexer. */
export async function quemSou() {
  const [papel, c] = await Promise.all([OBR.player.getRole(), contas()]);
  const ehMestre = c.mestre;
  const minhas = !ehMestre && c.jogadores ? await listarFichas().catch(() => []) : [];
  return { ehMestre, gm: papel === "GM", meuId: OBR.player.id, contas: c, minhasFichas: new Set(minhas.map(f => f.id)) };
}

export async function abrirJanela({ tipo, id = "", nome = "" }) {
  const [largura, altura] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  await OBR.modal.open({
    id: ID_FICHA,
    url: `${import.meta.env.BASE_URL}ficha.html?${new URLSearchParams({ tipo, id, nome })}`,
    width: Math.min(1280, largura - 32),
    height: altura - 32,
  });
}

export async function abrirFicha(item) {
  const eu = await quemSou();
  if (!podeMudar(item, eu)) return OBR.notification.show("Só o dono do token e o Mestre abrem esta ficha.", "WARNING");
  await abrirJanela(lerEstado(item).vinculo);
}
