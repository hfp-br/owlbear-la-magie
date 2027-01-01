// Botão direito num mapa: abre o clima daquele mapa, ou de todos os selecionados.
import OBR from "@owlbear-rodeo/sdk";

const base = import.meta.env.BASE_URL;

export function registrarMenuClima() {
  OBR.contextMenu.create({
    id: "com.lamagie.tokens/clima-menu",
    icons: [{ icon: `${base}clima.svg`, label: "Clima La Magie", filter: { roles: ["GM"], every: [{ key: "layer", value: "MAP" }] } }],
    async onClick(contexto, elemento) {
      const ids = contexto.items.map(i => i.id).join(",");
      await OBR.popover.open({
        id: "com.lamagie.tokens/clima-janela",
        url: `${base}clima.html?mapas=${encodeURIComponent(ids)}`,
        width: 400,
        height: Math.max(320, Math.min(620, await OBR.viewport.getHeight() - 100)),
        anchorElementId: elemento,
        // fica aberto enquanto o Mestre mexe no mapa para ver o resultado
        disableClickAway: true,
      });
    },
  });
}
export const fecharClima = () => OBR.popover.close("com.lamagie.tokens/clima-janela");
