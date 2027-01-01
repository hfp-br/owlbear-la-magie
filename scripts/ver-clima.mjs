// Desenha climas sobre um mapa com o Skia, sem abrir o Owlbear.
// node scripts/ver-clima.mjs mapa.png saida.png [id,id;id] [zoom] [tempo] [modo] [quadrados]
// Com [quadrados], o clima fica preso a um mapa que ocupa essa largura.
// Climas separados por vírgula vão juntos; ";" separa os quadros da folha.
import { execFile } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import iniciar from "canvaskit-wasm";
import { normalizar, PRONTOS } from "../src/clima/modelo.js";
import { pecasDoClima } from "../src/clima/pecas.js";

const [mapa, saida, lista = PRONTOS.map(p => p.id).join(";"), zoom = "0.5", tempo = "300", modo = "completo", quadrados = ""] = process.argv.slice(2);
const CK = await iniciar(), L = 560, A = 380, DPI = 150, s = +zoom;
const quadros = lista.split(";"), colunas = Math.min(3, quadros.length);
const folha = CK.MakeSurface(L * colunas, A * Math.ceil(quadros.length / colunas));
const fundo = CK.MakeImageFromEncoded(readFileSync(mapa));
const matriz = [s, 0, 0, 0, s, 0, 0, 0, 1];

function pintar(tela, pecas) {
  for (const p of pecas.toSorted((a, b) => a.ordem - b.ordem)) {
    const ef = CK.RuntimeEffect.Make(p.sksl), v = { time: +tempo, size: p.alvo ? [L / s, A / s] : [L, A], view: matriz, ...p.valores };
    const nums = [];
    for (let i = 0; i < ef.getUniformCount(); i++) { const x = v[ef.getUniformName(i)]; nums.push(...(Array.isArray(x) ? x : typeof x === "object" ? Object.values(x) : [x])); }
    const tinta = new CK.Paint();
    tinta.setShader(ef.makeShader(nums));
    if (p.mistura === "COLOR") tinta.setBlendMode(CK.BlendMode.Color);
    tela.save(); tela.scale(s, s); tela.drawRect(CK.XYWHRect(0, 0, L / s, A / s), tinta); tela.restore();
  }
}
function umQuadro(ids) {
  // "sangue:4:1" é a chuva de sangue com intensidade 4 e vento 1
  const climas = ids.split(",").map(t => { const [id, i, v] = t.split(":"); return normalizar({ ...PRONTOS.find(p => p.id === id), intensidade: +i, vento: +v }); });
  const pecas = pecasDoClima(quadrados ? { cena: [], mapas: [{ id: "m", climas, largura: +quadrados }] } : { cena: climas, mapas: [] }, modo, DPI);
  const quadro = CK.MakeSurface(L, A), tela = quadro.getCanvas();
  tela.save(); tela.scale(s, s); tela.drawImage(fundo, 0, 0); tela.restore();
  for (const camada of ["DRAWING", "RULER"]) pintar(tela, pecas.filter(p => p.camada === camada));
  return quadro.makeImageSnapshot();
}
if (quadros.length === 1) writeFileSync(saida, umQuadro(quadros[0]).encodeToBytes());
else {
  // sem placa de vídeo cada quadro leva segundos: seis processos por vez
  const fila = [...quadros.entries()], rodar = promisify(execFile);
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let q; (q = fila.shift());) {
      const [i, ids] = q, parte = `${saida}.${i}.png`;
      await rodar(process.execPath, [fileURLToPath(import.meta.url), mapa, parte, ids, zoom, tempo, modo, quadrados]);
      folha.getCanvas().drawImage(CK.MakeImageFromEncoded(readFileSync(parte)), (i % colunas) * L, Math.floor(i / colunas) * A);
      rmSync(parte);
    }
  }));
  writeFileSync(saida, folha.makeImageSnapshot().encodeToBytes());
}
