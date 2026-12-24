// Jogo UNO: cada um tem a sua mão escondida e tenta ficar sem cartas primeiro, combinando a cor, o número ou o símbolo da mesa.
// ⊘ pula o próximo, ⇄ inverte a ordem, +2 e +4 fazem o próximo comprar (dá para acumular). Quem fica com 1 carta tem que avisar UNO!,
// senão os outros podem pegar, e a pessoa compra 2.
//
// Quem abriu o jogo é o mestre: embaralha, dá as cartas, confere cada jogada e manda a mesa para todos.
// As mensagens passam por todo mundo da sala, então cada mão vai cifrada só para o dono: cada pessoa gera um par de chaves ECDH e manda a
// parte pública, e o mestre cifra a mão (AES-GCM) com a chave combinada das duas. Num navegador sem criptografia a mão vai sem cifra.
// Mensagens, em pacotes (veja "fila" em jogo-kit.js):
//   do mestre: mesa (escolhas da entrada), st (a mesa inteira, e em "ev" o que acabou de acontecer), hand (a mão de uma pessoa) e final
//   dos outros: oi, pk (a chave), play, draw, pass, uno e catch
(function () {
  'use strict';

  const NOME = { r: 'vermelho', y: 'amarelo', g: 'verde', b: 'azul' }, DIZ = { S: 'Pular', R: 'Inverter', D: '+2', W: 'Coringa', F: '+4' };
  const CARTA = /^(?:[rygb][0-9SRD]|w[WF])$/, COR = /^[rygb]$/, CORES = 'rygbw', VALORES = '0123456789SRDWF', MAX = 10, NA_MAO = 7;
  // cada cor tem uma forma, para quem confunde as cores: círculo, losango, triângulo e quadrado. Depois, os desenhos de pular e inverter
  const FORMA = { r: '7sfuvvvvvvvvvvvvfu7s', y: '1g3o7sfuvvvvfu7s3o1g', g: '1g1g3o3o7s7sfufuvvvv', b: '00fufufufufufufufu00' }, SIMB = { S: '7sfuu7v3rjprovsffu7s', R: '080cvuvv0c60vvfv6040' };

  // 108 cartas: por cor, um 0 e dois de cada 1 a 9, ⊘, ⇄ e +2; mais 4 coringas e 4 +4
  function baralho() {
    const d = []; for (const c of 'rygb') { d.push(c + '0'); for (const v of '123456789SRD') d.push(c + v, c + v); }
    for (let k = 0; k < 4; k++) d.push('wW', 'wF'); return d;
  }
  const vale = (c) => (c[0] === 'w' ? 50 : /[SRD]/.test(c[1]) ? 20 : Number(c[1])), soma = (h) => h.reduce((a, c) => a + vale(c), 0);
  const ordena = (h) => h.slice().sort((a, b) => CORES.indexOf(a[0]) - CORES.indexOf(b[0]) || VALORES.indexOf(a[1]) - VALORES.indexOf(b[1]));
  const serve = (c, t) => (t.pend > 0 ? !!t.stack && (c === 'wF' || (c[1] === 'D' && t.pt === 'D')) : c[0] === 'w' || c[0] === t.color || c[1] === t.top[1]);   // t: { top, color, pend, pt, stack }
  const nomeCarta = (c) => (DIZ[c[1]] || c[1]) + (c[0] === 'w' ? '' : ' ' + NOME[c[0]]);

  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = (s) => Uint8Array.from(atob(String(s)), (ch) => ch.charCodeAt(0)), enc = (s) => new TextEncoder().encode(s);
  const SUBTLE = window.crypto && crypto.subtle && window.isSecureContext !== false ? crypto.subtle : null, ECDH = { name: 'ECDH', namedCurve: 'P-256' }, SUAVE = 'cubic-bezier(.2, .8, .3, 1)';

  function start(ctx) {
    const { el, api, me, body } = ctx, C = window.CZKit(ctx), { pixel, icone, limpos } = window.CZKit, { som } = C;
    const cfg = { rounds: 1, limit: 30, stack: true };
    const S = { fase: 'entrada', ult: -1, v: 0, mao: [], tirada: null, uno: false, agiu: 0, ate: 0, ruim: 0 };   // minha tela
    const M = { seq: 0, chaves: {}, v: {} };   // só o mestre sabe
    let U = null, T = null, J = null;   // U: partes da tela; T: a mesa, como o mestre mandou; J: a partida, só no mestre
    const { manda, chega, todos, mestre } = C.fila(trata, true);
    const espero = C.pede(() => { manda('oi', {}); mandaChave(); });

    // ================= chaves, para a mão ir cifrada =================
    const chaves = (async () => {
      if (!SUBTLE) return null;
      try { const par = await SUBTLE.generateKey(ECDH, false, ['deriveKey']); return { par, pub: b64(await SUBTLE.exportKey('raw', par.publicKey)) }; } catch (e) { return null; }
    })();
    const comuns = new Map();   // chave pública do outro -> chave combinada
    function chaveCom(pub) {
      if (!comuns.has(pub)) comuns.set(pub, chaves.then(async (k) => {
        const outra = await SUBTLE.importKey('raw', unb64(pub), ECDH, false, []);
        return SUBTLE.deriveKey({ name: 'ECDH', public: outra }, k.par.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      }).catch((e) => { comuns.delete(pub); throw e; }));
      return comuns.get(pub);
    }
    const mandaChave = () => chaves.then((k) => manda('pk', { k: k ? k.pub : null }));

    // ================= cartas =================
    function carta(c, cor) {   // cor: a que escolheram para o coringa que está na mesa
      const v = c[1], x = el('span', 'un-c ' + (cor || c[0])), t = DIZ[v] || (v === '0' ? 'O' : v), canto = el('span', 'un-q');
      if (c[0] === 'w') { const q = el('i', 'un-4'); for (const k of 'rygb') q.append(el('i', k)); x.append(q); if (v === 'F') { const m = pixel('+4', 4); m.classList.add('un-md'); x.append(m); x.classList.add('mais'); } } else {
        const m = SIMB[v] ? icone(SIMB[v], 4) : pixel(t, v === 'D' ? 4 : 6); m.classList.add(SIMB[v] ? 'un-ms' : v === 'D' ? 'un-md' : 'un-mn'); x.append(m);
      }
      canto.append(SIMB[v] ? icone(SIMB[v], 1.4) : v === 'W' ? '' : pixel(t, 2)); x.append(canto); const f = FORMA[cor || c[0]]; if (f) { const m = icone(f, 1); m.classList.add('un-f'); x.append(m); }
      return x;
    }
    const verso = () => { const x = el('span', 'un-c verso'), m = pixel('CZ', 3); m.classList.add('un-mv'); x.append(m); return x; };

    // ================= telas =================
    function entrada() {
      S.fase = 'entrada'; S.mao = []; S.tirada = null; U = T = J = null;
      const lg = el('div', 'un-logo'); [...'UNO'].forEach((c, i) => { const x = el('span', 'un-c ' + 'ryb'[i]); x.append(pixel(c, 7)); lg.append(x); });
      C.entrada({ id: 'uno', nome: 'UNO', logo: lg, cfg, avisa: (c) => manda('mesa', c), comeca, max: MAX, falta: () => (ctx.people().length < 2 ? 'Falta gente' : ''),
        ops: [{ k: 'rounds', n: 'Rodadas', v: [1, 3, 5].map((n) => [n, String(n)]) }, { k: 'limit', n: 'Tempo', v: [20, 30, 45].map((n) => [n, n + ' s']) }, { k: 'stack', n: 'Acumular', v: [[true, '+2 e +4'], [false, 'Não']] }],
        dica: 'Jogue a mesma cor, número ou símbolo da mesa. Vai ficar com uma carta só? Avise UNO! antes de jogar, senão os outros te pegam e você compra 2.' });
    }

    function tela() {
      const r = el('div', 'un'), h = C.placa(), mesa = el('div', 'un-mesa'), gente = el('div', 'un-gente'), centro = el('div', 'un-meio'), monte = el('button', 'un-monte'), pilha = el('div', 'un-pilha'), pend = el('b', 'un-pend'), canto = el('p', 'un-canto'), acao = el('div', 'un-acao'), diz = el('p', 'un-diz'), mao = el('div', 'un-mao');
      const compra = C.bt('Comprar', '', tiraCarta), passa = C.bt('Passar', 'cinza', () => { if (!ocupado()) age('pass', { tn: T.tn }); }), pega = C.bt('Pegar', 'ruim', () => { if (T.miss) age('catch', { who: T.miss }); }), quem = el('span');
      const uno = C.bt('UNO!', 'ouro', () => { if (S.mao.length === 1) { age('uno', {}); return; } S.uno = !S.uno; som(S.uno ? 'ok' : 'anda'); pinta(); }); pega.append(quem); pega.classList.add('un-pg'); uno.classList.add('un-bu');
      monte.type = 'button'; monte.append(verso()); monte.onclick = tiraCarta; monte.setAttribute('aria-label', 'Monte: comprar'); diz.setAttribute('role', 'status'); mao.setAttribute('role', 'group'); mao.setAttribute('aria-label', 'Sua mão');
      const anel = anelDeLuz(), setas = [0, 1].map(() => { const x = el('i', 'un-seta'); x.append(pixel('>', 2)); return x; }); centro.append(anel.el, ...setas, monte, pilha, pend); mesa.append(canto, gente, centro); const bts = C.linhaBt(uno, compra, passa, pega); acao.append(diz, bts); r.append(h.el, mesa, acao, mao);
      if (U) U.olho.disconnect(); const olho = new ResizeObserver(() => arruma()); olho.observe(mao);
      U = { r, h, mesa, gente, monte, pilha, pend, canto, diz, mao, compra, passa, uno, pega, quem, anel, olho, lug: {}, cartas: [], rodada: T.r }; S.fase = 'jogo'; S.indo = null; S.uno = false; dedo(mao);
      C.janela(820); body.replaceChildren(r); body.scrollTop = 0;
    }

    // luzes que correm em volta da mesa, no sentido do jogo
    function anelDeLuz() {
      const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), l = []; let f = 0; s.setAttribute('class', 'un-anel'); s.setAttribute('viewBox', '0 0 360 184'); s.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 4; i++) { const e = document.createElementNS(NS, 'ellipse'); for (const [a, v] of [['cx', 180], ['cy', 92], ['rx', 176], ['ry', 88], ['pathLength', 176], ['stroke-dasharray', '1.6 14.4'], ['stroke-dashoffset', -4 * i]]) e.setAttribute(a, v); s.append(e); l.push(e); }
      const gira = () => l.forEach((e, i) => { e.style.opacity = [1, .55, .3, .16][(((T.dir * (f - i)) % 4) + 4) % 4]; });
      return { el: s, anda: () => { f += T.dir + 4; gira(); }, gira };
    }

    const minha = () => !!T && !T.fim && T.cur === me, ocupado = () => Date.now() - S.agiu < 1500, comprei = () => !!S.tirada && T.drew.includes(me), combina = (c) => serve(c, T) && (!comprei() || c === S.tirada);
    const nome = (id) => ctx.nameOf(id) || 'Alguém', voce = (id) => (id === me ? 'você' : nome(id));
    function dica() {
      if (comprei()) return 'Jogue a carta que comprou ou passe';
      const tem = S.mao.some(combina), n = T.pend; if (n) return tem ? 'Responda com ' + (T.pt === 'F' ? '+4' : '+2 ou +4') + ', ou compre ' + n : 'Compre ' + n + ' cartas';
      return tem ? 'Jogue ' + NOME[T.color] + (T.top[0] === 'w' ? '' : ' ou ' + (T.top[1] === 'S' ? 'pular' : T.top[1] === 'R' ? 'inverter' : DIZ[T.top[1]] || T.top[1])) : 'Nada combina: compre uma carta';
    }
    const mostra = (n, sim) => { if (n.hidden === !!sim) n.hidden = !sim; };

    function pinta() {
      if (!U || !T || T.fim) return;
      const jogo = T.order.includes(me), vez = minha(), oc = ocupado(), n = S.mao.length, tem = vez && S.mao.some(combina), txt = vez ? dica() : '';
      U.r.className = 'un t' + T.color + (vez ? ' vez' : '') + (T.dir < 0 ? ' volta' : ''); ctx.setStatus(vez ? 'sua vez!' : 'vez de ' + nome(T.cur), vez);
      const k = T.cur + txt; if (U.k !== k) { U.k = k; const x = el('span', 'un-vz'); if (vez) x.append(pixel('Sua vez', 3), el('span', '', txt)); else x.append('Vez de ', el('b', '', nome(T.cur))); U.h.onde(x); }
      lugares(); U.anel.gira();
      if (T.rounds > 1) U.canto.textContent = 'Rodada ' + T.r + ' de ' + T.rounds + (jogo ? '. Você tem ' + (T.scores[me] || 0) : '');
      mostra(U.pend, T.pend); if (T.pend) C.escreve(U.pend, '+' + T.pend, 3);
      const falta = T.miss && T.miss !== me && jogo; mostra(U.compra, vez && !comprei()); mostra(U.passa, vez && comprei()); mostra(U.uno, (tem && n === 2) || (n === 1 && T.miss === me)); mostra(U.pega, falta);
      C.escreve(U.compra, T.pend ? 'Comprar ' + T.pend : 'Comprar'); U.compra.classList.toggle('cinza', tem); U.compra.disabled = U.passa.disabled = oc; U.monte.classList.toggle('pode', vez && !oc && !comprei()); U.monte.disabled = !(vez && !comprei());
      U.uno.classList.toggle('on', S.uno); U.uno.setAttribute('aria-pressed', String(S.uno)); if (falta && U.quem.textContent !== nome(T.miss)) U.quem.textContent = nome(T.miss);
      if (!vez) fechaCores(); mostraMao(jogo); tempo();
    }

    function lugares() {   // os outros, em volta da mesa: o próximo a jogar fica à esquerda, como numa mesa de verdade
      const g = T.order, eu = g.indexOf(me), l = eu < 0 ? g : [...g.slice(eu + 1), ...g.slice(0, eu)], n = l.length, k = l.join();
      if (U.chave !== k) {
        U.chave = k; U.lug = {}; U.gente.classList.toggle('cheia', n > 6);
        U.gente.replaceChildren(...l.map((id, i) => {
          const a = (90 + (n > 1 ? Math.min(230, 60 * n) * (.5 - i / (n - 1)) : 0)) * Math.PI / 180, r = el('div', 'un-p'), ct = el('b', 'un-ct'), lq = el('span', 'un-lq'), nm = el('span', 'un-nm', nome(id)), tx = el('div', 'un-tx'), uno = el('b', 'un-tag'), pts = el('small');
          r.style.left = 50 + 41.5 * Math.cos(a) + '%'; r.style.top = 50 - 38 * Math.sin(a) + '%'; uno.append(pixel('UNO', 2)); tx.append(nm, lq, pts); r.append(tx, ct, uno); U.lug[id] = { r, ct, lq, uno, pts }; return r;
        }));
      }
      l.forEach((id) => {
        const x = U.lug[id], c = T.counts[id]; x.r.classList.toggle('vez', T.cur === id); x.r.classList.toggle('uma', c === 1); C.escreve(x.ct, String(c), 3); x.ct.setAttribute('aria-label', c + (c === 1 ? ' carta' : ' cartas'));
        const q = Math.min(c, 9); while (x.lq.childNodes.length > q) x.lq.lastChild.remove(); while (x.lq.childNodes.length < q) x.lq.append(el('i'));
        mostra(x.uno, c === 1 && T.said.includes(id)); x.pts.textContent = T.rounds > 1 ? (T.scores[id] || 0) + ' pts' : '';
      });
    }

    // ================= minha mão =================
    function mostraMao(jogo) {
      if (!jogo) { if (!U.fora) { U.fora = true; U.cartas = []; U.mao.replaceChildren(el('p', 'kz-esp', 'Você está assistindo. Entra na próxima rodada.')); } return; }
      if (U.fora) { U.fora = false; U.mao.replaceChildren(); }
      const antes = U.cartas.slice(); let prox = null;
      U.cartas = ordena(S.mao).map((c) => { const i = antes.findIndex((x) => x.c === c); if (i >= 0) return antes.splice(i, 1)[0]; const x = { c, el: el('button', 'un-m'), nova: true }; x.el.type = 'button'; x.el.append(carta(c)); x.el.setAttribute('aria-label', nomeCarta(c)); x.el.onclick = () => { if (Date.now() - (S.toque || 0) > 500) joga(x); }; return x; });
      antes.forEach((x) => x.el.remove()); for (let i = U.cartas.length - 1; i >= 0; i--) { const x = U.cartas[i]; if (x.nova) U.mao.insertBefore(x.el, prox); prox = x.el; }
      const vez = minha(), oc = ocupado(); U.cartas.forEach((x) => { const ok = vez && !oc && combina(x.c); x.el.classList.toggle('ok', ok); x.el.classList.toggle('no', vez && !ok && S.indo !== x); x.el.setAttribute('aria-disabled', String(!ok)); });
      const novas = U.cartas.filter((x) => x.nova); arruma(); novas.forEach((x, i) => { x.nova = false; x.el.style.transition = ''; const a = desliza(x.el.firstChild, U.monte, 260, i * 70); if (a) C.depois(C.carta, i * 70); });   // as cartas novas vêm do monte
    }
    // uma fila só, em leque; no celular, com muitas cartas, duas fileiras
    function arruma() {
      const L = U ? U.mao.clientWidth : 0, w = U && U.monte.firstChild.offsetWidth, n = U ? U.cartas.length : 0; if (!L || !w || !n) return;
      const cel = L < 480, f = cel && n > 8 ? 2 : 1, k = Math.ceil(n / f), g = cel ? 0 : Math.min(1.8, 9 / k); U.mao.classList.toggle('duas', f > 1);
      U.cartas.forEach((x, i) => {
        if (S.indo === x) return; const fila = Math.floor(i / k), m = fila ? n - k : k, j = i - fila * k - (m - 1) / 2, p = Math.min(w * .86, (L - w) / Math.max(1, k - 1));
        if (x.nova) x.el.style.transition = 'none';
        x.el.style.transform = 'translate(' + ((L - w) / 2 + j * p).toFixed(1) + 'px,' + (fila * w * .84 + Math.abs(j) * p * Math.abs(j * g) * Math.PI / 360).toFixed(1) + 'px) rotate(' + (j * g).toFixed(2) + 'deg)';
      });
    }
    function dedo(mao) {   // na tela de toque, o dedo corre pela mão, a carta embaixo dele levanta e soltar joga
      let desce = false, alvo = null; const sobe = (x) => { if (alvo === x) return; if (alvo) alvo.el.classList.remove('sobe'); alvo = x; if (x) x.el.classList.add('sobe'); };
      const acha = (e) => { const n = document.elementFromPoint(e.clientX, e.clientY), b = n && n.closest('.un-m'); return (b && U && U.cartas.find((x) => x.el === b)) || null; };
      mao.onpointerdown = (e) => { if (e.pointerType !== 'mouse') { desce = true; sobe(acha(e)); } }; mao.onpointermove = (e) => { if (desce) sobe(acha(e)); }; mao.onpointercancel = () => { desce = false; sobe(null); };
      mao.onpointerup = () => { if (!desce) return; desce = false; S.toque = Date.now(); const x = alvo; sobe(null); if (x) joga(x); };
    }

    // ================= minhas jogadas =================
    function age(a, d) { S.agiu = Date.now(); mestre(a, d); pinta(); C.depois(() => { if (S.indo && !ocupado()) S.indo = null; pinta(); }, 1600); }   // se o mestre recusou, a carta volta para a mão e os botões também
    function tiraCarta() { if (minha() && !ocupado() && !comprei()) age('draw', { tn: T.tn }); }
    function joga(x) {
      if (!minha() || ocupado() || S.indo) return;
      if (!combina(x.c)) { som('erro'); x.el.classList.remove('treme'); void x.el.offsetWidth; x.el.classList.add('treme'); U.diz.textContent = 'Essa não dá. ' + dica(); return; }
      if (x.c[0] === 'w' && S.mao.length > 1) { escolheCor(x); return; }
      envia(x, x.c[0] === 'w' ? T.color : '');
    }
    function envia(x, color) {
      const uno = S.uno, a = U.pilha.getBoundingClientRect(), b = U.mao.getBoundingClientRect(); fechaCores(); S.uno = false; S.indo = x; x.el.style.zIndex = 5; x.el.style.transform = 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)';   // já vai saindo, sem esperar a resposta
      age('play', { tn: T.tn, card: x.c, color, uno });
    }
    function escolheCor(x) {
      fechaCores(); const cx = U.cores = el('div', 'un-cores'), l = el('div', 'un-cs'), volta = C.bt('Voltar', 'q', fechaCores), resto = S.mao.slice(); resto.splice(resto.indexOf(x.c), 1);
      const n = (k) => resto.filter((c) => c[0] === k).length, mais = [...'rygb'].reduce((a, k) => (n(k) > n(a) ? k : a));
      for (const k of 'rygb') { const b = el('button', 'un-cor ' + k + (k === mais && n(k) ? ' mais' : '')); b.type = 'button'; b.setAttribute('aria-label', NOME[k] + ', ' + n(k) + ' na mão'); b.append(icone(FORMA[k], 3), pixel(NOME[k], 2), el('small', '', n(k) ? n(k) + ' na mão' : 'nenhuma')); b.onclick = () => envia(x, k); l.append(b); }
      cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-label', 'Escolha a cor'); cx.onclick = (e) => { if (e.target === cx) fechaCores(); }; cx.append(pixel('Qual cor?', 3), l, volta); U.mesa.append(cx); if (!C.dedo) (l.querySelector('.mais') || l.firstChild).focus({ preventScroll: true });
    }
    function fechaCores() { if (U && U.cores) { U.cores.remove(); U.cores = null; } }
    const tecla = (e) => {   // ← → passam pelas cartas que dá para jogar, Enter joga
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !U || !U.cartas.length || U.cores || C.minimizado() || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      const boas = U.cartas.filter((x) => x.el.classList.contains('ok')), l = boas.length ? boas : U.cartas, i = l.findIndex((x) => x.el === document.activeElement); e.preventDefault(); l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length].el.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', tecla); C.aoFim(() => { document.removeEventListener('keydown', tecla); if (U) U.olho.disconnect(); });

    // ================= o que acontece na mesa =================
    const centroDe = (n) => { const a = n.getBoundingClientRect(); return [a.left + a.width / 2, a.top + a.height / 2, a.width]; }, parado = () => C.calmo || C.minimizado() || document.hidden;
    function desliza(x, de, ms, delay) {   // x aparece vindo de outro lugar da tela
      if (parado() || !x.animate || !de) return null; const a = centroDe(de), b = centroDe(x); if (!a[2] || !b[2]) return null;
      return x.animate([{ translate: a[0] - b[0] + 'px ' + (a[1] - b[1]) + 'px', scale: a[2] > b[2] * 1.3 ? .45 : a[2] / b[2] }, { translate: '0 0', scale: 1 }], { duration: ms, delay: delay || 0, easing: SUAVE, fill: 'backwards' });
    }
    function poe(c, de, forte) {   // carta que chega na mesa; ficam à vista as últimas
      const x = carta(c, T.color); x.style.setProperty('--g', ((T.tn * 37) % 19) - 9 + 'deg'); x.dataset.c = c; U.pilha.append(x); while (U.pilha.childNodes.length > 4) U.pilha.firstChild.remove(); desliza(x, de, 240); if (forte) C.carta(true);
    }
    function doMonte(id, n) {   // cartas viradas indo do monte até alguém
      const p = U.lug[id]; if (!p || parado() || !p.r.animate) return;
      for (let i = 0; i < Math.min(n, 5); i++) C.depois(() => {
        if (!U || !p.r.isConnected) return; const v = verso(), a = centroDe(U.monte), b = centroDe(p.r); v.classList.add('un-voa'); U.monte.append(v); C.carta();
        v.animate([{ translate: '0 0', scale: 1 }, { translate: b[0] - a[0] + 'px ' + (b[1] - a[1]) + 'px', scale: .3 }], { duration: 300, easing: SUAVE }).onfinish = () => v.remove();
      }, i * 90);
    }
    function balao(id, t, cls) {   // aviso curto em cima de quem levou
      const onde = id === me ? U.mao : U.lug[id] && U.lug[id].r; if (!onde) return; onde.querySelectorAll('.un-bal').forEach((x) => x.remove());
      const b = el('b', 'un-bal ' + (cls || '')); b.setAttribute('aria-hidden', 'true'); b.append(pixel(t, id === me || t.length < 5 ? 3 : 2)); onde.append(b); C.depois(() => b.remove(), 1500);
    }
    function conta(e) {   // um acontecimento: a frase, o som e o aviso
      const [t, w, x, y] = e, id = String(w || ''), q = nome(id), eu = id === me, n = num(x, 200);
      if (t === 'p' && CARTA.test(x)) return q + ' jogou ' + nomeCarta(x) + (x[0] === 'w' && COR.test(y) ? ' e escolheu ' + NOME[y] : '') + (x[1] === 'R' ? ' e inverteu a ordem' : '');
      if (t === 'd') { doMonte(id, n); if (n > 1) { balao(id, '+' + n, 'ruim'); if (eu) som('erro'); } return q + ' comprou ' + n + (n === 1 ? ' carta' : ' cartas'); }
      if (t === 's') { if (!U.levou) { balao(id, eu ? 'Perdeu a vez' : 'Sem vez', 'ruim'); if (eu) som('erro'); } return U.levou ? '' : q + ' perdeu a vez'; }
      if (t === 'u') { balao(id, 'UNO!'); som(eu ? 'certo' : 'outro'); return q + ' avisou UNO!'; }
      if (t === 'c') { const p = String(x || ''); balao(p, '+2', 'ruim'); doMonte(p, 2); som('pega'); return q + ' pegou ' + voce(p) + ' sem avisar UNO: +2 cartas'; }
      if (t === 't') { balao(id, 'Tempo!', 'ruim'); return eu ? 'Seu tempo acabou' : 'Acabou o tempo de ' + q; }
      return { l: q + ' saiu do jogo', pa: q + ' passou a vez', rs: 'O monte acabou: as cartas da mesa voltaram para ele' }[t] || '';
    }

    function mesaChegou(d, velha) {
      if (!Number.isInteger(d.seq) || d.seq < S.ult || !Array.isArray(d.order) || !CARTA.test(d.top)) return;
      const ev = d.seq > S.ult && Array.isArray(d.ev) ? d.ev.slice(0, 30).filter((e) => Array.isArray(e) && typeof e[0] === 'string') : []; S.ult = d.seq; espero(0);
      T = { r: num(d.r), rounds: num(d.rounds) || 1, tn: num(d.tn), order: ids(d.order).slice(0, MAX), counts: {}, cur: String(d.cur || ''), dir: d.dir === -1 ? -1 : 1, top: d.top, color: COR.test(d.color) ? d.color : 'r', pend: num(d.pend, 200), pt: d.pt === 'F' ? 'F' : 'D', fim: d.phase === 'end',
        miss: d.miss ? String(d.miss) : null, said: ids(d.said), drew: ids(d.drew), stack: !!d.stack, lim: num(d.lim, 120) || 30, scores: limpos(d.scores), win: d.win ? String(d.win) : '', gains: limpos(d.gains), sobras: {} };
      T.order.forEach((id) => { T.counts[id] = num(d.counts && d.counts[id], 200); if (T.fim && d.reveal) T.sobras[id] = cartas(d.reveal[id]); });
      S.ate = Date.now() + (T.fim ? (T.r < T.rounds ? 9 : 6) : Math.min(T.lim, Math.max(0, (Number(d.rest) || 0) - velha / 1000))) * 1000; S.agiu = 0;
      if (T.fim) { if (S.fase !== 'jogo' || !U || !U.fim) resultado(ev.length > 0); return; }
      const nova = !U || S.fase !== 'jogo' || U.rodada !== T.r || U.fim; if (nova) tela();
      const jogou = ev.find((e) => e[0] === 'p'), eu = jogou && jogou[1] === me, topo = U.pilha.lastChild; let de = nova && ev.length ? U.monte : jogou && !eu ? (U.lug[jogou[1]] || {}).r : null;
      if (eu) {   // a minha carta sai da mão agora, sem esperar a mão nova chegar
        const x = S.indo && S.indo.c === T.top ? S.indo : U.cartas.find((y) => y.c === T.top); if (x) { de = x.el.firstChild; const i = S.mao.indexOf(x.c); if (i >= 0) S.mao.splice(i, 1); }
        if (jogou || !topo || topo.dataset.c !== T.top) poe(T.top, de, true); if (x) { U.cartas.splice(U.cartas.indexOf(x), 1); x.el.remove(); }
      } else if (jogou || !topo || topo.dataset.c !== T.top) poe(T.top, de, !!jogou);
      S.indo = null; pinta(); U.levou = ev.some((e) => e[0] === 'd' && num(e[2]) > 1);
      if (nova && ev.length) T.order.forEach((id, i) => C.depois(() => { if (U) doMonte(id, 2); }, i * 60));
      const frases = ev.map(conta).filter(Boolean); if (frases.length) U.diz.textContent = frases.slice(-2).join('. '); else if (nova) U.diz.textContent = '';
      if (minha() && S.tocou !== T.tn && !comprei()) { S.tocou = T.tn; C.depois(() => som('vez'), 160); }
    }

    function resultado(soando) {   // fim da rodada: quem ganhou, e as cartas que sobraram com os outros
      const w = T.win, r = el('div', 'un-fim'), tit = el('div', 'un-gan'), l = el('div', 'un-sob'), h = C.placa(), ga = T.gains[w] || 0; if (U) U.olho.disconnect();
      tit.append(icone('coroa', 4), el('b', '', w === me ? 'Você venceu a rodada!' : nome(w) + ' venceu a rodada')); const p = el('span'); C.escreve(p, '+' + ga, 4); p.setAttribute('aria-label', 'mais ' + ga + ' pontos'); tit.append(p);
      T.order.filter((id) => id !== w).sort((a, b) => soma(T.sobras[a] || []) - soma(T.sobras[b] || [])).forEach((id) => { const x = el('div', id === me ? 'eu' : ''), cs = el('div'), v = el('b'); ordena(T.sobras[id] || []).forEach((c) => cs.append(carta(c))); C.escreve(v, String(soma(T.sobras[id] || []))); x.append(el('span', '', nome(id)), cs, v); l.append(x); });
      r.append(h.el, tit, l); h.onde(T.r < T.rounds ? 'Próxima rodada em' : 'Resultado em'); U = { fim: true, r, h, olho: { disconnect() {} }, cartas: [], rodada: T.r }; S.fase = 'jogo'; S.indo = null; S.mao = []; S.tirada = null; C.janela(620); body.replaceChildren(r); body.scrollTop = 0; ctx.setStatus('fim da rodada'); tempo(); if (soando) som(w === me ? 'certo' : 'para');
    }
    function tempo() { if (U && T) U.h.tempo(Math.max(0, (S.ate - Date.now()) / 1000), T.fim ? (T.r < T.rounds ? 9 : 6) : T.lim, minha()); }

    async function maoChegou(d) {
      if (d.to !== me || !Number.isInteger(d.v) || d.v <= S.v) return; let p = { h: d.h, d: d.d };
      if (typeof d.ct === 'string') try { p = JSON.parse(new TextDecoder().decode(await SUBTLE.decrypt({ name: 'AES-GCM', iv: unb64(d.iv), additionalData: enc(me + ':' + d.v) }, await chaveCom(String(d.mk)), unb64(d.ct)))); } catch (e) { return; }
      minhaMao(p, d.v);
    }
    function minhaMao(p, v) {
      if (v <= S.v || !p || !Array.isArray(p.h)) return;
      S.v = v; S.mao = cartas(p.h); S.tirada = typeof p.d === 'string' && CARTA.test(p.d) ? p.d : null; if (S.mao.length !== 2) S.uno = false; if (U && !U.fim) pinta();
    }

    const num = (v, max) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max || 1e6, Math.round(Number(v)))) : 0), ids = (v) => (Array.isArray(v) ? v.slice(0, 20).map(String) : []), cartas = (v) => (Array.isArray(v) ? v.filter((c) => typeof c === 'string' && CARTA.test(c)).slice(0, 120) : []);
    function trata(de, a, d, velha = 0) {   // velha: há quantos ms a mensagem saiu, se chegou atrasada
      if (ctx.isMaster) doMestre(de, a, d);
      if (de !== ctx.master) return;
      if (a === 'mesa') { if (S.fase !== 'entrada') entrada(); espero(0); C.recebe(d); } else if (a === 'st') mesaChegou(d, velha); else if (a === 'hand') maoChegou(d);
      else if (a === 'final' && S.fase !== 'fim') { S.fase = 'fim'; if (U) U.olho.disconnect(); U = T = null; S.mao = []; espero(0); C.podio(limpos(d.scores), { nome: '🃏 UNO', denovo: entrada }); }
    }

    // ================= mestre =================
    const regra = () => ({ top: J.top, color: J.color, pend: J.pend, pt: J.pt, stack: J.cfg.stack });
    function comeca() {
      const g = ctx.shuffle(ctx.people().slice(0, MAX)), scores = {}; if (g.length < 2) return; g.forEach((id) => { scores[id] = 0; });
      J = { cfg: Object.assign({}, cfg), roda: g, scores, r: 0, tn: 0, sumiu: {}, ev: [], sujas: new Set() }; rodada();
    }
    function rodada() {
      const aqui = ctx.people(), g = J.roda.filter((id) => aqui.includes(id)); aqui.forEach((id) => { if (!g.includes(id)) g.push(id); });   // quem saiu fica de fora; quem chegou entra no fim da roda
      J.roda = g.slice(0, MAX); if (J.roda.length < 2) { acaba(); return; }
      J.r++; J.order = J.roda.slice(); J.deck = ctx.shuffle(baralho()); J.lixo = []; J.maos = {}; J.tirada = {};
      J.order.forEach((id) => { if (!(id in J.scores)) J.scores[id] = 0; J.maos[id] = J.deck.splice(0, NA_MAO); J.sujas.add(id); });
      J.top = J.deck.splice(J.deck.findIndex((c) => /[0-9]/.test(c[1])), 1)[0]; J.lixo.push(J.top); J.color = J.top[0];   // a mesa começa com um número
      J.dir = 1; J.pend = 0; J.pt = J.miss = J.win = J.gains = null; J.said = new Set(); J.cur = J.order[(J.r - 1) % J.order.length]; J.fase = 'play'; J.ev.push(['n', J.r]); vez(); publica();
    }
    function vez() { J.tn++; J.lim = (J.sumiu[J.cur] || 0) >= 2 ? 8 : J.cfg.limit; J.ate = Date.now() + J.lim * 1000; }   // quem sumiu ganha só 8 s
    function passa(k) { const n = J.order.length; J.cur = J.order[(((J.order.indexOf(J.cur) + J.dir * k) % n) + n) % n]; }
    function tira(id, n) {
      const veio = [];
      while (n-- > 0) {
        if (!J.deck.length) { const t = J.lixo.pop(); if (!J.lixo.length) { J.lixo.push(t); break; } J.deck = ctx.shuffle(J.lixo); J.lixo = [t]; J.ev.push(['rs']); }
        veio.push(J.deck.pop());
      }
      J.maos[id].push(...veio); if (J.maos[id].length > 1) J.said.delete(id); J.sujas.add(id); return veio;
    }
    function estado(ev) {
      const counts = {}; J.order.forEach((id) => { counts[id] = J.maos[id].length; });
      return { seq: M.seq, r: J.r, rounds: J.cfg.rounds, tn: J.tn, order: J.order, counts, cur: J.cur, dir: J.dir, top: J.top, color: J.color, pend: J.pend, pt: J.pt, deck: J.deck.length, phase: J.fase, miss: J.miss, said: [...J.said], stack: J.cfg.stack, lim: J.lim,
        rest: Math.max(0, Math.round((J.ate - Date.now()) / 100) / 10), drew: Object.keys(J.tirada).filter((id) => J.tirada[id]), scores: J.scores, win: J.win, gains: J.gains, ev, reveal: J.fase === 'end' ? J.maos : undefined };
    }
    function publica() { M.seq++; const ev = J.ev; J.ev = []; todos('st', estado(ev)); J.sujas.forEach(mandaMao); J.sujas.clear(); }
    async function mandaMao(id) {
      const jogo = J; if (!J || !J.maos || !J.maos[id]) return; const v = M.v[id] = (M.v[id] || 0) + 1, p = { h: J.maos[id].slice(), d: J.tirada[id] || null };
      if (id === me) { minhaMao(p, v); return; }
      const pk = M.chaves[id]; if (pk === undefined) return;   // ainda não mandou a chave: a mão vai quando ela chegar
      const k = await chaves; if (J !== jogo) return;
      if (k && typeof pk === 'string') try {
        const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await SUBTLE.encrypt({ name: 'AES-GCM', iv, additionalData: enc(id + ':' + v) }, await chaveCom(pk), enc(JSON.stringify(p)));
        manda('hand', { to: id, v, mk: k.pub, iv: b64(iv), ct: b64(ct) }); return;
      } catch (e) {}
      manda('hand', { to: id, v, h: p.h, d: p.d });
    }
    function doMestre(de, a, d) {
      if (a === 'oi') { reenvia(); return; }
      if (a === 'pk') { M.chaves[de] = typeof d.k === 'string' && d.k.length < 200 ? d.k : null; mandaMao(de); return; }
      if (!J || J.fase !== 'play' || !J.maos[de]) return;
      if (a === 'uno') { if (J.miss === de) { J.miss = null; J.said.add(de); J.ev.push(['u', de]); publica(); } return; }
      if (a === 'catch') { const q = String(d.who || ''); if (J.miss === q && q !== de) { J.miss = null; tira(q, 2); J.ev.push(['c', de, q]); publica(); } return; }
      if (d.tn !== J.tn || de !== J.cur || !/^(play|draw|pass)$/.test(a)) return;
      J.sumiu[de] = 0;
      if (a === 'play') jogada(de, String(d.card || ''), String(d.color || ''), !!d.uno); else if (a === 'draw') compra(de, false);
      else if (J.tirada[de]) { J.tirada[de] = null; J.sujas.add(de); J.ev.push(['pa', de]); passa(1); vez(); publica(); }
    }
    function jogada(de, c, cor, uno) {
      const h = J.maos[de], i = h.indexOf(c), v = c[1]; if (i < 0 || !serve(c, regra()) || (J.tirada[de] && c !== J.tirada[de]) || (c[0] === 'w' && !COR.test(cor))) return;   // depois de comprar, só a carta comprada
      h.splice(i, 1); J.sujas.add(de); J.tirada[de] = null; J.miss = null; J.lixo.push(c); J.top = c; J.color = c[0] === 'w' ? cor : c[0]; J.ev.push(['p', de, c, c[0] === 'w' ? cor : '']);
      if (h.length !== 1) J.said.delete(de); else if (uno) { J.said.add(de); J.ev.push(['u', de]); } else J.miss = de;
      if (!h.length) { ganha(de); return; }
      if (v === 'R') { J.dir *= -1; passa(J.order.length === 2 ? 2 : 1); }   // com 2 pessoas, inverter é igual a pular
      else if (v === 'S') { passa(1); J.ev.push(['s', J.cur]); passa(1); } else if (v === 'D' || v === 'F') {
        const n = v === 'D' ? 2 : 4; passa(1); if (J.cfg.stack) { J.pend += n; J.pt = v; } else { J.ev.push(['d', J.cur, tira(J.cur, n).length], ['s', J.cur]); passa(1); }
      } else passa(1);
      vez(); publica();
    }
    function compra(de, sozinho) {
      if (J.tirada[de]) return; J.miss = null;
      if (J.pend > 0) { J.ev.push(['d', de, tira(de, J.pend).length], ['s', de]); J.pend = 0; J.pt = null; } else {
        const c = tira(de, 1)[0]; J.ev.push(['d', de, c ? 1 : 0]);
        if (c && !sozinho && serve(c, regra())) { J.tirada[de] = c; J.tn++; J.ate = Math.max(J.ate, Date.now() + 10000); publica(); return; }   // deu para jogar: a pessoa escolhe entre jogar e passar
      }
      passa(1); vez(); publica();
    }
    function ganha(id) {
      const pts = J.order.reduce((a, x) => a + (x === id ? 0 : soma(J.maos[x])), 0), jogo = J; J.scores[id] = (J.scores[id] || 0) + pts; J.win = id; J.gains = { [id]: pts }; J.fase = 'end'; J.miss = null; J.pend = 0; J.ev.push(['w', id, pts]);
      C.depois(() => { if (J === jogo) (J.r < J.cfg.rounds ? rodada : acaba)(); }, J.r < J.cfg.rounds ? 9000 : 6000); publica();
    }
    function acaba() { J.fase = 'final'; todos('final', { scores: J.scores }); }
    function sai(id) {
      J.ev.push(['l', id]); if (J.cur === id) { passa(1); vez(); } J.deck.unshift(...J.maos[id]); delete J.maos[id]; delete J.tirada[id]; J.said.delete(id); if (J.miss === id) J.miss = null;
      J.order.splice(J.order.indexOf(id), 1); if (J.order.length === 1) ganha(J.order[0]); else if (!J.order.length) acaba();
    }
    function relogio() {   // o tempo de cada jogada, e quem saiu da sala
      if (!J || J.fase !== 'play') return; const aqui = ctx.people(), foi = J.order.filter((id) => !aqui.includes(id));
      if (foi.length) { foi.forEach((id) => { if (J.fase === 'play') sai(id); }); if (J.fase === 'play') publica(); return; }
      if (Date.now() < J.ate) return; const q = J.cur; J.sumiu[q] = (J.sumiu[q] || 0) + 1; J.ev.push(['t', q]);
      if (J.tirada[q]) { J.tirada[q] = null; J.sujas.add(q); passa(1); vez(); publica(); } else compra(q, true);   // compra, ou leva o acumulado, e passa a vez
    }
    function reenvia() { if (C.avisa() || !J) return; if (J.fase === 'final') manda('final', { scores: J.scores }); else if (J.order) manda('st', estado([])); }

    C.cada(() => { if (ctx.isMaster) relogio(); tempo(); }, 250);
    if (!C.calmo) C.cada(() => { if (U && U.anel && T && !C.minimizado() && !document.hidden) U.anel.anda(); }, 150);
    if (!ctx.isMaster) C.cada(() => {   // a mão não bate com a contagem da mesa: pede de novo
      if (!T || T.fim || !T.order.includes(me) || T.counts[me] === S.mao.length) S.ruim = 0; else if (++S.ruim > 1) { S.ruim = 0; mandaChave(); }
    }, 2500);

    ctx.state = { chega, reenvia, fim: C.desliga };
    entrada(); if (!ctx.isMaster) { mestre('oi', {}); mandaChave(); espero(1500); }
  }

  window.CZJogoUno = { start, onMsg: (ctx, de, a, d) => ctx.state.chega(de, a, d), resync: (ctx) => ctx.state.reenvia(), destroy: (ctx) => ctx.state.fim() };
})();
