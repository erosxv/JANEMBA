# JANEMBA / CallZinha

Chamada em grupo por áudio, com tela compartilhada.

- **Site:** https://erosxv.github.io/JANEMBA/ (os arquivos da raiz: `index.html`, `sw.js`, `manifest.webmanifest`, `icons/`)
- **Windows e Linux:** app com [Electron](https://www.electronjs.org/) (`electron/main.js`)
- **Android e iOS:** app com [Capacitor](https://capacitorjs.com/) (pastas `android/` e `ios/`)

Os apps usam o mesmo `index.html` do site. O comando `npm run build:web` copia o site pra pasta `www/`, e é dela que os apps leem.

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

## Xadrez e analisador

O jogo está em `extras/jogo-xadrez.js`. O analisador é uma página à parte, na pasta `analise/`: abre por cima da sala, só para quem clicou, e também sozinho em https://erosxv.github.io/JANEMBA/analise/. Tudo roda no aparelho de quem usa: nenhuma partida é enviada, nenhum serviço é pago e, depois da primeira visita, a página abre sem internet.

- **Mudou algo em `analise/`?** Rode `npm run build:web`. Ele troca a versão no `analise/sw.js`, e é isso que faz os aparelhos pegarem o arquivo novo. O teste (`npm test`) avisa se você esquecer.
- **Criou um arquivo em `analise/`?** Coloque na lista do `analise/sw.js`, senão ele falta quando a pessoa estiver sem internet. O teste também avisa.
- **Motor:** [Stockfish.js](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) 19.0.2, com licença GPL v3, sem modificação. Os arquivos ficam em `analise/motor/` com a licença e o endereço do código-fonte. Não edite essa pasta.

## Gerar tudo pelo GitHub

O arquivo `.github/workflows/build-apps.yml` gera o instalador do Windows, os arquivos do Linux e o APK do Android nos servidores do GitHub:

- **Na mão:** Actions → "Gerar apps" → Run workflow. Os arquivos aparecem em Artifacts.
- **Por versão:** mande uma tag (`git tag v1.2.0` e depois `git push --tags`). Os arquivos vão pra uma Release.

O iOS não está nesse fluxo: pra instalar num iPhone é preciso de um Mac com Xcode e de uma conta de desenvolvedor da Apple.
