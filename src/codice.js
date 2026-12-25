// Condições do Códice e as de jogadores aprovadas pelo Mestre (leitura pública do site La Magie).
import reserva from "./codice-reserva.json";
import chaves from "./chaves-icones.json";
import { chaveDoNome } from "./regras.js";

export const URL_PLAYERS = "https://drkcfrhjgkztdtneuofr.supabase.co";
const API = `${URL_PLAYERS}/rest/v1`;
// Função de supabase/owlbear.sql. Sem ela, só o Códice é legível sem login.
const FONTES = [`${API}/rpc/condicoes_owlbear`, `${API}/condicoes?select=id,nome,descricao,liberada&origem=eq.compendio`];
// chave pública (publishable), a mesma que o site já entrega ao navegador
export const CHAVE_PUBLICA = "sb_publishable_qza2ryuCGa1OznotsuKjUw_i2uH1IlY";
const CACHE = "la-magie.codice";

const ordenar = l => [...l].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** Última lista conhecida: cache do navegador ou a cópia que vem no plugin. */
export function codiceGuardado() {
  try {
    const l = JSON.parse(localStorage.getItem(CACHE));
    if (Array.isArray(l) && l.length) return ordenar(l);
  } catch { /* cache ausente, corrompido ou bloqueado */ }
  return ordenar(reserva);
}

export async function buscarCodice() {
  const [todas, soCodice] = FONTES;
  return ler(todas).catch(() => ler(soCodice));
}

async function ler(url) {
  const r = await fetch(url, { headers: { apikey: CHAVE_PUBLICA }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Códice respondeu ${r.status}`);
  const lista = await r.json();
  if (!Array.isArray(lista) || !lista.length) throw new Error("Códice veio vazio");
  try { localStorage.setItem(CACHE, JSON.stringify(lista)); } catch { /* sem armazenamento */ }
  return ordenar(lista);
}

export function iconeDaCondicao(nome) {
  const chave = chaveDoNome(nome);
  return `${location.origin}${import.meta.env.BASE_URL}icones/${chaves.includes(chave) ? chave : "generico"}.svg`;
}
