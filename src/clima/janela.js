// Página aberta pelo botão direito num mapa.
import "../versao.js";
import OBR from "@owlbear-rodeo/sdk";
import { montarClima } from "./clima-ui.js";
import { fecharClima } from "./menu.js";

const ids = (new URLSearchParams(location.search).get("mapas") ?? "").split(",").filter(Boolean);

OBR.onReady(async () => {
  document.querySelector("#fecharClima").onclick = fecharClima;
  const itens = await OBR.scene.items.getItems(ids);
  document.querySelector("#tituloClima").textContent = itens.length === 1 ? `Clima: ${itens[0].name}` : `Clima de ${itens.length} mapas`;
  await montarClima(document.querySelector("#clima"), itens.map(i => i.id));
});
