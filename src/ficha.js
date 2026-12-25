// Moldura da ficha do site dentro do Owlbear.
import OBR from "@owlbear-rodeo/sdk";
import { FICHA_SO_EM_JOGO, SITE } from "./config.js";
import { ID_FICHA } from "./janelas.js";

const p = new URLSearchParams(location.search);
const quadro = document.querySelector("iframe");
document.querySelector("#nome").textContent = p.get("nome") || "Ficha La Magie";

/** Mantém a ficha em modo de jogo e esconde o botão de edição. O site não muda. */
function travarEmJogo(janela) {
  const doc = janela.document;
  if (!doc.getElementById("owlbearSoJogo")) {
    const estilo = doc.createElement("style");
    estilo.id = "owlbearSoJogo";
    estilo.textContent = ".edit-switch{display:none!important}";
    doc.head?.append(estilo);
  }
  const botao = doc.getElementById("editModeToggle");
  if (botao?.checked || doc.body?.classList.contains("editing")) {
    botao.checked = false;
    // false: não grava essa preferência por cima da que a pessoa usa no site
    janela.setEditMode?.(false, false);
  }
}

OBR.onReady(async () => {
  document.querySelector("#fechar").onclick = () => OBR.modal.close(ID_FICHA);
  const ehMestre = await OBR.player.getRole() === "GM";
  const id = encodeURIComponent(p.get("id"));
  // o jogador abre sempre a ficha da própria conta; o id só serve para o Mestre
  quadro.src = SITE + (p.get("tipo") === "monstro" ? `monstro.html?id=${id}` : p.get("tipo") === "npc" ? `npcsync.html?id=${id}` : ehMestre && id ? `index.html?ficha=${id}` : "index.html");
  // a ficha recarrega sozinha em alguns fluxos (login, troca de forma), então a trava confere sempre
  if (FICHA_SO_EM_JOGO) setInterval(() => {
    try { if (quadro.contentDocument?.body) travarEmJogo(quadro.contentWindow); } catch { /* página de outro domínio */ }
  }, 250);
});
