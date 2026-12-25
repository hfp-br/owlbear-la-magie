# La Magie para Owlbear Rodeo

Plugin que põe vida (PV), mana (PM) e condições do Códice direto no token.

## Testar

- `npm run dev` e abrir http://localhost:5190/mesa-teste/index.html: mesa simulada, com Mestre e jogador lado a lado.
- No Owlbear de verdade, com o `npm run dev` rodando: perfil > Add Extension > `http://localhost:5190/manifest.json`, depois ativar na sala. Só funciona neste computador.
- `npm test`: regras e posição das peças.

## Instalar no Owlbear

My Extensions > + > `https://hfp-br.github.io/owlbear-la-magie/manifest.json`, depois ativar na sala.

## Publicar

Todo push na `main` testa, gera e publica no GitHub Pages.

## Como funciona

- `src/regras.js`: contas de PV, PM e condições, sem dependências.
- `src/dados.js`: única porta de leitura e gravação. Hoje usa o metadata do token; a versão ligada à ficha entra aqui, pelo campo `fichaId`.
- `src/desenho.js` e `src/fundo.js`: barras e selos, como itens locais de cada pessoa.
- `src/painel.js`: painel que abre pelo menu do token.
- `src/codice.js`: lê o Códice público do site, com cópia guardada se estiver fora do ar.

Os valores escondidos dos jogadores não aparecem na tela, mas continuam no metadata do token: alguém com as ferramentas de desenvolvedor do navegador consegue ler.

Ícones: [public/icones/CREDITOS.md](public/icones/CREDITOS.md). Para mudar, edite `scripts/gerar-icones.mjs` e rode `npm run icones`.
