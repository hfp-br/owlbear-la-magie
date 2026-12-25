// Configurações da sala, iguais para todos. Quem muda é o Mestre, no botão La Magie.
import OBR from "@owlbear-rodeo/sdk";

const CHAVE_SALA = "com.lamagie.tokens/sala";
const ler = m => ({
  modo: m?.[CHAVE_SALA]?.modo === "livre" ? "livre" : "combate",
  condicoes: m?.[CHAVE_SALA]?.condicoes !== false,
});

export const lerSala = async () => ler(await OBR.room.getMetadata());
export const aoMudarSala = f => OBR.room.onMetadataChange(m => f(ler(m)));
export const mudarSala = async mudanca => OBR.room.setMetadata({ [CHAVE_SALA]: { ...await lerSala(), ...mudanca } });
