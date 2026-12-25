// Roda supabase/owlbear.sql num Postgres embutido, com um recorte das tabelas do site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const DONO = "00000000-0000-0000-0000-00000000000a", OUTRO = "00000000-0000-0000-0000-00000000000b", MESTRE = "00000000-0000-0000-0000-00000000000c";
const [CEGO, PRIMOR, PENDENTE, DESATIVADA] = [1, 2, 3, 4].map(n => `10000000-0000-0000-0000-00000000000${n}`);

const como = (uid, sql, args = []) => db.transaction(async tx => {
  await tx.query("select set_config('teste.uid', $1, true)", [uid ?? ""]);
  await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
  return (await tx.query(sql, args)).rows;
});
const recurso = (uid, tipo, { delta = null, atual = null, temp = null }, ficha = "f1") =>
  como(uid, "select public.owlbear_recurso($1,$2,$3,$4,$5)", [ficha, tipo, delta, atual, temp]);
const pv = async () => { const f = (await db.query("select * from fichas")).rows[0]; return [f.vida_atual, f.vida_temp]; };
const negado = p => assert.rejects(p, e => e.code === "42501");

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create table fichas (id text primary key, owner_id uuid, vida_atual int, vida_temp int, conteudo_dinamico jsonb,
      pv_base_nivel_1 int, pv_por_nivel int, nivel int, updated_at timestamptz);
    create table ficha_resumo_combate (ficha_id text primary key, pv_max int);
    create table compendio_admins (user_id uuid, can_edit boolean);
    create function public.eh_mestre() returns boolean language sql stable security definer set search_path = '' as
      $$ select exists (select 1 from public.compendio_admins a where a.user_id = auth.uid() and a.can_edit) $$;
    create table condicoes (id uuid primary key, nome text, descricao text, efeitos jsonb, origem text, status text, liberada boolean, enviado_por_nome text);
    create table ficha_condicoes (id uuid primary key default gen_random_uuid(), ficha_id text, condicao_id uuid, nome text, descricao text, efeitos jsonb, unique (ficha_id, condicao_id));
    insert into compendio_admins values ('${MESTRE}', true);
    insert into condicoes values
      ('${CEGO}','Cego','d','[]','compendio','aprovada',false,null), ('${PRIMOR}','Primor Atlético','d','[{"a":1}]','jogador','aprovada',true,'fulano'),
      ('${PENDENTE}','Pendente','d','[]','jogador','pendente',false,'fulano'), ('${DESATIVADA}','Desativada','d','[]','jogador','aprovada',false,'fulano');`);
  const sql = readFileSync(new URL("../supabase/owlbear.sql", import.meta.url), "utf8");
  await db.exec(sql);
  await db.exec(sql); // rodar duas vezes não pode quebrar
});

const zerar = async () => {
  await db.exec("delete from ficha_condicoes; delete from fichas; delete from ficha_resumo_combate; insert into ficha_resumo_combate values ('f1', 50)");
  await db.query("insert into fichas values ('f1',$1,30,5,$2,10,5,3,null)", [DONO,
    { recursos: [{ name: "Fúria", current: 2, max: 3 }, { name: "Pontos de Mana", current: 8, max: 20, temp: 4, showCombat: true }], tema: "azul" }]);
};

test("lista pública sem nome de quem enviou", async () => {
  const l = await como(null, "select * from condicoes_owlbear()");
  assert.deepEqual(l.map(c => c.nome), ["Cego", "Primor Atlético"]);
  assert.deepEqual(Object.keys(l[0]), ["id", "nome", "descricao", "liberada"]);
});
test("PV: temporário primeiro, cura até o máximo, zero é o piso", async () => {
  await zerar();
  await recurso(DONO, "pv", { delta: -12 }); assert.deepEqual(await pv(), [23, 0]);
  await recurso(MESTRE, "pv", { delta: 100 }); assert.deepEqual(await pv(), [50, 0]);
  await recurso(DONO, "pv", { delta: -999 }); assert.deepEqual(await pv(), [0, 0]);
  await recurso(DONO, "pv", { atual: 70, temp: 6 }); assert.deepEqual(await pv(), [50, 6]);
});
test("PM muda só o recurso de mana e preserva o resto", async () => {
  await zerar();
  await recurso(DONO, "pm", { delta: -6 });
  assert.deepEqual((await db.query("select conteudo_dinamico c from fichas")).rows[0].c,
    { recursos: [{ name: "Fúria", current: 2, max: 3 }, { name: "Pontos de Mana", current: 6, max: 20, temp: 0, showCombat: true }], tema: "azul" });
});
test("ficha sem PM avisa", async () => {
  await zerar();
  await db.exec("update fichas set conteudo_dinamico='{}'");
  await assert.rejects(recurso(DONO, "pm", { delta: -1 }), e => e.code === "P0002");
});
test("curar não derruba quem está acima do máximo estimado", async () => {
  await zerar();
  await db.exec("delete from ficha_resumo_combate"); // estimado: 10 + 5*2 = 20
  await recurso(DONO, "pv", { delta: 3 }); assert.deepEqual(await pv(), [30, 5]);
});
test("outro jogador, anônimo, ficha inexistente e ficha sem dono são barrados", async () => {
  await zerar();
  await negado(recurso(OUTRO, "pv", { delta: -5 }));
  await negado(recurso(null, "pv", { delta: -5 }));
  await negado(recurso(MESTRE, "pv", { delta: -5 }, "nada"));
  await negado(como(OUTRO, "select owlbear_condicao('f1',$1,null,true)", [PRIMOR]));
  await negado(como(null, "select owlbear_condicao('f1',$1,null,true)", [PRIMOR]));
  await db.exec("update fichas set owner_id = null");
  await negado(recurso(OUTRO, "pv", { delta: -5 }));
  assert.deepEqual(await pv(), [30, 5]);
});
test("condições: jogador só as liberadas, Mestre as aprovadas", async () => {
  await zerar();
  const por = (u, c, a = true) => como(u, "select owlbear_condicao('f1',$1,null,$2)", [c, a]);
  const nomes = async () => (await db.query("select nome from ficha_condicoes order by nome")).rows.map(r => r.nome);
  await negado(por(DONO, CEGO));
  await por(DONO, PRIMOR); await por(DONO, PRIMOR);
  await por(MESTRE, CEGO);
  await negado(por(MESTRE, PENDENTE));
  assert.deepEqual(await nomes(), ["Cego", "Primor Atlético"]);
  await por(DONO, CEGO, false);
  await db.exec("update ficha_condicoes set condicao_id = null");
  const { id } = (await db.query("select id from ficha_condicoes")).rows[0];
  await como(DONO, "select owlbear_condicao('f1',null,$1,false)", [id]);
  assert.deepEqual(await nomes(), []);
});
