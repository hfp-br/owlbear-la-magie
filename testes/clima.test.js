import assert from "node:assert/strict";
import { test } from "node:test";
import iniciar from "canvaskit-wasm";
import { FORMAS, lerLista, MAX_ATIVOS, normalizar, PRONTOS, somarFiltros } from "../src/clima/modelo.js";
import { pecasDoClima } from "../src/clima/pecas.js";

const DO_OWLBEAR = ["size", "position", "scale", "rotation", "model", "view", "modelView", "time", "scene"];
const clima = extra => normalizar({ id: "a", forma: "gota", ...extra });

test("todo efeito compila no Skia e recebe exatamente os valores que declara", async () => {
  const CK = await iniciar();
  const tudo = { nevoa: 50, raios: 50, chao: 50, filtro: 50 };
  const vistos = new Set();
  for (const forma of Object.keys(FORMAS)) for (const modo of ["completo", "leve"]) for (const onde of [null, ["m"]])
    for (const p of pecasDoClima([clima({ ...tudo, forma, onde })], ["m"], modo, 150)) {
      if (vistos.has(p.sksl)) continue;
      vistos.add(p.sksl);
      let erro = "";
      const efeito = CK.RuntimeEffect.Make(p.sksl, e => { erro = e; });
      assert.ok(efeito, `${p.slot}: ${erro}`);
      const nomes = [...p.sksl.matchAll(/^uniform \w+ (\w+);/gm)].map(m => m[1]).filter(n => !DO_OWLBEAR.includes(n));
      assert.deepEqual(nomes.sort(), Object.keys(p.valores).sort(), p.slot);
    }
});

test("no máximo três climas, e valor estranho vira padrão", () => {
  assert.equal(lerLista(Array(5).fill({}), MAX_ATIVOS).length, 3);
  const c = normalizar({ forma: "constructor", cor1: "red;", quantidade: 900, velocidade: "x" });
  assert.deepEqual([c.forma, c.cor1, c.quantidade, c.velocidade, c.onde], ["gota", "#c9dcec", 100, 40, null]);
  assert.deepEqual(lerLista("lixo", 3), []);
  assert.equal(new Set(PRONTOS.map(p => p.id)).size, PRONTOS.length);
});

test("três climas juntos dividem um filtro só", () => {
  const p = pecasDoClima(PRONTOS.slice(0, 3), [], "completo", 150);
  assert.equal(p.filter(x => x.camada === "POST_PROCESS").length, 1);
  assert.equal(p.filter(x => x.camada === "RULER").length, 3);
  assert.equal(new Set(p.map(x => x.slot)).size, p.length);
  assert.equal(somarFiltros([clima()]), null);
});

test("clima preso a mapas só aparece nos que a pessoa vê", () => {
  const c = clima({ onde: ["m1", "m2", "apagado"] });
  assert.deepEqual(pecasDoClima([c], ["m1", "m2", "m3"], "completo", 150).map(p => p.alvo), ["m1", "m2"]);
  assert.deepEqual(pecasDoClima([clima({ onde: [] })], ["m1"], "completo", 150), []);
});

test("modo leve corta o que pesa e nenhum desliga", () => {
  const leve = pecasDoClima(PRONTOS.slice(0, 2), [], "leve", 150);
  assert.ok(leve.every(p => p.camada === "RULER"));
  assert.ok(leve.every(p => !p.valores.raios));
  assert.deepEqual(pecasDoClima(PRONTOS, [], "nenhum", 150), []);
});
