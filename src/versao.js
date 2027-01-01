// O navegador guarda as páginas do plugin por uns minutos, e o F5 do Owlbear nem sempre
// busca as novas. Cada página confere a versão publicada e se recarrega se estiver velha.
/* global __VERSAO__ */
export const VERSAO = __VERSAO__;
const CHAVE = "lamagie-recarregou";

export async function atualizar() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}manifest.json`, { cache: "no-store" });
    if (!r.ok) return;
    const { version } = await r.json();
    if (version === VERSAO) return;
    // uma tentativa por versão e por página, para nunca ficar recarregando sem parar
    const marca = `${location.pathname}:${version}:${VERSAO}`;
    if (sessionStorage.getItem(CHAVE) === marca) return;
    sessionStorage.setItem(CHAVE, marca);
    await fetch(location.href, { cache: "reload" });
    location.reload();
  } catch { /* sem rede ou sem armazenamento: segue com a versão que tem */ }
}
atualizar();
