import assert from "node:assert/strict";
import { test } from "node:test";
import { aplicarDelta, chaveDoNome, definirCampo, estadoVazio, normalizar, oQueVe, porCondicao, tirarCondicao } from "../src/regras.js";
import { caixaDoToken, pecasDoToken } from "../src/desenho.js";

const r = (atual, max, temp = 0) => ({ atual, max, temp });

test("dano gasta o temporário primeiro e para em zero", () => {
  assert.deepEqual(aplicarDelta(r(30, 50, 5), -12), r(23, 50));
  assert.deepEqual(aplicarDelta(r(30, 50, 5), -3), r(30, 50, 2));
  assert.deepEqual(aplicarDelta(r(4, 50), -99), r(0, 50));
});
test("cura para no máximo e não mexe no temporário", () => {
  assert.deepEqual(aplicarDelta(r(45, 50, 3), 20), r(50, 50, 3));
});
test("primeiro máximo enche; mudar o máximo depois não enche", () => {
  assert.deepEqual(definirCampo(r(0, 0), "max", "40"), r(40, 40));
  assert.deepEqual(definirCampo(r(10, 40), "max", "60"), r(10, 60));
  assert.deepEqual(definirCampo(r(40, 40), "max", "25"), r(25, 25));
  assert.deepEqual(definirCampo(r(0, 0), "atual", "12"), r(12, 12));
});
test("estado estragado vira estado válido", () => {
  assert.deepEqual(normalizar(null), estadoVazio());
  assert.deepEqual(normalizar({ pv: { atual: "x", max: -3 }, condicoes: [null, { id: 1 }], visivel: "?" }), estadoVazio());
});
test("condição não duplica e sai pelo id", () => {
  const c = { id: "a", nome: "Cego", descricao: "x" };
  const e = porCondicao(porCondicao(estadoVazio(), c), c);
  assert.deepEqual(e.condicoes, [{ id: "a", nome: "Cego" }]);
  assert.deepEqual(tirarCondicao(e, "a").condicoes, []);
});
test("visibilidade", () => {
  const e = v => ({ ...estadoVazio(), visivel: v });
  assert.equal(oQueVe(e("mestre"), true), "tudo");
  assert.equal(oQueVe(e("mestre"), false), "nada");
  assert.equal(oQueVe(e("barra"), false), "barra");
});
test("chave de ícone ignora acento e espaço", () => assert.equal(chaveDoNome("Em Chamas"), "em-chamas"));

const token = (sx, sy = sx) => ({ position: { x: 100, y: 100 }, scale: { x: sx, y: sy }, image: { width: 300, height: 300 }, grid: { dpi: 300, offset: { x: 150, y: 150 } } });
test("caixa do token, inclusive espelhado", () => {
  assert.deepEqual(caixaDoToken(token(1), 150), { x: 25, y: 25, w: 150, h: 150 });
  assert.deepEqual(caixaDoToken(token(-1, 1), 150), { x: 25, y: 25, w: 150, h: 150 });
});
test("peças: jogador não recebe números nem temporário ocultos", () => {
  const caixa = { x: 0, y: 0, w: 150, h: 150 };
  const e = { ...estadoVazio(), pv: r(20, 40, 5), visivel: "barra" };
  const slots = m => pecasDoToken(caixa, e, m, 150).map(p => p.slot);
  assert.deepEqual(slots(true), ["pv-fundo", "pv-atual", "pv-temp", "pv-texto"]);
  assert.deepEqual(slots(false), ["pv-fundo", "pv-atual"]);
  e.visivel = "mestre";
  assert.deepEqual(slots(false), []);
});
test("muitas condições viram +N", () => {
  const e = { ...estadoVazio(), condicoes: Array.from({ length: 12 }, (_, i) => ({ id: String(i), nome: "C" + i })) };
  const p = pecasDoToken({ x: 0, y: 0, w: 150, h: 150 }, e, true, 150);
  assert.equal(p.filter(x => x.tipo === "selo").length, 7);
  assert.equal(p.at(-1).texto, "+5");
});
