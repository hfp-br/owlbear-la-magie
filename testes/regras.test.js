import assert from "node:assert/strict";
import { test } from "node:test";
import { aplicarDelta, chaveDoNome, definirCampo, estadoVazio, normalizar, oQueVe, porCondicao, tirarCondicao, manaDaFicha, paresPeloNome, vidaDaFicha, iniciativaDoMonstro } from "../src/regras.js";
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
  e.condicoes = [{ id: "a", nome: "Cego" }];
  assert.deepEqual(pecasDoToken(caixa, e, true, 150, { modo: "livre", condicoes: true }).map(p => p.slot), ["cond-0"]);
  assert.deepEqual(pecasDoToken(caixa, e, true, 150, { modo: "livre", condicoes: false }), []);
});
test("muitas condições viram +N", () => {
  const e = { ...estadoVazio(), condicoes: Array.from({ length: 12 }, (_, i) => ({ id: String(i), nome: "C" + i })) };
  const p = pecasDoToken({ x: 0, y: 0, w: 150, h: 150 }, e, true, 150);
  assert.equal(p.filter(x => x.tipo === "selo").length, 7);
  assert.equal(p.at(-1).texto, "+5");
});
test("lê vida e mana no formato das fichas do site", () => {
  const f = { vida_atual: 12, vida_temp: null, pv_base_nivel_1: 10, pv_por_nivel: 5, nivel: 3 };
  assert.deepEqual(vidaDaFicha(f), r(12, 20));
  assert.deepEqual(vidaDaFicha(f, 40), r(12, 40));
  assert.deepEqual(vidaDaFicha({ ...f, vida_atual: 33 }), r(33, 33));
  assert.deepEqual(manaDaFicha([{ name: "Compmana x", current: 1 }, { nome: "Pontos de Mana", atual: "4", max: 9, temp: 2 }]), r(4, 9, 2));
  assert.deepEqual(manaDaFicha(null), r(0, 0));
});
test("vínculo inválido some e temFicha acompanha", () => {
  assert.equal(normalizar({ vinculo: { tipo: "x", id: 1 } }).temFicha, false);
  assert.deepEqual(normalizar({ vinculo: { tipo: "npc", id: "n1" } }).vinculo, { tipo: "npc", id: "n1", nome: "", copia: false });
  assert.equal(normalizar({ vinculo: { tipo: "monstro", id: "m" } }).vinculo.copia, true);
});
test("liga pelo nome só quando não há dúvida", () => {
  const t = (nome, extra) => ({ nome, estado: { ...estadoVazio(), ...extra } });
  const fichas = [{ id: 1, nome: "Goblin" }, { id: 2, nome: "Barão" }, { id: 3, nome: "Lobo" }, { id: 4, nome: "lobo" }];
  const tokens = [t("Goblin 1"), t("goblin (2)"), t("BARAO"), t("Lobo"), t("Orc"), t("Goblin", { pv: r(5, 7) }), t("Goblin", { vinculo: { id: 9 } }), t("12")];
  assert.deepEqual(paresPeloNome(tokens, fichas).map(([a, f]) => [a.nome, f.id]), [["Goblin 1", 1], ["goblin (2)", 1], ["BARAO", 2]]);
});
test("iniciativa do monstro: perícia escrita, senão Destreza", () => {
  assert.equal(iniciativaDoMonstro({ pericias: "Percepção +4, Iniciativa +7", destreza: 18 }), 7);
  assert.equal(iniciativaDoMonstro({ pericias: "iniciativa: −2" }), -2);
  assert.equal(iniciativaDoMonstro({ pericias: "Furtividade +6", destreza: 15 }), 2);
  assert.equal(iniciativaDoMonstro({ destreza: 7 }), -2);
  assert.equal(iniciativaDoMonstro(undefined), 0);
});
test("iniciativa da ficha some quando o token é desligado", () => {
  assert.equal(normalizar({ ini: 4, vinculo: { tipo: "npc", id: "n" } }).ini, 4);
  assert.equal(normalizar({ ini: 4, vinculo: null }).ini, null);
});
