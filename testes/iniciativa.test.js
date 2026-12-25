import assert from "node:assert/strict";
import { test } from "node:test";
import { avancar, comecar, d20, lerNumero, normalizarIni, ordenar } from "../src/iniciativa.js";

const p = (id, valor, bonus = 0) => ({ id, nome: id, valor, bonus });
const { ordem } = ordenar([p("c", 5), p("a", 18), p("b", 12)]);

test("ordem: valor, bônus, nome; quem não rolou fica à parte", () => {
  const o = ordenar([p("z", 10), p("x", null), p("y", 10, 3), p("b", 10), p("k", 10.5), p("n", -1)]);
  assert.deepEqual(o.ordem.map(x => x.id), ["k", "y", "b", "z", "n"]);
  assert.deepEqual(o.faltam.map(x => x.id), ["x"]);
});
test("passa, vira a rodada e volta", () => {
  let c = comecar(ordem);
  assert.deepEqual([c.vez, c.rodada], ["a", 1]);
  c = avancar(avancar(c, ordem), ordem); assert.deepEqual([c.vez, c.rodada], ["c", 1]);
  c = avancar(c, ordem); assert.deepEqual([c.vez, c.rodada], ["a", 2]);
  c = avancar(c, ordem, -1); assert.deepEqual([c.vez, c.rodada], ["c", 1]);
  assert.deepEqual([avancar(comecar(ordem), ordem, -1).vez, avancar(comecar(ordem), ordem, -1).rodada], ["a", 1]);
});
test("token da vez apagado: continua de onde estava", () => {
  const naB = avancar(comecar(ordem), ordem), semB = ordem.filter(x => x.id !== "b");
  assert.equal(avancar(naB, semB).vez, "c");
  assert.equal(avancar(naB, semB, -1).vez, "a");
  const naC = avancar(naB, ordem), semC = ordem.filter(x => x.id !== "c");
  assert.deepEqual([avancar(naC, semC).vez, avancar(naC, semC).rodada], ["a", 2]);
  assert.equal(avancar(naC, []), naC);
  assert.equal(comecar([]), null);
});
test("quem entra no meio não rouba a vez", () => {
  const naB = avancar(comecar(ordem), ordem);
  const { ordem: nova } = ordenar([...ordem, p("novo", 20), p("novo2", 8)]);
  assert.equal(avancar(naB, nova).vez, "novo2");
});
test("d20 vai de 1 a 20 e descarta a sobra", () => {
  const fila = [255, 240, 239, 0];
  assert.equal(d20(() => fila.shift()), 20);
  assert.equal(d20(() => fila.shift()), 1);
  assert.equal(new Set(Array.from({ length: 2000 }, () => d20())).size, 20);
});
test("lê números digitados e limpa estado", () => {
  assert.deepEqual(["17", "15,5", "−2", "+3", "", "x", "1e5"].map(lerNumero), [17, 15.5, -2, 3, null, null, null]);
  assert.deepEqual(normalizarIni({ dentro: false, valor: 9, dado: 4, bonus: 5 }), { dentro: false, valor: null, dado: null, ajuste: 5 });
  assert.deepEqual(normalizarIni(undefined), { dentro: false, valor: null, dado: null, ajuste: null });
  assert.equal(normalizarIni({ bonus: 0 }).ajuste, null);
  assert.equal(normalizarIni({ ajuste: null, bonus: 4 }).ajuste, null);
  assert.equal(normalizarIni({ ajuste: 0 }).ajuste, 0);
});
