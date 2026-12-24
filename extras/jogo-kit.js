// Peças em comum dos jogos da sala: letras e ícones de pixel, tela de entrada, sons, contagem, fila de envio e pódio.
// Vem junto com o jogo e sai da memória quando ele fecha (veja "partes" e "unload" em jogos.js). O estilo está em jogo-kit.css.
(function () {
  'use strict';

  // ================= letras e ícones de pixel =================
  // Desenhados aqui mesmo, sem baixar fonte: letras de 5x7 (uma letra em base 32 por linha) e ícones de 10x10 (duas por linha; um jogo pode passar o próprio desenho)
  const PX = { A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhe', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllrh', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv',
    0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
    '.': '00000cc', ',': '0000cc8', ':': '0440440', '!': '4444404', '?': 'eh12404', '+': '044v440', '-': '000v000', '/': '11248gg', "'": '4480000', '%': 'pq248bj', '(': '2488842', ')': '8422248', _: '000000v', '>': 'gosusog' };
  const SINAL = { '\u0301': '24', '\u0303': '9m', '\u0302': '4a', '\u0300': '84' };   // acentos: ficam em cima da letra
  const IC = { lapis: '060f0m14284gd0e0c000', borracha: '001u264e8uhsvohgv000', balde: '305g6884g2vvft7p3h10', desfaz: '2060fuvvfu6723077u7s', lixo: '3ovv00fuaaaaaaaaaafu', pula: '00h3pjtrvvvvtrpjh300', som: '103279v5v5v5v5793210',
    mudo: '103070v9v6v6v9703010', coroa: '00hhpjtnvvvvfu00fu00', certo: '00010306gcoodg702000', errado: '00c6ee7s3o3o7seec600', nota: '1u1u121212127efeec00', mao: '18585a5a7unuvufu7u3s' };
  const NS = 'http://www.w3.org/2000/svg';
  function risco(v, larg, x, y, g) {   // uma linha de pixels vira pedaços de caminho; g: quanto cada um passa para a direita
    let d = ''; const liga = (b) => b < larg && v >> (larg - 1 - b) & 1;
    for (let b = 0; b < larg; b++) if (liga(b)) { let n = 1; while (liga(b + n)) n++; d += 'M' + (x + b) + ' ' + y + 'h' + (n + g) + 'v1h-' + (n + g) + 'z'; b += n; }
    return d;
  }
  function desenho(d, y, w, h, k) {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    for (const [a, v] of [['class', 'kz-px'], ['viewBox', '0 ' + y + ' ' + w + ' ' + h], ['width', w * k], ['height', h * k], ['aria-hidden', 'true']]) s.setAttribute(a, v);
    p.setAttribute('d', d); s.append(p); return s;
  }
  function pixel(txt, k) {   // texto -> desenho; k: tamanho de cada pixel
    let d = '', x = -6, topo = 3, fundo = 10; const g = k < 6 ? Math.ceil(1e4 / k) / 1e4 : 0;   // letra pequena: traço 1 px mais grosso
    for (const c of String(txt).toUpperCase().normalize('NFD')) {
      if (SINAL[c]) { [...SINAL[c]].forEach((v, y) => { d += risco(parseInt(v, 32), 5, x, y, g); }); topo = 0; continue; }
      if (c === '\u0327') { d += risco(4, 5, x, 10, g) + risco(8, 5, x, 11, g); fundo = 12; continue; }
      x += 6; if (PX[c]) [...PX[c]].forEach((v, y) => { d += risco(parseInt(v, 32), 5, x, y + 3, g); });
    }
    const s = desenho(d, topo, Math.max(1, x + 5), fundo - topo, k);
    if (!topo) s.style.marginTop = -3 * k + 'px'; if (fundo > 10) s.style.marginBottom = -2 * k + 'px';   // acento e cedilha não mexem no alinhamento
    return s;
  }
  function icone(nome, k) { let d = ''; const t = IC[nome] || nome; for (let y = 0; y < 10; y++) d += risco(parseInt(t.slice(y * 2, y * 2 + 2), 32), 10, 0, y, 0); return desenho(d, 0, 10, 10, k || 2); }

  // ================= sons =================
  // onda, volume e as notas: [quando, de, até, duração]. Tudo criado na hora: não existe arquivo de som.
  const SONS = {
    anda: ['square', .05, [0, 520, 520, .04]], ok: ['square', .07, [0, 520, 520, .06], [.06, 780, 780, .09]], conta: ['square', .08, [0, 420, 420, .1]], vai: ['square', .1, [0, 840, 840, .3]], tique: ['square', .05, [0, 1100, 1100, .03]],
    certo: ['triangle', .26, [0, 660, 660, .09], [.08, 880, 880, .09], [.16, 1320, 1320, .22]], outro: ['triangle', .16, [0, 880, 880, .08], [.07, 1100, 1100, .12]], erro: ['sawtooth', .08, [0, 190, 120, .2]], quase: ['triangle', .18, [0, 440, 560, .12]],
    vez: ['triangle', .28, [0, 740, 740, .11], [.11, 988, 988, .26]], para: ['sawtooth', .12, [0, 620, 620, .12], [.14, 470, 470, .34]], pega: ['sawtooth', .1, [0, 300, 210, .1], [.1, 240, 140, .2]],
    fim: ['square', .09, [0, 523, 523, .1], [.11, 659, 659, .1], [.22, 784, 784, .1], [.33, 1047, 1047, .34]],
  };

  const limpos = (o) => { const r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, 40).forEach((k) => { const v = Number(o[k]); if (Number.isFinite(v)) r[String(k).slice(0, 80)] = Math.round(v); }); return r; };   // pontos que vieram da sala
  // quantas letras faltam, sobram, trocam ou estão invertidas ("baleai" fica a 1 de "baleia")
  function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    let pp = null, ant = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
      }
      pp = ant; ant = cur;
    }
    return ant[b.length];
  }

  // chute quase certo (os dois já sem acento e maiúscula): poucas letras erradas, mesma raiz ("feijoada" para "feijão") ou só uma parte da resposta
  function perto(g, w) {
    if (w.length < 3 || g.length < 3) return false;
    const a = g.replace(/ /g, ''), b = w.replace(/ /g, ''); let p = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
    return (b.length > 3 && (distancia(a, b) <= Math.max(1, Math.floor(b.length / 4)) || a.includes(b))) || (p > 3 && p >= Math.min(a.length, b.length) * .6) || (w.includes(' ') && w.split(' ').some((x) => x.length > 2 && x === g));
  }
  const ehLetra = (c) => /[a-z0-9à-öø-ÿ]/i.test(c);
  const mascara = (t, abertas) => [...t].map((c, i) => (ehLetra(c) && !(abertas && abertas.has(i)) ? '_' : c)).join('');   // "Asa Branca" -> "___ ______"
  function abre(t, abertas, n) {   // mostra mais n letras sorteadas, mas deixa pelo menos duas escondidas
    const f = [...t].map((c, i) => i).filter((i) => ehLetra([...t][i]) && !abertas.has(i)); n = Math.min(n, f.length - 2);
    while (n-- > 0) abertas.add(f.splice(Math.floor(Math.random() * f.length), 1)[0]);
  }

  // ================= o que cada jogo usa =================
  function kit(ctx) {
    const { el, api } = ctx, win = ctx.body.parentElement, fins = [], esperas = new Set();
    let fechado = false, sala = null;   // sala: tela de entrada que está aberta
    const aoFim = (fn) => fins.push(fn);
    const depois = (fn, ms) => { const t = setTimeout(() => { esperas.delete(t); if (!fechado) fn(); }, ms); esperas.add(t); return t; };
    const cada = (fn, ms) => { const t = setInterval(fn, ms); aoFim(() => clearInterval(t)); return t; };
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, dedo = matchMedia('(pointer: coarse)').matches;
    const minimizado = () => win.classList.contains('min');
    win.classList.add('kz'); aoFim(() => win.classList.remove('kz'));

    // Largura da janela em cada tela do jogo; na altura, os botões da chamada continuam sempre à vista
    const janela = (w) => { win.style.width = w ? 'min(' + (w > 0 ? w + 'px' : w) + ', calc(100vw - 20px))' : ''; };   // número, ou uma conta do CSS; 0: a largura fica por conta do estilo do jogo

    // ---- som: segue o volume e o "Silenciar os sons" dos extras, e o alto-falante no topo da janela liga e desliga só o dos jogos ----
    const CHAVE = 'callzinha.jogos.som'; let ligado = localStorage.getItem(CHAVE) !== '0', nivel = 0;
    function saida() {
      if (!ligado || fechado || localStorage.getItem('callzinha.fx.mute') === '1') return null;
      const v = localStorage.getItem('callzinha.fx.vol'); nivel = v === null ? .5 : Number(v) || 0;
      return nivel > 0 && api.getAudioCtx ? api.getAudioCtx() : null;
    }
    function som(nome) {
      try {
        const ac = saida(), s = SONS[nome]; if (!ac || !s) return;
        for (const [q, a, z, d] of s.slice(2)) {
          const t = ac.currentTime + q, o = api.onda(ac, s[0], a, z, t, d), g = ac.createGain();
          g.gain.setValueAtTime(Math.max(.0002, s[1] * nivel), t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
          o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .02); o.onended = () => g.disconnect();
        }
      } catch (e) {}
    }
    function carta(forte) {   // papel batendo na mesa: um sopro de ruído curto
      try {
        const ac = saida(); if (!ac) return;
        const n = Math.round(ac.sampleRate * .07), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
        const o = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); o.buffer = b; f.type = 'bandpass'; f.frequency.value = forte ? 1300 : 2600; f.Q.value = .7; g.gain.value = (forte ? .8 : .4) * nivel;
        o.connect(f).connect(g).connect(ac.destination); o.start(); o.onended = () => g.disconnect();
      } catch (e) {}
    }
    const alto = el('button', 'kz-alto'), cab = win.querySelector('.jg-wh');
    const pintaSom = () => { alto.replaceChildren(icone(ligado ? 'som' : 'mudo')); alto.title = ligado ? 'Desligar os sons do jogo' : 'Ligar os sons do jogo'; alto.setAttribute('aria-label', alto.title); };
    alto.type = 'button'; alto.onclick = () => { ligado = !ligado; try { localStorage.setItem(CHAVE, ligado ? '1' : '0'); } catch (e) {} pintaSom(); som('ok'); }; pintaSom();
    cab.insertBefore(alto, cab.querySelector('button'));

    // ---- fila de envio: o anfitrião da sala joga fora mensagens da mesma pessoa que chegam com menos de 40 ms entre uma e outra; aqui saem com 75, porque a rede treme ----
    // trata(de, nome, dados): o que fazer com cada mensagem; junta: várias num pacote só ('b'); cola(última, nome, dados): emenda na que ainda não saiu.
    // Saem numeradas (_q; _e é este jogo aberto neste aparelho). Quem percebe um buraco na conta pede de novo ('_') e segura as seguintes até ele fechar:
    // nada some nem troca de ordem quando a internet oscila ou cai por uns segundos. Quando a fila esvazia vai, de tempos em tempos, um aviso com o último
    // número (f). O mais antigo que ainda dá para mandar de novo vai em todas (_m): o que ficou antes dele não volta mais, segue dali, e furo(de) conta ao jogo.
    // A repetida, e a que esperou a vez para sair, levam a idade (_v; num pacote, o terceiro dado de cada uma): trata recebe como quarto dado há quantos ms
    // ela foi feita, para o relógio de quem ficou sem internet não atrasar.
    // Quem ainda está na versão 1.37 não numera nem pede; com essa pessoa fica como era.
    function fila(trata, junta, cola, furo) {   // falou: quem está com o jogo aberto (ao abrir, todo mundo manda um oi)
      const falou = new Set([ctx.me]), Q = [], pedidos = [], repete = [], foram = new Map(), vi = {}, abri = Date.now(), selo = () => ({ _e, _t: Date.now() - abri, _m: num - 59 }), _e = ctx.rnd(1e9); let t = 0, saiu = abri, num = 0, ft = 0, falta = false, chamei = 0;
      const anda = () => {
        if (t || fechado || !(Q.length || pedidos.length || repete.length || falta)) return;
        t = setTimeout(() => {
          t = 0; if (fechado) return; let x;
          if (pedidos.length) { x = ['_', pedidos.shift()]; if (junta) x = ['b', { l: [x] }]; }
          else if (repete.length) { const p = foram.get(repete.shift()); if (p) { p.t = Date.now(); x = [p[0], Object.assign({ _v: p.t - p.h }, p[1])]; } }
          else if (Q.length) {
            const a = Date.now(); let h = a;
            if (junta) { const l = []; let n = 60; while (Q.length) { const s = JSON.stringify(Q[0]).length; if (l.length && n + s > 6000) break; const u = Q.shift(); if (a - u[2] < 90) u.pop(); else u[2] = a - u[2]; l.push(u); n += s + 1; } x = ['b', { l }]; } else { x = Q.shift(); h = x[2]; }
            x = [x[0], Object.assign({ _q: ++num }, x[1], selo())]; x.h = h; foram.set(num, x); foram.delete(num - 60); if (a - h > 90) x = [x[0], Object.assign({ _v: a - h }, x[1])];
            falta = false; clearTimeout(ft); let k = 0; const avisa = () => { ft = setTimeout(() => { falta = true; anda(); avisa(); }, [350, 700, 1400][k++] || 2500); }; avisa();
          } else { falta = false; x = [junta ? 'b' : '_', Object.assign({ l: [], f: num }, selo())]; }
          if (x) { ctx.broadcastOnly(x[0], x[1]); saiu = Date.now(); } anda();
        }, Math.max(0, saiu + 75 - Date.now()));
      };
      const passa = (de, a, d, parada) => (junta ? d.l.slice(0, 300) : [[a, d]]).forEach((x) => {   // parada: quanto ela esperou aqui, por uma anterior
        if (!Array.isArray(x) || typeof x[0] !== 'string') return; const y = x[1] && typeof x[1] === 'object' ? x[1] : {};
        if (x[0] !== '_') { try { trata(de, x[0], y, Math.max(0, Math.min(9e4, (Number(d._v) || 0) + (Number(x[2]) || 0) + parada))); } catch (e) { setTimeout(() => { throw e; }); } return; }   // um erro numa não derruba as outras
        if (y.d === '' && num) falta = true; else if (y.d === ctx.me && Array.isArray(y.l)) y.l.slice(0, 12).forEach((i) => { const p = foram.get(i); if (!p) falta = true; else if (!repete.includes(i) && Date.now() - (p.t || 0) > 300) repete.push(i); }); anda();
      });
      const segue = (de, v) => { while (v.g.has(v.n + 1)) { const x = v.g.get(++v.n); v.g.delete(v.n); v.k = 0; passa(de, x[0], x[1], Date.now() - x[2]); } };
      const pula = (de, v, m) => { if (v.n + 1 < m) { while (v.n + 1 < m) { v.n = Math.min(m, ...v.g.keys()) - 1; segue(de, v); } v.k = 0; if (furo) furo(de); } };   // o que falta antes da m não volta mais
      const pedeFalta = (de, v) => {   // insiste enquanto a pessoa dá sinal de vida. Ela está aí e, depois de 40 pedidos, nada? Segue sem essa
        const a = Date.now(); if (v.n >= v.max || a - v.t < 450 || a - v.s > 8000) return;
        if (++v.k > 40) { pula(de, v, v.g.size ? Math.min(...v.g.keys()) : v.max + 1); return; }
        const l = []; for (let i = v.n + 1; i <= v.max && l.length < 12; i++) if (!v.g.has(i)) l.push(i); v.t = a; pedidos.push({ d: de, l }); anda();
      };
      function chega(de, a, d) {
        falou.add(de); if (junta && (a !== 'b' || !Array.isArray(d.l))) return;
        const f = d.f !== undefined, q = Number(f ? d.f : d._q); if (!Number.isInteger(d._e) || !Number.isInteger(q)) { passa(de, a, d, 0); return; }
        let v = vi[de]; if (!v || v.e !== d._e) {   // primeira notícia dela. Abri o jogo antes ou junto: o que ela mandou desde a primeira é para mim também. Cheguei no meio: conto a partir daqui
          const tudo = q < 5 || Date.now() - abri + 3000 > d._t + (d._v || 0); v = vi[de] = { e: d._e, n: tudo ? 0 : f ? q : q - 1, max: 0, g: new Map(), t: 0, k: 0 }; if (!tudo && furo) furo(de);
        }
        const g = Date.now(), sumida = !(g - v.s < 1000); v.s = g; if (q > v.n && !v.g.has(q)) { v.max = Math.max(v.max, q); if (!f) v.g.set(q, [a, d, g]); } segue(de, v); pula(de, v, d._m); pedeFalta(de, v);
        if (sumida && v.n < v.max && g - chamei > 1500) { chamei = g; pedidos.push({ d: '' }); anda(); }   // devo ter ficado sem internet: pergunta a todos, de uma vez, em que número estão
      }
      cada(() => { for (const de in vi) pedeFalta(de, vi[de]); }, 250); aoFim(() => { clearTimeout(t); clearTimeout(ft); });
      const manda = (a, d) => { const u = Q[Q.length - 1]; if (!(cola && u && cola(u, a, d))) Q.push([a, d, Date.now()]); anda(); };
      return { manda, chega, falou, todos: (a, d) => { manda(a, d); trata(ctx.me, a, d); }, mestre: (a, d) => { if (ctx.isMaster) trata(ctx.me, a, d); else manda(a, d); } };
    }

    // O estado do jogo não chegou (entrei no meio, ou o pacote se perdeu de vez): quem não abriu pede de novo. espero(ms): se nada chegar até lá, chama fn; espero(0): não espero nada
    function pede(fn) {
      let ate = 0, n = 0;
      if (!ctx.isMaster) cada(() => { if (ate && Date.now() > ate && n < 6) { n++; ate = Date.now() + 2500; fn(); } }, 400);
      return (ms) => { ate = ms ? Date.now() + ms : 0; n = 0; };
    }

    // ---- botões ----
    const escreve = (e, t, k) => { if (e.dataset.t !== t) { e.dataset.t = t; e.setAttribute('aria-label', t); e.replaceChildren(pixel(t, k || 2)); } };   // troca o texto de pixel, só se mudou
    function bt(t, cls, fn, k) {   // '' é o botão grande de fliperama; 'q', o discreto; 'p', o pequeno
      const b = el('button', 'kz-bt ' + (cls || '')); b.type = 'button'; if (cls === 'q') b.textContent = t; else escreve(b, t, k); if (fn) b.onclick = fn; return b;
    }
    const linhaBt = (...b) => { const r = el('div', 'kz-bts'); r.append(...b.filter(Boolean)); return r; };

    // ---- tela de entrada ----
    // o: { id, nome, logo, cor, sombra, cfg, ops, avisa(cfg): conta para a sala, comeca, falta(): o que impede de começar (vai escrito no botão), ou '', dica: como se joga,
    //      espera(): o que lê quem não abriu, antes: um nó entre o logo e as opções, onde: lugar da tela, chave: o jogo guarda e lê as escolhas sozinho, max: quantos jogam }
    //   ops: [{ k: chave em cfg, n: nome, v: [[valor, texto], ...], menu: lista na vertical (2: em duas colunas), varios: dá para marcar mais de um, pode: quem não abriu também muda; ou acao: texto e faz }]
    // Quem abriu escolhe com o mouse ou as setas; os outros veem as escolhas mudarem na hora. As dele ficam guardadas para a próxima vez.
    function entrada(o) {
      if (sala) sala.sai();
      const dono = ctx.isMaster, cfg = o.cfg, chave = o.chave || 'callzinha.jogo.' + o.id, pintores = [], r = el('div', 'kz-ent');
      const vale = (p, v) => (p.varios ? Array.isArray(v) && v.length > 0 && v.every((x) => p.v.some((y) => y[0] === x)) : p.v.some((x) => x[0] === v));
      const veste = (g) => { if (g && typeof g === 'object') o.ops.forEach((p) => { if (vale(p, g[p.k])) cfg[p.k] = g[p.k]; }); };
      if (dono && !o.chave) try { veste(JSON.parse(localStorage.getItem(chave))); } catch (e) {}
      let esperaAviso = 0, foco = -1, partiu = 0;
      const viva = () => r.isConnected && Date.now() - partiu > 3000;   // depois do Começar não vai mais aviso nenhum: ele traria os outros de volta para cá
      const avisa = () => { if (!esperaAviso) esperaAviso = depois(() => { esperaAviso = 0; if (viva()) o.avisa(Object.assign({}, cfg)); }, 80); };
      const muda = (p, v) => { cfg[p.k] = v; som('anda'); pinta(); avisa(); };
      const vizinho = (p, d) => { const i = p.v.findIndex((x) => x[0] === cfg[p.k]); muda(p, p.v[(i + d + p.v.length) % p.v.length][0]); };
      if (o.larg) r.style.setProperty('--lg', o.larg - 40 + 'px'); if (!dono && !o.chave) r.classList.add('cego');   // cego: as escolhas de quem abriu ainda não chegaram
      if (o.cor) { r.style.setProperty('--kz', o.cor); r.style.setProperty('--kz2', o.sombra); }
      const lg = el('div', 'kz-logo'); lg.setAttribute('role', 'heading'); lg.setAttribute('aria-level', '2'); lg.setAttribute('aria-label', o.nome); lg.append(...[].concat(o.logo)); r.append(lg);
      if (o.antes) r.append(o.antes);

      const linhas = [];   // as linhas com ◂ ▸, para o teclado
      o.ops.forEach((p) => {
        const g = el('div', p.menu ? 'kz-menu' + (p.menu > 1 ? ' duas' : '') : p.varios ? 'kz-var' : 'kz-ln'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', p.n);
        if (p.menu) {
          const seta = pixel('>', 2); g.style.setProperty('--n', Math.ceil(p.v.length / p.menu));   // a seta é uma só, e vai para o escolhido
          p.v.forEach(([v, t]) => {
            const b = el(dono ? 'button' : 'div', 'kz-md'); b.append(pixel(t, 2)); b.setAttribute('aria-label', t); if (dono) { b.type = 'button'; b.onclick = () => { foco = -1; muda(p, v); }; }
            pintores.push(() => { const on = cfg[p.k] === v; if (on && seta.parentNode !== b) b.prepend(seta); b.classList.toggle('on', on); if (dono) b.setAttribute('aria-pressed', String(on)); }); g.append(b);
          });
        } else if (p.varios) {
          const n = el('b', 'kz-n'), c = el('div', 'kz-chips'); g.append(n, c); pintores.push(() => escreve(n, p.n + ' ' + cfg[p.k].length));
          p.v.forEach(([v, t]) => {
            const b = el('button', 'kz-ch', t); b.type = 'button'; b.disabled = !dono; b.onclick = () => { const on = cfg[p.k].includes(v), l = p.v.map((x) => x[0]).filter((x) => (x === v ? !on : cfg[p.k].includes(x))); if (l.length) muda(p, l); };
            pintores.push(() => { const on = cfg[p.k].includes(v); b.setAttribute('aria-pressed', String(on)); }); c.append(b);
          });
        } else if (p.acao) {
          const n = el('span', 'kz-n'), b = el('button', 'kz-ac'); n.append(pixel(p.n, 2)); b.type = 'button'; b.dataset.k = p.k; b.setAttribute('aria-label', p.acao + ' ' + p.n); b.append(pixel(p.acao, 2), pixel('>', 2)); b.onclick = p.faz; g.append(n, b);
        } else {
          const n = el('span', 'kz-n'), v = el('span', 'kz-v'); n.append(pixel(p.n, 2)); v.setAttribute('role', 'status'); g.append(n, v); linhas.push([g, p]);
          const seta = (t, d) => { const b = el('button', 'kz-s'); b.type = 'button'; b.append(pixel('>', 2)); b.setAttribute('aria-label', p.n + ': ' + t); b.onclick = () => vizinho(p, d); return b; };
          if (p.pode === undefined ? dono : p.pode) { v.before(seta('anterior', -1)); v.after(seta('próximo', 1)); v.onclick = () => vizinho(p, 1); } else g.classList.add('fixa');   // fixa: só mostra, sem setas
          pintores.push(() => { const t = p.v.find((x) => x[0] === cfg[p.k])[1]; escreve(v, t); });
        }
        r.append(g);
      });
      const gente = el('p', 'kz-gente'), espera = el('p', 'kz-esp'), dica = el('p', 'kz-dica', o.dica), go = bt('Começar', '', () => { if (go.disabled) return; try { localStorage.setItem(chave, JSON.stringify(cfg)); } catch (e) {} som('ok'); partiu = Date.now(); o.comeca(); }, 3);
      r.append(dono ? go : espera); if (o.dica) r.append(dica); if (!o.chave) r.append(gente);
      function pinta() {
        pintores.forEach((f) => f()); linhas.forEach(([g], i) => g.classList.toggle('foco', i === foco));
        const diz = (e, t) => { if (e.textContent !== t) e.textContent = t; }, f = (o.falta && o.falta()) || ''; go.disabled = !!f; escreve(go, f || 'Começar', f ? 2 : 3);
        diz(espera, o.espera ? o.espera() : 'Esperando ' + (ctx.nameOf(ctx.master) || 'quem abriu') + ' começar');
        const p = ctx.people(), q = 'Na sala: ' + p.map((id) => ctx.nameOf(id) || 'alguém').join(', ') + (o.max && p.length > o.max ? '. Jogam ' + o.max + ', o resto assiste' : ''); diz(gente, q);
      }
      const tecla = (e) => {   // ↑ ↓ andam pelo menu e pelas linhas, ← → mudam a linha, Enter começa
        if (!r.isConnected || minimizado() || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
        if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a'))) { e.preventDefault(); go.click(); return; }
        const m = o.ops.find((p) => p.menu), n = linhas.length, y = { ArrowUp: -1, ArrowDown: 1 }[e.key], x = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!y && !x) return;
        e.preventDefault();
        if (x) { if (foco < 0) foco = 0; if (n) vizinho(linhas[foco][1], x); return; }
        const i = m ? m.v.findIndex((v) => v[0] === cfg[m.k]) : -1, u = m ? m.v.length : 0;   // o menu e as linhas são uma lista só
        const vai = Math.max(0, Math.min(u + n - 1, (foco < 0 ? i : u + foco) + y));
        if (vai < u) { foco = -1; if (vai !== i) muda(m, m.v[vai][0]); else pinta(); } else { foco = vai - u; som('anda'); pinta(); }
      };
      if (dono) document.addEventListener('keydown', tecla);
      const rel = setInterval(() => { if (r.isConnected) pinta(); else eu.sai(); }, 1000);
      const eu = sala = { pinta, viva, recebe: (d) => { if (!dono) { r.classList.remove('cego'); veste(d); pinta(); } }, avisa, sai: () => { clearInterval(rel); document.removeEventListener('keydown', tecla); if (sala === eu) sala = null; } };
      janela(o.larg || 460); ctx.setStatus(''); (o.onde || ctx.body).replaceChildren(r); pinta(); if (dono && !o.chave) avisa(); if (dono && !dedo) go.focus({ preventScroll: true });
      return eu;
    }
    const logo = (t, k) => pixel(t, Math.max(3, Math.min(k || 8, Math.floor(Math.min(400, innerWidth - 76) / (t.length * 6)))));   // cabe em celular

    // ---- uma casa para cada letra da resposta; as que faltam ficam vazias ----
    function letras(m) {
      const r = el('div', 'kz-pal'), l = []; m.split(' ').forEach((p) => { const w = el('span'); [...p].forEach((c) => w.append(el('i', c === '_' ? 'vz' : ehLetra(c) ? '' : 'si', c === '_' ? '' : c))); l.push([...p].filter((c) => c === '_' || ehLetra(c)).length); r.append(w); });
      r.setAttribute('role', 'img'); r.setAttribute('aria-label', m.replace(/_/g, 'x') + ' (' + l.join(' e ') + ' letras)'); return r;
    }

    // ---- campo de chute, e a lista do que já disseram ----
    function chute(rotulo, manda) {   // manda(texto): devolve false para o texto continuar no campo
      const cx = el('div', 'kz-fx'), f = el('form', 'kz-f'), t = el('input'), b = bt('Chutar', ''), ok = () => { const o = el('div', 'kz-ok'); o.append(icone('certo'), pixel('Você acertou', 2)); return o; };
      t.maxLength = 60; t.autocomplete = 'off'; t.spellcheck = false; t.enterKeyHint = 'send'; t.placeholder = rotulo; t.setAttribute('aria-label', rotulo); b.type = 'submit'; f.append(t, b); cx.append(f);
      f.onsubmit = (e) => { e.preventDefault(); const x = api.cleanText(t.value).slice(0, 60); if (!x || manda(x) !== false) t.value = ''; t.focus({ preventScroll: true }); };
      return {
        el: cx, certo: (sim) => { if (f.isConnected === !!sim || !cx.firstChild) cx.replaceChildren(sim ? ok() : f); }, treme: () => { f.classList.remove('nao'); void f.offsetWidth; f.classList.add('nao'); },
        foca: () => { const a = document.activeElement; if (!dedo && !minimizado() && (!a || a === document.body || ctx.body.contains(a) || !a.isConnected)) t.focus({ preventScroll: true }); },   // não rouba o teclado de quem está escrevendo no chat
      };
    }
    function falas(max, embaixo) {   // as mais novas em cima, ou embaixo com rolagem
      const l = el('div', 'kz-diz' + (embaixo ? ' rola' : '')); l.setAttribute('role', 'log');
      return { el: l, diz: (cls, t) => { const p = el('p', cls, t); if (embaixo) l.append(p); else l.prepend(p); if (l.childNodes.length > max) (embaixo ? l.firstChild : l.lastChild).remove(); if (embaixo) l.scrollTop = l.scrollHeight; } };
    }

    // ---- aviso grande por cima da tela, e o 3, 2, 1; somem quando o jogo troca de tela ----
    function cobre(...nos) { const c = el('div', 'kz-conta'); c.setAttribute('role', 'status'); c.style.top = ctx.body.offsetTop + 'px'; c.append(...nos); ctx.body.append(c); return c; }
    function contagem(n) {
      const c = cobre();
      const passo = () => { if (!c.isConnected) return; if (!n) { som('vai'); return; } c.replaceChildren(pixel(n, 16)); som('conta'); n--; depois(passo, 700); }; passo();
    }

    // ---- faixa de cima: onde o jogo está, o tempo e a barra que esvazia ----
    function placa() {
      const e = el('div', 'kz-hud'), a = el('div', 'kz-onde'), t = el('div', 'kz-rel'), b = el('div', 'kz-tempo'), i = el('i'); let ant = null, cheio = 0;
      t.setAttribute('role', 'timer'); b.append(i); e.append(a, t, b);
      return {
        el: e, onde: (x) => a.replaceChildren(typeof x === 'string' ? pixel(x, 2) : x),
        tempo(resta, total, avisa) {   // avisa: faz tique nos últimos 5 segundos
          // a barra anda de ponto em ponto: deslizando sem parar, o navegador redesenhava a tela 180 vezes por segundo num monitor rápido (12% de um núcleo)
          if (total !== cheio) { cheio = total; i.style.transitionTimingFunction = 'steps(' + Math.max(1, Math.min(8, Math.round(150 / total))) + ')'; }
          i.style.transform = 'scaleX(' + Math.max(0, Math.min(1, resta / total)).toFixed(4) + ')'; const s = Math.max(0, Math.ceil(resta)); if (s === ant) return;
          if (avisa && ant !== null && s < ant && s > 0 && s <= 5) som('tique'); ant = s; t.replaceChildren(pixel(s, 3)); t.setAttribute('aria-label', s + ' segundos'); e.classList.toggle('fim', s <= 5);
        },
        semTempo() { if (ant !== null) { ant = null; t.replaceChildren(); e.classList.remove('fim'); } i.style.transform = 'scaleX(0)'; },
      };
    }

    // ---- pontos: do maior para o menor, com quanto cada um ganhou agora ----
    const ordem = (pts) => Object.keys(pts).sort((a, b) => pts[b] - pts[a]);
    const lugar = (pts, id) => Object.keys(pts).filter((x) => pts[x] > pts[id]).length;   // empate divide o lugar
    function placar(pts, ganhos, marca) {
      const l = el('div', 'kz-pts');
      ordem(pts).forEach((id) => {
        const r = el('div', id === ctx.me ? 'eu' : ''), g = ganhos && ganhos[id], b = el('b'); b.append(pixel(pts[id], 2)); b.setAttribute('aria-label', pts[id] + ' pontos');
        r.append(pixel(lugar(pts, id) + 1, 2), el('span', '', ctx.nameOf(id) || 'Saiu')); if (marca && marca(id)) r.append(marca(id)); if (g) r.append(el('em', '', '+' + g)); r.append(b); l.append(r);
      });
      return l;
    }
    // ---- fim de jogo ----
    function podio(pts, o) {   // o: { nome: como sai no chat, denovo }
      const ids = ordem(pts), b = ctx.body, tit = el('div', 'kz-tit'), p = el('div', 'kz-podio'), MED = ['🥇', '🥈', '🥉'];
      ctx.setStatus('fim'); janela(460); tit.append(pixel('Fim de jogo', 4)); tit.setAttribute('role', 'heading'); tit.setAttribute('aria-label', 'Fim de jogo');
      [1, 0, 2].forEach((i) => {
        const id = ids[i], c = el('div', 'p' + (id ? lugar(pts, id) + 1 : 0)), bl = el('i'); if (!id) { p.append(c); return; }
        if (!lugar(pts, id)) c.append(icone('coroa', 3)); bl.append(pixel(lugar(pts, id) + 1, 5)); const n = el('span'); n.append(pixel(pts[id], 2)); n.setAttribute('aria-label', pts[id] + ' pontos'); c.append(el('b', '', ctx.nameOf(id) || 'Saiu'), n, bl); p.append(c);
      });
      const pe = ctx.isMaster ? linhaBt(bt('Jogar de novo', '', o.denovo), bt('Encerrar', 'q', () => ctx.end('Jogo encerrado'))) : el('p', 'kz-esp', 'Esperando ' + (ctx.nameOf(ctx.master) || 'quem abriu') + ' decidir se joga de novo');
      b.replaceChildren(tit, p, ...(ids.length > 3 ? [placar(pts)] : []), pe); som('fim');
      if (ids.length) api.sysChat(o.nome + ': ' + ids.filter((id) => lugar(pts, id) < 3).slice(0, 3).map((id) => MED[lugar(pts, id)] + ' ' + ctx.rawName(id) + ' (' + pts[id] + ')').join('  '));
    }

    function desliga() { fechado = true; if (sala) sala.sai(); esperas.forEach(clearTimeout); fins.forEach((f) => f()); }
    return { win, som, carta, fila, pede, bt, linhaBt, escreve, entrada, logo, letras, chute, falas, cobre, contagem, placa, placar, podio, ordem, janela, depois, cada, aoFim, minimizado, calmo, dedo, desliga, recebe: (d) => { if (sala) sala.recebe(d); }, avisa: () => { if (!sala || !sala.viva()) return false; sala.avisa(); return true; } };
  }

  window.CZKit = Object.assign(kit, { pixel, icone, limpos, distancia, perto, mascara, abre });
})();
