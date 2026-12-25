// Bloco de login usado no painel do token e no botão La Magie.
import { contas, entrar, sair } from "./conta.js";

export function montarConta(alvo, { ehMestre, aoMudar, compacto = false }) {
  alvo.innerHTML = `<p class="quem"></p>
    <details><summary>Entrar com a conta do site</summary>
    <form><input name="usuario" placeholder="Usuário" aria-label="Usuário" autocomplete="username" autocapitalize="none">
    <input name="senha" type="password" placeholder="Senha" aria-label="Senha" autocomplete="current-password">
    <button class="principal">Entrar</button><p class="erro" role="alert"></p></form></details>
    <button type="button" class="sair">Sair da conta</button>`;
  const q = s => alvo.querySelector(s);
  const form = q("form");

  async function pintar() {
    const c = await contas();
    const falta = !c.jogadores || (ehMestre && !c.npcs);
    q("details").hidden = !falta;
    q("summary").textContent = ehMestre && c.jogadores ? "Entrar na conta dos NPCs" : ehMestre && c.npcs ? "Entrar na conta das fichas" : "Entrar com a conta do site";
    q(".sair").hidden = compacto || (!c.jogadores && !c.npcs);
    q(".quem").textContent = compacto ? "" : ehMestre
      ? `Fichas: ${c.jogadores?.nome ?? "sem login"}. NPCs: ${c.npcs?.nome ?? "sem login"}.`
      : c.jogadores ? `Você entrou como ${c.jogadores.nome}.` : "";
    q(".quem").hidden = !q(".quem").textContent;
    alvo.hidden = compacto && !falta;
  }
  form.onsubmit = async ev => {
    ev.preventDefault();
    const botao = q(".principal");
    botao.disabled = true;
    q(".erro").textContent = "";
    try {
      await entrar(form.usuario.value, form.senha.value, ehMestre);
      form.reset();
      await pintar();
      aoMudar?.();
    } catch (erro) { q(".erro").textContent = erro.message; } finally { botao.disabled = false; }
  };
  q(".sair").onclick = async () => { await sair(); await pintar(); aoMudar?.(); };
  pintar();
  return pintar;
}
