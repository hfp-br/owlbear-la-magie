// Regras puras da iniciativa: quem está no combate, em que ordem, e de quem é a vez.

const numero = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * `ajuste` é o bônus digitado pelo Mestre; null usa o da ficha. Ele fica no token de um
 * combate para o outro; o resto zera ao encerrar. A 0.5.0 gravava `bonus` sempre, com 0
 * por padrão: só um valor diferente de 0 foi mesmo digitado.
 */
export function normalizarIni(b) {
  const valor = b?.dentro === true ? numero(b.valor) : null;
  return { dentro: b?.dentro === true, valor, dado: valor === null ? null : numero(b.dado), ajuste: b?.ajuste === undefined ? numero(b?.bonus) || null : numero(b.ajuste) };
}

/** Lê "17", "15,5" ou "-2". Devolve null se não for número. Casas decimais servem para desempatar. */
export const lerNumero = t => {
  const s = String(t).trim().replace(/[−–]/g, "-").replace(",", ".");
  return /^[+-]?\d{1,3}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
};

/** 1 a 20, sem viés. */
export function d20(sorteio = () => crypto.getRandomValues(new Uint8Array(1))[0]) {
  let n;
  do n = sorteio(); while (n >= 240);
  return n % 20 + 1;
}

// maior valor, depois maior bônus; o resto só garante a mesma ordem para todos
const comparar = (a, b) => b.valor - a.valor || b.bonus - a.bonus || a.nome.localeCompare(b.nome, "pt-BR") || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Separa quem já tem iniciativa, em ordem, de quem ainda falta rolar. */
export function ordenar(lista) {
  return {
    ordem: lista.filter(p => p.valor !== null).sort(comparar),
    faltam: lista.filter(p => p.valor === null).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || (a.id < b.id ? -1 : 1)),
  };
}

// guarda a posição da vez: se o token for apagado, a ordem continua de onde estava
const marcar = (rodada, p) => ({ rodada, vez: p.id, ref: { id: p.id, nome: p.nome, valor: p.valor, bonus: p.bonus } });

export const comecar = ordem => (ordem.length ? marcar(1, ordem[0]) : null);

/** Passa a vez para frente (1) ou volta (-1). */
export function avancar(combate, ordem, passo = 1) {
  if (!ordem.length) return combate;
  const i = ordem.findIndex(p => p.id === combate.vez);
  let alvo;
  if (i >= 0) alvo = i + passo;
  else {
    const seguinte = ordem.findIndex(p => comparar(combate.ref, p) < 0);
    const depois = seguinte < 0 ? ordem.length : seguinte;
    alvo = passo > 0 ? depois : depois - 1;
  }
  if (alvo >= ordem.length) return marcar(combate.rodada + 1, ordem[0]);
  if (alvo < 0) return combate.rodada > 1 ? marcar(combate.rodada - 1, ordem.at(-1)) : marcar(1, ordem[0]);
  return marcar(combate.rodada, ordem[alvo]);
}
