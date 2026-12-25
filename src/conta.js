// Contas do site. São dois bancos: o dos jogadores (fichas) e o do Mestre (NPCs).
// As sessões usam o armazenamento padrão do site, então valem também para a ficha
// aberta dentro do Owlbear. A senha nunca é guardada.
import { createClient } from "@supabase/supabase-js";
import { CHAVE_PUBLICA, URL_PLAYERS } from "./codice.js";

export const sbJogadores = createClient(URL_PLAYERS, CHAVE_PUBLICA);
export const sbMestre = createClient("https://deugjkzscsbmpahlrlpr.supabase.co", "sb_publishable_WZiiRJhBAqPU_Ea3aEgamg_17v0qKXS");

const usuario = async sb => (await sb.auth.getSession()).data.session?.user ?? null;
const apelido = u => u?.email?.split("@")[0] ?? "";

export async function contas() {
  const [j, m] = await Promise.all([usuario(sbJogadores), usuario(sbMestre)]);
  return { jogadores: j && { id: j.id, nome: apelido(j) }, npcs: m && { id: m.id, nome: apelido(m) } };
}

async function tentar(sb, emails, password) {
  for (const email of emails) {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (!error) return true;
    // só senha errada justifica tentar o próximo endereço
    if (error.code !== "invalid_credentials" && error.status !== 400) throw new Error("O site não respondeu. Tente de novo.");
  }
  return false;
}

/** Entra no que faltar. O Mestre costuma ter a mesma conta nos dois bancos. */
export async function entrar(nome, senha, ehMestre) {
  const n = nome.trim().toLowerCase();
  if (!n || !senha) throw new Error("Preencha usuário e senha.");
  const antes = await contas();
  const emails = n.includes("@") ? [n] : ehMestre ? [`${n}@mestre.rpg`, `${n}@players.rpg`] : [`${n}@players.rpg`, `${n}@mestre.rpg`];
  const entrou = await Promise.all([
    antes.jogadores ? false : tentar(sbJogadores, emails, senha),
    !ehMestre || antes.npcs ? false : tentar(sbMestre, emails.slice(0, 1), senha),
  ]);
  if (!entrou.some(Boolean)) throw new Error("Usuário ou senha inválidos.");
}

export const sair = () => Promise.all([sbJogadores, sbMestre].map(sb => sb.auth.signOut({ scope: "local" })));

export function aoMudarConta(f) {
  for (const sb of [sbJogadores, sbMestre]) sb.auth.onAuthStateChange(ev => {
    // o supabase-js pede para não chamar o cliente dentro deste aviso
    if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "INITIAL_SESSION") setTimeout(f, 0);
  });
}
