// Gera public/icones/<chave>.svg (selo redondo por condição) e src/chaves-icones.json.
// Rode com `npm run icones` depois de mudar o mapa abaixo.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chaveDoNome } from "../src/regras.js";

const { icons } = createRequire(import.meta.url)("@iconify-json/game-icons/icons.json");

// condição do Códice: [ícone do game-icons.net, cor do selo]
const MAPA = {
  "Doente": ["virus", "#5f7d2e"],
  "Exausto": ["tired-eye", "#6d6257"],
  "Enredado": ["spider-web", "#6a5a45"],
  "Vulnerável": ["cracked-shield", "#a35a2a"],
  "Surdo": ["sound-off", "#5b6470"],
  "Confuso": ["star-swirl", "#8a4f9e"],
  "Alquebrado": ["broken-heart", "#7c3b57"],
  "Indefeso": ["broken-shield", "#9c3a30"],
  "Apavorado": ["terror", "#4d3a80"],
  "Surpreendido": ["surprised", "#a8761f"],
  "Fascinado": ["snake-spiral", "#86458f"],
  "Fraco": ["arm-sling", "#7a6444"],
  "Em Chamas": ["fire", "#c2501c"],
  "Sobrecarregado": ["weight", "#5e5a52"],
  "Enfeitiçado": ["charm", "#b04a7c"],
  "Esmorecido": ["candle-flame", "#54627a"],
  "Agarrado": ["grab", "#8a5a34"],
  "Lento": ["snail", "#4f7360"],
  "Petrificado": ["medusa-head", "#6b6f6c"],
  "Pasmo": ["knocked-out-stars", "#9a7a22"],
  "Paralisado": ["frozen-body", "#3a7391"],
  "Imóvel": ["anchor", "#3f5874"],
  "Sangrando": ["bleeding-wound", "#a3262a"],
  "Debilitado": ["armor-downgrade", "#7b5230"],
  "Inconsciente": ["coma", "#3e3a4d"],
  "Desprevenido": ["wide-arrow-dunk", "#8f6a2c"],
  "Envenenado": ["poison-bottle", "#3f7d3a"],
  "Fatigado": ["sleepy", "#5a5f80"],
  "Caído": ["fall-down", "#735440"],
  "Enjoado": ["vomiting", "#6f7d2c"],
  "Ofuscado": ["barbed-sun", "#b08420"],
  "Frustrado": ["despair", "#5c4a6e"],
  "Abalado": ["screaming", "#5a4b8c"],
  "Atordoado": ["stun-grenade", "#a06a1c"],
  "Cego": ["blindfold", "#44403c"],
};
const GENERICO = ["cursed-star", "#6b4a86"];

const selo = ([icone, cor]) => {
  const i = icons[icone];
  if (!i) throw new Error(`Ícone inexistente: ${icone}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 512 512">` +
    `<circle cx="256" cy="256" r="240" fill="${cor}" stroke="#14120f" stroke-width="28"/>` +
    `<circle cx="256" cy="256" r="224" fill="none" stroke="#f3d6a0" stroke-width="12"/>` +
    `<g transform="translate(97 97) scale(.62)" color="#fff7e6">${i.body}</g></svg>\n`;
};

mkdirSync("public/icones", { recursive: true });
for (const [nome, par] of Object.entries(MAPA)) writeFileSync(`public/icones/${chaveDoNome(nome)}.svg`, selo(par));
writeFileSync("public/icones/generico.svg", selo(GENERICO));
writeFileSync("src/chaves-icones.json", JSON.stringify(Object.keys(MAPA).map(chaveDoNome).sort(), null, 1) + "\n");
const autores = `# Ícones\n\nDesenhos de [game-icons.net](https://game-icons.net), licença [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).\nAlterados: recoloridos e postos dentro de um selo redondo.\n\n` +
  Object.entries(MAPA).map(([n, [i]]) => `- ${chaveDoNome(n)}.svg ← ${i}`).join("\n") + `\n- generico.svg ← ${GENERICO[0]}\n- ../icone.svg ← spell-book\n- ../ficha.svg ← scroll-unfurled\n- ../clima.svg ← heavy-rain\n`;
writeFileSync("public/icones/CREDITOS.md", autores);
console.log(`${Object.keys(MAPA).length + 1} ícones gerados`);
