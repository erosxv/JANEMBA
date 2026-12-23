// O visual do xadrez: peças, skins, a tela de escolher e as setas do botão direito.
// Serve ao jogo da sala (extras/jogo-xadrez.js) e ao analisador; as cores ficam em visual.css.
// Tudo é traço feito para o CallZinha, não imagem: trocar de skin não baixa nada.
(function () {
  'use strict';
  const CHAVE = 'callzinha.xadrez.skin';   // { t: tabuleiro, p: peças }: fica neste aparelho
  const LISTAS = {
    t: [['padrao', 'Padrão'], ['torneio', 'Torneio'], ['madeira', 'Madeira'], ['neon', 'Neon'], ['retro', 'Retrô'], ['tatico', 'Tático']],
    p: [['padrao', 'Padrão'], ['esculpida', 'Esculpida'], ['neon', 'Neon'], ['pixel', 'Pixel'],
      ['arsenal', 'Arsenal', 'Bala é peão, granada é cavalo, faca é bispo, caixa é torre, mira é dama e bomba é rei'], ['movimento', 'Formas', 'A forma mostra como cada peça anda']],
  };

  // ================= peças =================
  // Em cada lista: nada, peão, cavalo, bispo, torre, dama, rei. Quadro de 45 x 45.
  const PADRAO = ['',
    '<path d="M22.5 8.5a6 6 0 0 1 3.7 10.7h2.1v3h-2.6c.3 5 2 8.3 5.3 11.8H14c3.3-3.5 5-6.8 5.3-11.8h-2.6v-3h2.1a6 6 0 0 1 3.7-10.7z"/>',
    '<path d="M13.5 34c0-6.2 3-9 6.9-12.4-2.3.3-4.2 1.2-5.6 2.9l-2.1 1.5-3.2-2.6c.6-4.7 3.3-8.6 6.7-11.2l-.4-5.7 5 3.3c8.2.2 13.7 6.3 13.7 15.7 0 3.2-.4 6-1 8.5z"/><circle class="t" cx="19.3" cy="15.6" r="1.5"/>',
    '<path d="M22.5 4.5a2.7 2.7 0 0 1 1.9 4.6c4.1 2.9 6.8 6.7 6.8 10.9 0 3.1-1.5 5.4-4 6.9l2.3 7.1h-14l2.3-7.1c-2.5-1.5-4-3.8-4-6.9 0-4.2 2.7-8 6.8-10.9a2.7 2.7 0 0 1 1.9-4.6z"/><path class="r" d="M22.5 14.5v8M18.5 18.5h8"/>',
    '<path d="M11.5 7.5H17v4h3v-4h5v4h3v-4h5.5v9.3l-3.5 3V30l2.5 4h-20l2.5-4V19.8l-3.5-3z"/><path class="r" d="M16 20.5h13"/>',
    '<path d="M8 13.5l6.6 8L16.5 9l6 10.5 6-10.5 1.9 12.5 6.6-8L32.5 34h-20z"/><circle cx="8" cy="12" r="2.3"/><circle cx="16.5" cy="8" r="2.3"/><circle cx="28.5" cy="8" r="2.3"/><circle cx="37" cy="12" r="2.3"/>',
    '<path d="M21 3.5h3v3h3v3h-3v4.3c4-3.3 12-2 12 4.7 0 5-3.8 8.5-5 15.5H14c-1.2-7-5-10.5-5-15.5 0-6.7 8-8 12-4.7V9.5h-3v-3h3z"/><path class="r" d="M22.5 17.5V29"/>'];
  // Torneada em madeira (as duas tintas estão em "tintas")
  const ESCULPIDA = ['',
    '<path d="M10.5 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h18.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M13 36.6c0-1.6 1-2.9 2.6-3.1h13.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M16 33.5c2.9-3 3.9-7.5 4-12.5h5c.1 5 1.1 9.5 4 12.5z"/><ellipse cx="22.5" cy="20.6" rx="5.9" ry="1.7"/><circle cx="22.5" cy="14" r="6.3"/>',
    '<path d="M8.5 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h22.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M11 36.6c0-1.6 1-2.9 2.6-3.1h17.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M14.2 33.5c-.6-5 2.3-7.6 5.9-11.4-2 .7-3.8.9-5.2 2.3-1.3 1.4-2.8 1.6-4.2.6-1.7-1.2-2-3.1-1-4.8l3.4-5.5c.7-3 2.6-5.2 5.1-6.4l.2-4.3 4.1 3c7.3 1.2 10.9 7.5 10.7 15.6-.1 4.3-.8 7.7-1.3 10.9z"/>',
    '<path d="M9 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h21.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M11.5 36.6c0-1.6 1-2.9 2.6-3.1h16.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M15 33.5c3.4-3 4.5-7 4.7-11.5h5.6c.2 4.5 1.3 8.5 4.7 11.5z"/><ellipse cx="22.5" cy="22.3" rx="6.8" ry="1.7"/><ellipse cx="22.5" cy="19.9" rx="5.2" ry="1.4"/><path d="M22.5 5.7c4.6 3.5 6.7 6.9 6.7 9.6 0 2.7-2.7 4.2-6.7 4.2s-6.7-1.5-6.7-4.2c0-2.7 2.1-6.1 6.7-9.6z"/><circle cx="22.5" cy="4.9" r="1.9"/>',
    '<path d="M8.5 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h22.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M11 36.6c0-1.6 1-2.9 2.6-3.1h17.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M13.8 33.5c2.5-3.5 3-9 3.1-14.5h11.2c.1 5.5.6 11 3.1 14.5z"/><rect x="13.6" y="16" width="17.8" height="3.2" rx="1.5"/><path d="M12.6 7.2c0-.6.4-1 1-1h3.4v3.2h3.2V6.2h4.6v3.2h3.2V6.2h3.4c.6 0 1 .4 1 1V16H12.6z"/>',
    '<path d="M8 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h23.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M10.5 36.6c0-1.6 1-2.9 2.6-3.1h18.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M14.2 33.5c3.5-3.4 4.9-8 5.1-13.5h6.4c.2 5.5 1.6 10.1 5.1 13.5z"/><ellipse cx="22.5" cy="20.6" rx="7.6" ry="1.7"/><path d="M15.6 19c-.7-3.9-2-7.3-3.8-10.3l4.6 2 2.3-3.6 3.8 3 3.8-3 2.3 3.6 4.6-2c-1.8 3-3.1 6.4-3.8 10.3z"/><circle cx="22.5" cy="6.1" r="2.3"/>',
    '<path d="M8 41v-1.6c0-1.5 1.2-2.6 2.8-2.8h23.4c1.6.2 2.8 1.3 2.8 2.8V41z"/><path d="M10.5 36.6c0-1.6 1-2.9 2.6-3.1h18.8c1.6.2 2.6 1.5 2.6 3.1z"/><path d="M14.2 33.5c3.5-3.4 4.9-8 5.1-13h6.4c.2 5 1.6 9.6 5.1 13z"/><ellipse cx="22.5" cy="21" rx="7.8" ry="1.7"/><path d="M16 19.5c-.4-3.7-1.2-6.4-2.3-8.8 3-1.9 5.9-2.6 8.8-2.6s5.8.7 8.8 2.6c-1.1 2.4-1.9 5.1-2.3 8.8z"/><path d="M21.2 1.6h2.6v2.1h2.3v2.4h-2.3v2.6h-2.6V6.1h-2.3V3.7h2.3z"/>'];
  const RISCO = ['',
    '',
    '<circle class="o" cx="17.9" cy="13.4" r="1.25"/><path class="l" d="M24.3 9.3c3.9 3.4 5.3 9 4.3 16.2M21.2 21c1-1.3 1.5-2.7 1.5-4.3M11.2 22.3l.9-.5"/>',
    '<path class="l" d="M25.1 9.2l-3 5.3"/>',
    '',
    '',
    '<path class="l" d="M16.2 12.6c4-1.4 8.6-1.4 12.6 0"/>'];
  // Tubos de neon: contorno e, por cima, os detalhes
  const NEON = ['',
    'M22.5 8.5a6 6 0 0 1 3.6 10.8c.2 5.7 2.1 9.7 5.9 13.7v5.5H13V33c3.8-4 5.7-8 5.9-13.7a6 6 0 0 1 3.6-10.8z',
    'M12.5 38.5V34c.5-5 3.5-8.2 7.2-12l-5.5 2.6-2.5 1.7-3.2-2.7c.6-4.7 3-8.6 6.4-11.2L14.5 6l5.5 3.2c8.2.3 13.5 6.5 13.5 15.3v14z',
    'M22.5 5.5c4.8 3.7 8 8.3 8 13 0 3.2-1.5 5.7-4 7.2l1.3 6.3 3.7 1.5v5h-18v-5l3.7-1.5 1.3-6.3c-2.5-1.5-4-4-4-7.2 0-4.7 3.2-9.3 8-13z',
    'M11.5 7.5H17v4h3v-4h5v4h3v-4h5.5V17l-3.5 3v10l4 3.5v5h-23v-5l4-3.5V20l-3.5-3z',
    'M7.5 11.5l7 8.5L16 8l6.5 10.5L29 8l1.5 12 7-8.5L33.5 32v6.5h-22V32z',
    'M21 4h3v3h3v3h-3v4c4-3.3 12-2 12 4.7 0 4.7-3.3 8.3-4.5 13.3v6.5h-18V32C12.3 27 9 23.4 9 18.7c0-6.7 8-8 12-4.7v-4h-3V7h3z'];
  const NEON2 = ['',
    'M17 33h11',
    'M19.5 15.5v.1M16.5 33.5h13',
    'M22.5 13.5v8M18.5 17.5h8',
    'M16 20h13M16 30h13',
    'M12 32h21',
    'M14 32h17M22.5 18v9'];
  // A forma de cada peça é o desenho do lance dela
  const MOVIMENTO = ['',
    'M22.5 13a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M12 5.5h9.5c1 0 1.8.8 1.8 1.8v15.9h9.9c1 0 1.8.8 1.8 1.8v9.5c0 1-.8 1.8-1.8 1.8H12c-1 0-1.8-.8-1.8-1.8V7.3c0-1 .8-1.8 1.8-1.8z',
    'M8.3 12.5l5-5c.7-.7 1.8-.7 2.5 0l6.7 6.7 6.7-6.7c.7-.7 1.8-.7 2.5 0l5 5c.7.7.7 1.8 0 2.5L30 21.7l6.7 6.7c.7.7.7 1.8 0 2.5l-5 5c-.7.7-1.8.7-2.5 0l-6.7-6.7-6.7 6.7c-.7.7-1.8.7-2.5 0l-5-5c-.7-.7-.7-1.8 0-2.5l6.7-6.7L8.3 15c-.7-.7-.7-1.8 0-2.5z',
    'M18.7 4h7.6c1 0 1.8.8 1.8 1.8v10.3h10.3c1 0 1.8.8 1.8 1.8v7.6c0 1-.8 1.8-1.8 1.8H28.1v10.3c0 1-.8 1.8-1.8 1.8h-7.6c-1 0-1.8-.8-1.8-1.8V27.3H6.6c-1 0-1.8-.8-1.8-1.8v-7.6c0-1 .8-1.8 1.8-1.8h10.3V5.8c0-1 .8-1.8 1.8-1.8z',
    'M19.7 3.5h5.6c.8 0 1.4.6 1.4 1.4v6.7l4.8-4.8c.5-.5 1.4-.5 1.9 0l3.9 3.9c.5.5.5 1.4 0 1.9l-4.8 4.8h6.8c.8 0 1.4.6 1.4 1.4v5.6c0 .8-.6 1.4-1.4 1.4h-6.8l4.8 4.8c.5.5.5 1.4 0 1.9l-3.9 3.9c-.5.5-1.4.5-1.9 0l-4.8-4.8v6.7c0 .8-.6 1.4-1.4 1.4h-5.6c-.8 0-1.4-.6-1.4-1.4v-6.7l-4.8 4.8c-.5.5-1.4.5-1.9 0l-3.9-3.9c-.5-.5-.5-1.4 0-1.9l4.8-4.8H5.7c-.8 0-1.4-.6-1.4-1.4v-5.6c0-.8.6-1.4 1.4-1.4h6.8l-4.8-4.8c-.5-.5-.5-1.4 0-1.9l3.9-3.9c.5-.5 1.4-.5 1.9 0l4.8 4.8V4.9c0-.8.6-1.4 1.4-1.4z',
    'M10.5 5h24c2.2 0 4 1.8 4 4v24c0 2.2-1.8 4-4 4h-24c-2.2 0-4-1.8-4-4V9c0-2.2 1.8-4 4-4z'];
  // Bala, granada, faca, caixa, mira e bomba
  const ARSENAL = ['',
    '<path class="a" d="M16.5 34.5V21c0-1.5.8-2.6 1.7-3.5h8.6c.9.9 1.7 2 1.7 3.5v13.5z"/><path class="c" d="M18.2 17.5c0-4.5 1.7-8.6 4.3-10.8 2.6 2.2 4.3 6.3 4.3 10.8z"/><rect class="a" x="15" y="35.5" width="15" height="4" rx="1.3"/><path class="l" d="M20 22v9.5"/>',
    '<path class="n" d="M12.2 6.2a4.3 4.3 0 1 0 3.9 6"/><rect class="a" x="16.5" y="9.5" width="10" height="7" rx="1.2"/><path class="a" d="M21.5 15c7.7 0 12.5 5.4 12.5 12.3S29 40 21.5 40 9 34.2 9 27.3 13.8 15 21.5 15z"/><path class="c" d="M9.2 25h24.6c.3 1.7.2 3.7-.2 5.3H9.4c-.4-1.6-.5-3.6-.2-5.3z"/><path class="a" d="M14.5 5.5h13.2c3.5.4 6 2.5 7.3 5.8l3 9.7-3.3 1-3-8.7c-.8-2-2.2-3-4.2-3.1h-13z"/>',
    '<circle class="n g" cx="11.8" cy="35.2" r="4.3"/><path class="a" d="M31.6 22.7c7-7.4 4-17.7-11.6-18.7 6.7 3.2 8.4 8.2 3.7 13.1z"/><path class="c" d="M14 30.5l10-13.7 8.2 6.2-10.7 13c-1 1-2.2 1.2-3.4.3l-3.8-2.9c-1.1-.9-1.2-1.9-.3-2.9z"/><path class="l" d="M19.5 28.5l4 3M22.7 24.3l4 3"/>',
    '<rect class="a" x="7" y="9.5" width="31" height="30" rx="2"/><rect class="c" x="12.5" y="15" width="20" height="19" rx="1"/><path class="a" d="M12.5 34v-4.5L28 15h4.5v4.5L17 34z"/><path class="l" d="M8.5 15h28M8.5 34h28"/>',
    '<circle class="a" cx="22.5" cy="22.5" r="14.5"/><circle class="d" cx="22.5" cy="22.5" r="10"/><path class="x" d="M22.5 3.5v14M22.5 27.5v14M3.5 22.5h14M27.5 22.5h14"/><circle class="p" cx="22.5" cy="22.5" r="1.9"/>',
    '<path class="n w" d="M12.5 10c0-6.5 9-8 9.5-1.5M32.5 10c0-6-6-7.5-8.5-3.5"/><rect class="a" x="7" y="9.5" width="10.3" height="31" rx="2.2"/><rect class="a" x="17.3" y="9.5" width="10.4" height="31" rx="2.2"/><rect class="a" x="27.7" y="9.5" width="10.3" height="31" rx="2.2"/><path class="c" d="M6 13.5h33v4H6zM6 33h33v4H6z"/><rect class="d" x="10.5" y="19" width="24" height="12.5" rx="2"/><path class="p" d="M14 22.3h3.2v6H14zM18.7 22.3h3.2v6h-3.2zM24.8 22.3H28v6h-3.2zM29.5 22.3h1.8v6h-1.8z"/>'];
  // 16 x 16 pontos: # contorno, * luz, o cor, x sombra
  const PIXEL = ['',
    '................ ................ ................ ......####...... .....#*oox#..... .....#oooo#..... .....#ooox#..... ......#ox#...... .....######..... ......#ox#...... ......#ox#...... .....#*oox#..... ....#*oooox#.... ....#ooooxx#.... ....########.... ................',
    '................ .....##......... ....#*#####..... ....#o*oooo##... ...#*oooooooo#.. ..#*o#oooooxo#.. .#*oooooooxoox#. .#ooooooxxooox#. .#oo##oxx*ooox#. ..##.#xx*oooox#. .....#x*ooooox#. ....#x*ooooox#.. ....#*oooooox#.. ...#*oooooooxx#. ...############. ................',
    '.......##....... ......#*x#...... .......##....... ......#*x#...... .....#*o#x#..... ....#*oo#ox#.... ....#*o#oox#.... ....#*oooox#.... .....#*oox#..... ....#*oooox#.... .....######..... ......#ox#...... .....#*oox#..... ....#*oooox#.... ...##########... ................',
    '................ ..###.####.###.. ..#*###*x###x#.. ..#*oo#oo#oox#.. ..#*oooooooox#.. ...#xxxxxxxx#... ....#*oooox#.... ....#*oooox#.... ....#*oooox#.... ....#*oooox#.... ....#*oooox#.... ...#*oooooox#... ..#*oooooooox#.. ..#ooooooooxx#.. ..############.. ................',
    '.......##....... .#....#*x#....#. #*#...####...#x# .##..#*oox#..##. .#*#.#*oox#.#x#. .#*o##*oox##ox#. ..#*oooooooox#.. ..#*oooooooox#.. ...#*oooooox#... ...##########... ....#*oooox#.... ...#*oooooox#... ..#*oooooooox#.. ..#ooooooooxx#.. ..############.. ................',
    '......####...... .....##*x##..... .....#*oox#..... .....##ox##..... ..###.#ox#.###.. .#*oo##ox##oox#. .#*ooo#ox#ooox#. .#*oooooooooox#. ..#*oooooooox#.. ...#*oooooox#... ...##########... ...#*oooooox#... ..#*oooooooox#.. ..#ooooooooxx#.. ..############.. ................'];

  const TOM = { '#': 'k', '*': 'l', o: 'a', x: 's' };
  function pontos(n) {   // junta os pontos vizinhos da mesma cor num traço só
    const r = {};
    PIXEL[n].split(' ').forEach((l, y) => { for (let x = 0, w; x < 16; x += w) { w = 1; while (l[x + w] === l[x]) w++; if (l[x] !== '.') r[l[x]] = (r[l[x]] || '') + `M${x} ${y}h${w}v1h-${w}z`; } });
    return Object.keys(r).map((k) => `<path class="${TOM[k]}" d="${r[k]}"/>`).join('');
  }
  const JOGOS = {
    padrao: (n) => PADRAO[n] + '<rect x="9.5" y="34" width="26" height="5.5" rx="2"/>',
    esculpida: (n, br) => `<g fill="url(#cz-${br ? 'clara' : 'escura'})">${ESCULPIDA[n]}</g>${RISCO[n]}`,
    neon: (n) => ['h', 'm', 'c'].map((k) => `<path class="${k} f" d="${NEON[n]}"/><path class="${k}" d="${NEON2[n]}"/>`).join(''),
    pixel: pontos,
    arsenal: (n) => ARSENAL[n],
    movimento: (n) => `<path class="s" d="${MOVIMENTO[n]}" transform="translate(0 3)"/><path d="${MOVIMENTO[n]}"/>` + (n === 6 ? '<path class="r" d="M22.5 12.5v17M14 21h17M16.5 15l12 12M28.5 15l-12 12"/>' : ''),
  };
  const existe = (k, id) => LISTAS[k].some((x) => x[0] === id), atual = { t: 'padrao', p: 'padrao' };
  // x: peça (positiva é branca); jogo: qual desenho, se não for o escolhido
  function peca(x, jogo, cls) {
    const j = jogo || atual.p;
    return `<svg viewBox="${j === 'pixel' ? '0 0 16 16" shape-rendering="crispEdges' : '0 0 45 45'}" class="pz pz-${j} ${x > 0 ? 'br' : 'pt'}${cls || ''}" aria-hidden="true">${JOGOS[j](Math.abs(x), x > 0)}</svg>`;
  }
  function desenho(cls, dentro) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', cls); s.setAttribute('viewBox', '0 0 8 8'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = dentro || ''; return s; }
  function tintas() {   // as duas madeiras das peças esculpidas; vai uma vez na página
    const t = (id, ...c) => `<linearGradient id="cz-${id}">${c.map((x, i) => `<stop offset="${[0, .3, .62, 1][i]}" stop-color="${x}"/>`).join('')}</linearGradient>`;
    return desenho('cz-tintas', t('clara', '#f3dfba', '#fffaf0', '#efd6aa', '#b78a56') + t('escura', '#4d3428', '#8a6552', '#452c21', '#1d0f09'));
  }

  // ================= escolher =================
  function le(reserva) {   // reserva: o que usar se este aparelho ainda não guardou nada
    let v = null; try { v = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) {}
    v = v || reserva || {}; for (const k in atual) atual[k] = existe(k, v[k]) ? v[k] : 'padrao';
  }
  const veste = (raiz) => { raiz.classList.add('cz-tb'); raiz.dataset.tb = atual.t; };
  function esquece(raiz) { try { localStorage.removeItem(CHAVE); } catch (e) {} le(); veste(raiz); }
  function painel(raiz, muda) {   // as amostras; muda() roda depois de cada troca
    const cria = (t, cls) => { const e = document.createElement(t); if (cls) e.className = cls; return e; }, p = cria('div', 'cz-sk');
    const marca = () => p.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(atual[b.dataset.k] === b.dataset.id)));
    const grupo = (k, nome, amostra) => {
      const ops = cria('div', 'ops'), tit = cria('b'); tit.textContent = nome; ops.setAttribute('role', 'group'); ops.setAttribute('aria-label', nome);
      for (const [id, n, dica] of LISTAS[k]) {
        const b = cria('button'); b.type = 'button'; b.dataset.k = k; b.dataset.id = id; if (dica) b.title = dica; b.append(amostra(id), n); ops.append(b);
        b.onclick = () => { atual[k] = id; try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch (e) {} veste(raiz); marca(); muda(); };
      }
      p.append(tit, ops);
    };
    grupo('t', 'Tabuleiro', (id) => { const a = cria('span', 'am cz-tb'); a.dataset.tb = id; for (let i = 0; i < 8; i++) a.append(cria('i', (i >> 2) + i & 1 ? 'e' : '')); return a; });
    grupo('p', 'Peças', (id) => { const a = cria('span', 'am dois'); [6, -2].forEach((x) => { const i = cria('i', x < 0 ? 'e' : ''); i.innerHTML = peca(x, id); a.append(i); }); return a; });
    marca(); return p;
  }

  // ================= setas de cálculo =================
  // Botão direito: arrastar uma peça desenha uma seta, clicar marca a casa, e repetir apaga.
  // Ela vai aonde a peça anda, mesmo com outra no caminho, e dá para seguir de onde outra seta chegou.
  function seta(a, b) {   // medidas em casas. No salto do cavalo ela dobra: anda duas casas e vira
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy), h = .11, c = .36, p = .26;   // meia haste, ponta: comprimento e meia largura
    const cavalo = Math.abs(dx * dy) === 2, pts = cavalo ? [[c, -h], [2 + h, -h], [2 + h, 1 - c], [2 + p, 1 - c], [2, 1], [2 - p, 1 - c], [2 - h, 1 - c], [2 - h, h], [c, h]] : [[c, -h], [n - c, -h], [n - c, -p], [n, 0], [n - c, p], [n - c, h], [c, h]];
    return 'M' + pts.map(([u, v]) => (!cavalo ? [(u * dx - v * dy) / n, (u * dy + v * dx) / n] : dx * dx > 1 ? [u * dx / 2, v * dy] : [v * dx, u * dy / 2]).map((q, i) => +(q + a[i] + .5).toFixed(3)).join(' ')).join('L') + 'z';
  }
  function semMenu() {   // o botão pode subir fora do tabuleiro, onde o menu do navegador abriria: barra até o próximo clique
    const nao = (e) => e.preventDefault(); addEventListener('contextmenu', nao, true);
    addEventListener('pointerdown', () => removeEventListener('contextmenu', nao, true), { capture: true, once: true });
  }
  // casas: o chão, com as marcas logo acima. casaDe(evento): casa, ou -1; onde(casa): [coluna, linha]; agora(): posição
  function riscos(tab, casas, casaDe, onde, agora) {
    let lista = [], pode, a = -1, z = 0, cor, soSeta, chao, alto;   // lista: [de, para, cor, peça que chegou]; pode: aonde esta seta pode ir; z: aonde vai
    // quem pode estar na casa: quem chegou por seta, a última primeiro (no roque, a torre junto), e quem está lá
    const quem = (s, l) => l.flatMap((r) => r[1] === s && r[3] || (r[3] * r[3] === 36 && r[0] + r[1] === 2 * s ? r[3] / 1.5 : [])).reverse().concat(agora().b[s] || []);
    function vao(d, l) {   // aonde vão as peças da casa d: [[casa, peça que chega], ...]
      const q = agora(), r = [];
      quem(d, l).forEach((x) => {
        const c = Math.sign(x), t = x * c, anda = (s, n) => { for (let p = d + s; n-- && !(p & 0x88); p += s) r.push([p, t < 2 && (p < 8 || p > 111) ? x * 5 : x]); };   // peão no fim vira dama
        if (t < 2) {
          anda(16 * c, d >> 4 === (c > 0 ? 1 : 6) ? 2 : 1);
          [15 * c, 17 * c].forEach((s) => { const p = d + s; if (quem(p, l).length || p === q.e && q.b[p - 16 * c] === -c || l.some((r) => r[3] === -c && r[0] + r[1] === 2 * p)) anda(s, 1); });   // na diagonal, só para capturar
        } else [[14, 18, 31, 33], [15, 17], [1, 16], [1, 15, 16, 17]][Math.min(t, 5) - 2].forEach((s) => { const n = t % 4 === 2 ? 1 : 7; anda(s, n); anda(-s, n); });
        if (t > 5 && x === q.b[d]) { const k = c > 0 ? q.c : q.c >> 2; anda(2, k & 1); anda(-2, k >> 1 & 1); }   // roque
      });
      return r;
    }
    function mira(e) {   // a ponta da seta: a casa possível mais perto do mouse. Assim ela não some no caminho
      const r = tab.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 8 - .5, v = (e.clientY - r.top) / r.height * 8 - .5, f = z ? .2 : 0;   // f: folga para a mão que treme
      let m = 0, q = onde(a), perto = 99; if (Math.max(Math.abs(u - q[0]), Math.abs(v - q[1])) < .6 - f) return m;   // não saiu da casa, ou voltou
      soSeta = true; pode = pode || vao(a, lista);
      if (Math.min(u, v) > -1 - f && Math.max(u, v) < 8 + f) for (let i = 0; i < pode.length; i++) {
        q = onde(pode[i][0]); const d = Math.hypot(q[0] - u, q[1] - v) - (pode[i] === z ? f : 0); if (d < perto) { perto = d; m = pode[i]; }
      }
      return m;
    }
    function pinta() {
      const tudo = z ? lista.concat([[a, z[0], cor]]) : lista;
      if (!alto) { if (!tudo.length) return; casas.after(chao = desenho('cz-ri chao')); tab.append(alto = desenho('cz-ri')); }
      let c = '', s = '';
      tudo.forEach((r) => {
        const q = onde(r[0]), k = ` class="k${r[2]}" `;
        if (r[0] === r[1]) c += `<rect${k}x="${q[0]}" y="${q[1]}" width="1" height="1"/>`; else s += `<path${k}d="${seta(q, onde(r[1]))}"/>`;
      });
      chao.innerHTML = c; alto.innerHTML = s;
    }
    const para = () => { a = -1; z = pode = 0; pinta(); };
    tab.addEventListener('pointermove', (e) => {
      if (a < 0) return;
      if ((e.buttons & 3) !== 2) return para();   // soltou sem avisar, ou apertou o esquerdo junto
      const s = mira(e); if (s !== z) { z = s; pinta(); }
    });
    tab.addEventListener('pointerup', (e) => {
      if (a < 0 || e.button !== 2) return;
      const m = mira(e) || !soSeta && [a, 0], i = lista.findIndex((r) => r[0] === a && r[1] === m[0]);   // não saiu da casa: marca a casa
      if (m) {
        if (i < 0) lista.push([a, m[0], cor, m[1]]);
        else if (lista[i][2] !== cor) lista[i][2] = cor;
        else lista = lista.reduce((l, r, k) => { if (k !== i && (r[0] === r[1] || (r[3] = (vao(r[0], l).find((y) => y[0] === r[1]) || 0)[1]))) l.push(r); return l; }, []);   // as que saíam de onde ela chegou vão junto
      }
      para();
    });
    tab.addEventListener('pointercancel', para);
    return {
      pinta,
      limpa() { const n = lista.length; lista = []; pode = 0; if (n) pinta(); return n; },   // a posição vai mudar
      desce(e, so) {   // so: este clique já cancelou algo, então sozinho não marca a casa
        semMenu(); a = casaDe(e); z = pode = 0; cor = e.shiftKey ? 1 : e.ctrlKey ? 2 : e.altKey ? 3 : 0; soSeta = so;
        if (e.altKey) addEventListener('keyup', (k) => k.preventDefault(), { once: true });   // sem isto, soltar o Alt abre o menu do app no Windows
        try { tab.setPointerCapture(e.pointerId); } catch (er) {}
      },
    };
  }

  le();
  window.CZVisual = { desenho, peca, tintas, le, veste, esquece, painel, riscos, semMenu, atual };
})();
