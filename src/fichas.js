// Leitura e gravação das fichas do site (jogadores e NPCs). Não conhece o Owlbear.
import { sbJogadores, sbMestre } from "./conta.js";
import { acharMana, aplicarAcao, iniciativaDoMonstro, manaDaFicha, vidaDaFicha } from "./regras.js";

const ok = ({ data, error }) => { if (error) throw error; return data; };
const LINHA = "linha:"; // condição da ficha que perdeu o vínculo com a lista

/** Fichas que esta conta enxerga: a própria, ou todas para o Mestre. */
export const listarFichas = async () => ok(await sbJogadores.from("fichas").select("id,nome_personagem"))
  .map(f => ({ tipo: "jogador", id: f.id, nome: f.nome_personagem?.trim() || f.id })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
export const listarNpcs = async () => ok(await sbMestre.from("npcs").select("id,nome,multiplo:dados->combate_multiplo"))
  .map(n => ({ tipo: "npc", id: n.id, nome: n.nome || "NPC sem nome", copia: n.multiplo === true })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

export const listarMonstros = async () => ok(await sbMestre.from("monstros").select("id,nome"))
  .map(m => ({ tipo: "monstro", id: m.id, nome: m.nome || "Monstro sem nome", copia: true })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** Estado atual das fichas pedidas: Map(id -> { nome, pv, pm, ini, condicoes }). Só traz o que a conta pode ler. */
export async function lerFichas(ids) {
  if (!ids.length) return new Map();
  const [fichas, resumos, conds] = (await Promise.all([
    sbJogadores.from("fichas").select("id,nome_personagem,vida_atual,vida_temp,nivel,pv_base_nivel_1,pv_por_nivel,recursos:conteudo_dinamico->recursos").in("id", ids),
    sbJogadores.from("ficha_resumo_combate").select("ficha_id,pv_max,bonus_iniciativa").in("ficha_id", ids),
    sbJogadores.from("ficha_condicoes").select("id,ficha_id,condicao_id,nome").in("ficha_id", ids).order("criado_em"),
  ])).map(ok);
  return new Map(fichas.map(f => [f.id, {
    nome: f.nome_personagem?.trim() || f.id,
    pv: vidaDaFicha(f, resumos.find(r => r.ficha_id === f.id)?.pv_max),
    pm: manaDaFicha(f.recursos),
    ini: resumos.find(r => r.ficha_id === f.id)?.bonus_iniciativa ?? null,
    condicoes: conds.filter(c => c.ficha_id === f.id).map(c => ({ id: c.condicao_id ?? LINHA + c.id, nome: c.nome })),
  }]));
}

// a ficha que vale é a da forma ativa, como em npcsync.html
const formaAtiva = d => Array.isArray(d.formas) ? d.formas.find(f => f.id === d.formaAtivaId) ?? d.formas[0] : null;
const fichaDoNpc = d => formaAtiva(d)?.ficha ?? d.ficha ?? {};

const estadoDoNpc = (n, pvMax) => {
  const f = fichaDoNpc(n.dados ?? {});
  return { nome: n.nome || "NPC sem nome", pv: vidaDaFicha(f, pvMax), pm: manaDaFicha(f.conteudo_dinamico?.recursos) };
};

export async function lerNpcs(ids) {
  if (!ids.length) return new Map();
  const [npcs, resumos] = (await Promise.all([
    sbMestre.from("npcs").select("id,nome,dados").in("id", ids),
    sbMestre.from("npc_resumo_combate").select("npc_id,pv_max,bonus_iniciativa").in("npc_id", ids),
  ])).map(ok);
  return new Map(npcs.map(n => {
    const r = resumos.find(x => x.npc_id === n.id);
    return [n.id, { ...estadoDoNpc(n, r?.pv_max), ini: r?.bonus_iniciativa ?? null }];
  }));
}

export async function lerMonstros(ids) {
  if (!ids.length) return new Map();
  const l = ok(await sbMestre.from("monstros").select("id,nome,ficha:dados->ficha").in("id", ids));
  return new Map(l.map(m => [m.id, { nome: m.nome || "Monstro sem nome", pv: vidaDaFicha(m.ficha ?? {}, m.ficha?.vida_maxima), pm: manaDaFicha(null), ini: iniciativaDoMonstro(m.ficha) }]));
}

const LEITORES = { jogador: lerFichas, npc: lerNpcs, monstro: lerMonstros };
export const lerVinculo = async v => (await LEITORES[v.tipo]([v.id])).get(v.id) ?? null;

async function mudarFicha(id, a) {
  if (a.tipo === "por" || a.tipo === "tirar") {
    const c = a.tipo === "por" ? a.condicao.id : a.id;
    const linha = c.startsWith(LINHA) ? c.slice(LINHA.length) : null;
    ok(await sbJogadores.rpc("owlbear_condicao", { p_ficha: id, p_condicao: linha ? null : c, p_linha: linha, p_ativa: a.tipo === "por" }));
  } else {
    const valor = Math.trunc(Number(a.valor));
    ok(await sbJogadores.rpc("owlbear_recurso", {
      p_ficha: id, p_recurso: a.recurso,
      p_delta: a.tipo === "delta" ? valor : null,
      p_atual: a.campo === "atual" ? valor : null,
      p_temp: a.campo === "temp" ? valor : null,
    }));
  }
}

async function mudarNpc(id, a) {
  // O NPC é um documento só. A gravação exige que ninguém o tenha salvo desde a
  // leitura; se salvaram, lê de novo em vez de passar por cima.
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const n = ok(await sbMestre.from("npcs").select("id,nome,dados,atualizado_em").eq("id", id).maybeSingle());
    if (!n) throw Object.assign(new Error("NPC não encontrado"), { code: "42501" });
    const resumo = ok(await sbMestre.from("npc_resumo_combate").select("pv_max").eq("npc_id", id).maybeSingle());
    const dados = n.dados, ficha = fichaDoNpc(dados);
    const novo = aplicarAcao(estadoDoNpc(n, resumo?.pv_max), a)[a.recurso];
    if (a.recurso === "pv") Object.assign(ficha, { vida_atual: novo.atual, vida_temp: novo.temp });
    else {
      const r = acharMana(ficha.conteudo_dinamico?.recursos);
      if (!r) throw Object.assign(new Error("Sem PM"), { code: "P0002" });
      r[r.current === undefined && r.atual !== undefined ? "atual" : "current"] = novo.atual;
      r.temp = novo.temp;
    }
    const agora = new Date().toISOString();
    dados.ficha = ficha;
    dados.atualizadoEm = agora;
    let q = sbMestre.from("npcs").update({ dados, atualizado_em: agora }).eq("id", id);
    q = n.atualizado_em ? q.eq("atualizado_em", n.atualizado_em) : q.is("atualizado_em", null);
    if (ok(await q.select("id")).length) return;
  }
  throw new Error("O NPC está sendo salvo em outro lugar. Tente de novo.");
}

export const mudarVinculo = (v, acao) => (v.tipo === "npc" ? mudarNpc : mudarFicha)(v.id, acao);

/** Avisa quando algo muda no site. Devolve a função que desliga. */
export function ouvirFichas(aoMudar) {
  const canais = [[sbJogadores, ["fichas", "ficha_resumo_combate", "ficha_condicoes"]], [sbMestre, ["npcs", "npc_resumo_combate"]]].map(([sb, tabelas]) => {
    let c = sb.channel(`owlbear-${crypto.randomUUID()}`);
    for (const table of tabelas) c = c.on("postgres_changes", { event: "*", schema: "public", table }, () => aoMudar());
    // ao reconectar, relê: pode ter perdido mudanças no meio
    c.subscribe(estado => { if (estado === "SUBSCRIBED") aoMudar(); });
    return [sb, c];
  });
  return () => canais.forEach(([sb, c]) => sb.removeChannel(c));
}
