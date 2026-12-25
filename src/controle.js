// Janela do botão La Magie na barra do Owlbear.
import OBR from "@owlbear-rodeo/sdk";
import { montarConta } from "./conta-ui.js";
import { contas } from "./conta.js";
import { abrirJanela } from "./janelas.js";
import { aoMudarSala, lerSala, mudarSala } from "./sala.js";

const $ = s => document.querySelector(s);
const pintarModo = ({ modo }) => document.querySelectorAll("[name=modo]").forEach(r => { r.checked = r.value === modo; });

OBR.onReady(async () => {
  const ehMestre = await OBR.player.getRole() === "GM";
  $("#mestre").hidden = !ehMestre;
  const pintarFicha = async () => { $("#minhaFicha").hidden = ehMestre || !(await contas()).jogadores; };
  montarConta($("#conta"), { ehMestre, aoMudar: pintarFicha });
  $("#minhaFicha").onclick = () => abrirJanela({ tipo: "jogador", nome: "Minha ficha" });
  pintarFicha();
  if (!ehMestre) return;
  pintarModo(await lerSala());
  aoMudarSala(pintarModo);
  document.querySelectorAll("[name=modo]").forEach(r => { r.onchange = () => mudarSala({ modo: r.value }); });
});
