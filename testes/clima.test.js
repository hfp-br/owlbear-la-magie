import assert from "node:assert/strict";
import { test } from "node:test";
import iniciar from "canvaskit-wasm";
import { comNiveis, distribuir, FORMAS, lerLista, MAX_ATIVOS, normalizar, PRONTOS, somarFiltros } from "../src/clima/modelo.js";
import { pecasDoClima } from "../src/clima/pecas.js";

const DO_OWLBEAR = ["size", "view", "time"];
const clima = extra => normalizar({ id: "a", forma: "gota", ...extra });
const naCena = cena => ({ cena, mapas: [] });

test("todo efeito compila no Skia e recebe exatamente os valores que declara", async () => {
  const CK = await iniciar();
  const tudo = { nevoa: 50, raios: 50, chao: 50, filtro: 50, escuro: 20, borda: 20 };
  const vistos = new Set();
  for (const forma of Object.keys(FORMAS)) for (const modo of ["completo", "leve"]) for (const noMapa of [false, true]) {
    const c = [clima({ ...tudo, forma })];
    for (const p of pecasDoClima(noMapa ? { cena: [], mapas: [{ id: "m", climas: c, largura: 20 }] } : naCena(c), modo, 150)) {
      if (vistos.has(p.sksl)) continue;
      vistos.add(p.sksl);
      let erro = "";
      const efeito = CK.RuntimeEffect.Make(p.sksl, e => { erro = e; });
      assert.ok(efeito, `${p.slot}: ${erro}`);
      const nomes = [...p.sksl.matchAll(/^uniform \w+ (\w+);/gm)].map(m => m[1]).filter(n => !DO_OWLBEAR.includes(n));
      assert.deepEqual(nomes.sort(), Object.keys(p.valores).sort(), p.slot);
    }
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
  const p = pecasDoClima(naCena(PRONTOS.slice(0, 3)), "completo", 150);
  assert.equal(p.filter(x => x.slot.endsWith(":tom")).length, 1);
  assert.equal(p.filter(x => x.slot.endsWith(":sombra")).length, 1);
  assert.ok(!p.some(x => x.camada === "POST_PROCESS"), "POST_PROCESS deixa o mapa em blocos");
  assert.equal(new Set(p.map(x => x.slot)).size, p.length);
  assert.equal(somarFiltros([clima()]), null);
});

test("cada mapa desenha só o próprio clima", () => {
  const p = pecasDoClima({ cena: [], mapas: [{ id: "m1", climas: [PRONTOS[0]] }, { id: "m2", climas: [PRONTOS[1]] }, { id: "m3", climas: [] }] }, "completo", 150);
  assert.ok(p.every(x => x.alvo));
  assert.ok(p.filter(x => x.alvo === "m1").every(x => !x.slot.includes("mana")));
  assert.ok(!p.some(x => x.alvo === "m3"));
  assert.equal(p.filter(x => x.slot.endsWith(":tom")).length, 2);
});

test("clima da 0.6.0 preso a mapas passa para os mapas", () => {
  const d = distribuir([clima({ id: "a", onde: ["m1", "sumiu"] }), clima({ id: "b" })], [{ id: "m1", climas: [] }, { id: "m2", climas: [] }]);
  assert.deepEqual(d.cena.map(c => c.id), ["b"]);
  assert.deepEqual(d.mapas.map(m => m.climas.map(c => [c.id, c.onde])), [[["a", null]], []]);
});

test("níveis: o 2 não muda nada, os outros crescem sem passar do máximo", () => {
  for (const base of PRONTOS) {
    const n = [1, 2, 3, 4].map(i => comNiveis({ ...base, intensidade: i, vento: i }));
    for (const k of ["quantidade", "nevoa", "filtro", "chao"]) {
      assert.equal(n[1][k], base[k]);
      assert.ok(base[k] ? n[0][k] < n[1][k] && n[1][k] <= n[2][k] && n[2][k] <= n[3][k] && n[3][k] <= 100 : n[3][k] === 0, `${base.id} ${k}`);
    }
    assert.ok(n[0].rajada < n[1].rajada && n[2].rajada < n[3].rajada);
  }
});

test("modo leve corta o que pesa e nenhum desliga", () => {
  const leve = pecasDoClima(naCena(PRONTOS.slice(0, 2)), "leve", 150);
  assert.ok(leve.every(p => p.camada === "RULER"));
  assert.ok(leve.every(p => !p.valores.raios));
  assert.deepEqual(pecasDoClima(naCena(PRONTOS), "nenhum", 150), []);
});
