// Botão direito num mapa: o controle rápido vai embutido no menu, e dele se abre a janela completa.
import OBR from "@owlbear-rodeo/sdk";

const base = import.meta.env.BASE_URL;
const JANELA = "com.lamagie.tokens/clima-janela";

export function registrarMenuClima() {
  OBR.contextMenu.create({
    id: "com.lamagie.tokens/clima-menu",
    icons: [{ icon: `${base}clima.svg`, label: "Clima La Magie", filter: { roles: ["GM"], every: [{ key: "layer", value: "MAP" }] } }],
    embed: { url: `${base}clima-menu.html`, height: 274 },
  });
}

export async function abrirClima(ids) {
  const [largura, altura] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  await OBR.popover.open({
    id: JANELA,
    url: `${base}clima.html?mapas=${encodeURIComponent(ids.join(","))}`,
    width: 400,
    height: Math.max(320, Math.min(620, altura - 100)),
    anchorReference: "POSITION",
    anchorPosition: { left: largura - 16, top: 70 },
    transformOrigin: { horizontal: "RIGHT", vertical: "TOP" },
    // fica aberto enquanto o Mestre mexe no mapa para ver o resultado
    disableClickAway: true,
  });
}
export const fecharClima = () => OBR.popover.close(JANELA);
