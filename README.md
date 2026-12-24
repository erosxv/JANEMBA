# JANEMBA / CallZinha

Chamada em grupo por áudio, com tela compartilhada.

- **Site:** https://erosxv.github.io/JANEMBA/ (os arquivos da raiz: `index.html`, `sw.js`, `manifest.webmanifest`, `icons/`)
- **Windows e Linux:** app com [Electron](https://www.electronjs.org/) (`electron/main.js`)
- **Android e iOS:** app com [Capacitor](https://capacitorjs.com/) (pastas `android/` e `ios/`)

Os apps usam o mesmo `index.html` do site. O comando `npm run build:web` copia o site pra pasta `www/`, e é dela que os apps leem. A cópia vai sem comentários nem recuos (`scripts/enxuga.js`): o app fica menor e usa menos memória. O teste (`npm test`) prova que o código é o mesmo, então comente à vontade no repositório.

## Primeira vez

```bash
npm install
```

## Desktop

| Comando | O que faz |
| --- | --- |
| `npm start` | Abre o app pra testar |
| `npm run dist:win` | Gera o instalador do Windows em `dist/` |
| `npm run dist:linux` | Gera o app do Linux em `dist/` (o AppImage e o .deb só saem num Linux ou pelo GitHub Actions) |

## Celular

| Comando | O que faz |
| --- | --- |
| `npm run android` | Atualiza o projeto e abre no Android Studio (precisa do Android Studio instalado) |
| `npm run ios` | Atualiza o projeto e abre no Xcode (só dá num Mac) |

No celular não tem como compartilhar a tela; o botão some sozinho.

## Jogos

Cada jogo mora nos próprios arquivos em `extras/` (`jogo-*.js` e `.css`), baixados só quando ele abre e jogados fora quando fecha. O que é comum aos jogos (letras em pixel, tela de entrada, placar, sons, contagem) fica em `extras/jogo-kit.js` e `.css`. A Mira é a exceção: é inteira sozinha.

- **Mudou algo em `extras/`?** Aumente o `FX_VER` em `app/7-chat-extras.js`, senão quem já abriu o jogo continua com o arquivo velho.
- **Mensagens:** quem hospeda a sala joga fora mensagens da mesma pessoa com menos de 40 ms entre elas. Por isso os jogos mandam tudo pela `fila` do `jogo-kit.js`, que espaça, numera e pede de novo o que se perdeu. E ninguém aceita mensagem de jogo com mais de 8.000 letras (o código de cada pessoa tem 36): com muita gente na sala, mande a grande em pedaços ou tire dela o que dá para calcular do outro lado.
- **Quem chega depois:** alguém pode abrir o jogo a qualquer momento (o arquivo demorou a baixar, ou a pessoa estava na Mira). O resumo que o mestre manda no `reenvia` de cada jogo tem de bastar para montar a tela dela, mesmo que seja a vez dela.
- **Músicas:** cada linha da lista em `jogo-musica.js` já traz o vídeo, então o jogo não depende da busca. Se um vídeo sair do ar, o jogo passa para a próxima. A rodada começa entre 30 e 60 segundos do vídeo: prefira a versão só de áudio, porque muito clipe tem cena ou conversa antes da música. Nos apps, o YouTube segura cada vídeo de 5 a 10 segundos antes de tocar: por isso a próxima música carrega muda, no mesmo player, enquanto a resposta está na tela, e a rodada só começa quando ela está pronta em quem abriu o jogo.

## Busca de músicas

O `/play nome` e o painel de música perguntam a servidores públicos e gratuitos (`MIRRORS`, em `app/6-musica.js`). Eles disputam: se um demora ou falha, o próximo entra, e vale a primeira resposta. Se nenhum responder, o app procura outros na lista oficial do Invidious.

- **Servidor desses some de tempos em tempos.** Para trocar, escolha um que deixe outros sites lerem a resposta (cabeçalho `access-control-allow-origin: *`).
- **Não vale ler direto a página de resultados do YouTube:** depois de poucos pedidos ele acha que é robô e recusa, e isso pode atrapalhar também o player.

## PeerJS

A biblioteca que liga as pessoas fica no próprio app, em `app/lib/peerjs.min.js`, com as licenças ao lado. O endereço de fora, no `index.html`, é só reserva.

- **Para trocar de versão:** baixe o `dist/peerjs.min.js` do npm, escreva como `\uXXXX` qualquer letra que venha depois do `ÿ`, mude o `?v=` no `index.html` e confira as licenças. Com uma só letra dessas no arquivo, o navegador guarda a biblioteca inteira com o dobro do tamanho na memória.

## Xadrez e analisador

O jogo está em `extras/jogo-xadrez.js`. O analisador é uma página à parte, na pasta `analise/`: abre por cima da sala, só para quem clicou, e também sozinho em https://erosxv.github.io/JANEMBA/analise/. Tudo roda no aparelho de quem usa: nenhuma partida é enviada, nenhum serviço é pago e, depois da primeira visita, a página abre sem internet.

- **Pré-lance:** a fila fica só na tela de quem deixou. A sala recebe cada lance quando chega a vez, igual a um lance comum, então quem está numa versão antiga joga normalmente com quem usa.
- **Skins:** são 5 tabuleiros e 5 jogos de peças, além do padrão, e cada pessoa escolhe os da própria tela. O jogo e o analisador usam os mesmos dois arquivos: `analise/visual.js` (desenhos, tela de escolher e setas) e `analise/visual.css` (cores). A escolha fica guardada no aparelho e não vai para a sala. Mudou um desses dois? Aumente também o `FX_VER` em `app/7-chat-extras.js`, senão o jogo da sala pode continuar com o arquivo velho.
- **Setas de cálculo:** com o botão direito do mouse, arrastar uma peça desenha uma seta, e clicar marca a casa. A seta só vai aonde a peça anda (bispo na diagonal, torre reto), das duas cores; quem está no caminho não impede, porque na conta já pode ter saído. A ponta gruda na casa possível mais perto do mouse, e dá para continuar de onde uma seta chegou. Repetir apaga; Shift, Ctrl e Alt mudam a cor. Só quem desenhou vê, e um clique do esquerdo ou o próximo lance limpa tudo.
- **Mudou algo em `analise/`?** Rode `npm run build:web`. Ele troca a versão no `analise/sw.js`, e é isso que faz os aparelhos pegarem o arquivo novo. O teste (`npm test`) avisa se você esquecer.
- **Criou um arquivo em `analise/`?** Coloque na lista do `analise/sw.js`, senão ele falta quando a pessoa estiver sem internet. O teste também avisa.
- **Motor:** [Stockfish.js](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) 19.0.2, com licença GPL v3, sem modificação. Os arquivos ficam em `analise/motor/` com a licença e o endereço do código-fonte. Não edite essa pasta.

## Gerar tudo pelo GitHub

O arquivo `.github/workflows/build-apps.yml` gera o instalador do Windows, os arquivos do Linux e o APK do Android nos servidores do GitHub:

- **Na mão:** Actions → "Gerar apps" → Run workflow. Os arquivos aparecem em Artifacts.
- **Por versão:** mande uma tag (`git tag v1.2.0` e depois `git push --tags`). Os arquivos vão pra uma Release.

O iOS não está nesse fluxo: pra instalar num iPhone é preciso de um Mac com Xcode e de uma conta de desenvolvedor da Apple.
