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

## Banco

`supabase/owlbear.sql` roda uma vez no SQL Editor do Projeto Players. Cria só funções: a lista pública de condições e as duas que mudam PV, PM e condições de uma ficha (dono ou Mestre).

## Ajustes

- Edição na ficha dentro do Owlbear: `FICHA_SO_EM_JOGO` em `src/config.js`.
- Botão La Magie na barra do Owlbear (Mestre): modo livre ou combate mostra ou esconde as barras, outra chave faz o mesmo com as condições, e a lista de fichas liga tokens em série.
- Iniciativa: 1d20 + bônus da ficha ligada (perícia Iniciativa publicada pela ficha; em monstro, "Iniciativa +X" nas perícias ou o modificador de Destreza). O Mestre pode digitar outro bônus e apagar para voltar ao da ficha.
- Quem vê a vida escondida e mexe em qualquer token é a conta de Mestre do site (`eh_mestre`), não o cargo de GM do Owlbear. GM sem essa conta conta como jogador no painel do token, mas continua controlando combate e ajustes da sala.
- Monstro, e NPC marcado como "cópias" no combate do site, dá só os valores iniciais: cada token tem a própria vida.

## Clima

Aba Clima do Mestre, no botão La Magie. Ou direto no menu do mapa (botão direito > Clima La Magie), com "Mais ajustes" para a janela completa; serve para vários mapas selecionados. Até três climas em cada mapa, e mais três na cena toda. Cada um tem intensidade, vento e direção, e ajustes finos. O clima do mapa fica guardado no mapa; "Meus climas" fica na sala (até 15). Cada pessoa escolhe completo, leve ou desligado para o próprio computador.

- `src/clima/modelo.js`: campos, limites e climas prontos. Clima pronto novo é uma linha em `PRONTOS`.
- `src/clima/efeitos.js`: os desenhos em SkSL. Forma nova entra em `FORMAS_SKSL` e em `FORMAS` do modelo.
- `src/clima/pecas.js` decide o que cada pessoa vê; `src/clima/ceu.js` põe na cena.
- `npm run ver-clima -- mapa.jpg saida.png "sangue;sangue,mana" 0.35`: imagens dos climas sem abrir o Owlbear.

## Como funciona

- `src/regras.js`: contas de PV, PM e condições, sem dependências.
- `src/dados.js`: única porta de leitura e gravação de um token, solto ou ligado a uma ficha.
- `src/fichas.js` e `src/conta.js`: fichas de jogador e de NPC no site, e os logins.
- `src/espelho.js`: copia mudanças feitas no site para os tokens ligados.
- `src/desenho.js` e `src/fundo.js`: barras e selos, como itens locais de cada pessoa.
- `src/painel.js`, `src/controle.js` e `src/ficha.js`: janelas do token, do botão La Magie e da ficha inteira.
- `src/iniciativa.js`, `src/combate.js` e `src/iniciativa-ui.js`: regras da iniciativa, gravação na cena e a lista. Jogador pede por mensagem e o cliente do Mestre grava, então o Mestre precisa estar na sala.
- `src/codice.js`: lista de condições, com cópia guardada se o site estiver fora do ar.

Token solto: a trava de dono é do plugin. Para o Owlbear também impedir, ligue "Owner Only" nas permissões da sala. Token ligado a ficha: quem barra é o banco.

Os valores escondidos dos jogadores não aparecem na tela, mas continuam no metadata do token: alguém com as ferramentas de desenvolvedor do navegador consegue ler.

Ícones: [public/icones/CREDITOS.md](public/icones/CREDITOS.md). Para mudar, edite `scripts/gerar-icones.mjs` e rode `npm run icones`.
