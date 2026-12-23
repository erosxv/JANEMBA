// Xadrez do CallZinha: duas pessoas da sala jogam, o resto assiste. Dá para jogar contra o computador também.
// Só é baixado quando alguém abre o jogo, e sai da memória quando fecha (veja "solta" em jogos.js).
// O mestre (quem abriu) guarda a partida, confere cada lance e cuida do relógio; os outros recebem a lista de lances e remontam o tabuleiro.
// Mensagens: oi, cad, lance, desiste, empate, recusa, nova (para o mestre) e st (estado, do mestre para todos)
(function () {
  'use strict';

  // ================= motor: regras do jogo =================
  // Tabuleiro 0x88: casa = linha * 16 + coluna (linha 0 = fileira 1). Brancas positivas, pretas negativas.
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const PULO = [-33, -31, -18, -14, 14, 18, 31, 33], RETO = [-16, -1, 1, 16], DIAG = [-17, -15, 15, 17], TODOS = RETO.concat(DIAG);
  const LETRA = { p: P, n: N, b: B, r: R, q: Q, k: K }, NOTA = ['', '', 'C', 'B', 'T', 'D', 'R'];
  const nome = (s) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const casa = (t) => (t.charCodeAt(1) - 49) * 16 + t.charCodeAt(0) - 97;

  function deFen(fen) {
    const [tab, vez, roque, ep, meio] = fen.split(' ');
    const p = { b: new Int8Array(128), t: vez === 'w' ? 1 : -1, c: 0, e: -1, h: +meio || 0, k: [0, 0], u: [] };
    let r = 7, f = 0;
    for (const ch of tab) {
      if (ch === '/') { r--; f = 0; } else if (ch > '0' && ch < '9') f += +ch;
      else { const l = ch.toLowerCase(), s = r * 16 + f++; p.b[s] = l === ch ? -LETRA[l] : LETRA[l]; if (l === 'k') p.k[l === ch ? 1 : 0] = s; }
    }
    'KQkq'.split('').forEach((c, i) => { if (roque.includes(c)) p.c |= 1 << i; });
    if (ep && ep !== '-') p.e = casa(ep);
    return p;
  }
  const inicio = () => deFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

  function atacada(p, s, lado) {   // a casa s está atacada pelo lado (1 = brancas)?
    const b = p.b;
    for (let d = 15; d < 18; d += 2) { const o = s - d * lado; if (!(o & 0x88) && b[o] === P * lado) return true; }
    for (let i = 0; i < 8; i++) { const o = s + PULO[i]; if (!(o & 0x88) && b[o] === N * lado) return true; }
    for (let i = 0; i < 8; i++) {
      const d = TODOS[i]; let o = s + d, perto = true;
      while (!(o & 0x88)) {
        const x = b[o] * lado;
        if (x) { if (x === Q || (perto && x === K) || x === (i < 4 ? R : B)) return true; break; }
        o += d; perto = false;
      }
    }
    return false;
  }
  const xeque = (p, lado) => atacada(p, p.k[lado > 0 ? 0 : 1], -lado);

  // lance = de | para << 7 | promoção << 14
  const de = (m) => m & 127, para = (m) => (m >> 7) & 127, promo = (m) => m >> 14;
  const mk = (a, z, pr) => a | z << 7 | (pr || 0) << 14;
  const txt = (m) => nome(de(m)) + nome(para(m)) + (promo(m) ? ' nbrq'[promo(m) - 1] : '');

  // Os lances saem num espaço fixo: criar uma lista por posição, com o computador pensando, inflaria a memória em uns 30 MB.
  const L = new Int32Array(8192); let topo = 0;
  function peao(n, a, z, t) {
    if (z >> 4 !== (t > 0 ? 7 : 0)) { L[n++] = mk(a, z, 0); return n; }
    L[n++] = mk(a, z, Q); L[n++] = mk(a, z, N); L[n++] = mk(a, z, R); L[n++] = mk(a, z, B);
    return n;
  }
  function gera(p, soCaptura) {   // escreve de L[topo] em diante e devolve onde parou
    const b = p.b, t = p.t; let n = topo;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const x = b[s] * t; if (x <= 0) continue;
      if (x === P) {
        const z = s + 16 * t;
        if (!b[z] && (!soCaptura || z >> 4 === (t > 0 ? 7 : 0))) { n = peao(n, s, z, t); if (!soCaptura && s >> 4 === (t > 0 ? 1 : 6) && !b[z + 16 * t]) L[n++] = mk(s, z + 16 * t, 0); }
        for (let d = 15; d < 18; d += 2) { const c = s + d * t; if (!(c & 0x88) && (b[c] * t < 0 || c === p.e)) n = peao(n, s, c, t); }
        continue;
      }
      const ds = x === N ? PULO : x === B ? DIAG : x === R ? RETO : TODOS;
      for (let i = 0; i < ds.length; i++) {
        let z = s + ds[i];
        while (!(z & 0x88)) {
          const y = b[z] * t;
          if (y > 0) break;
          if (y < 0 || !soCaptura) L[n++] = mk(s, z, 0);
          if (y < 0 || x === N || x === K) break;
          z += ds[i];
        }
      }
      if (x === K && !soCaptura) {
        const cor = t > 0 ? 0 : 2;
        if (p.c >> cor & 1 && !b[s + 1] && !b[s + 2] && !atacada(p, s, -t) && !atacada(p, s + 1, -t)) L[n++] = mk(s, s + 2, 0);
        if (p.c >> cor & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !atacada(p, s, -t) && !atacada(p, s - 1, -t)) L[n++] = mk(s, s - 2, 0);
      }
    }
    return n;
  }
  const ROQUE = { 4: 3, 7: 1, 0: 2, 116: 12, 119: 4, 112: 8 };   // mexeu (ou perdeu a torre) nessa casa: perde esses roques
  function faz(p, m) {   // devolve false (e desfaz) se deixar o próprio rei em xeque
    const b = p.b, t = p.t, a = de(m), z = para(m), x = b[a], cap = b[z];
    p.u.push(m, x, cap, p.c, p.e, p.h);
    b[z] = promo(m) ? promo(m) * t : x; b[a] = 0;
    if (x === P * t && z === p.e) b[z - 16 * t] = 0;
    if (x === K * t) {
      p.k[t > 0 ? 0 : 1] = z;
      if (z - a === 2) { b[a + 1] = b[a + 3]; b[a + 3] = 0; } else if (a - z === 2) { b[a - 1] = b[a - 4]; b[a - 4] = 0; }
    }
    p.c &= ~((ROQUE[a] || 0) | (ROQUE[z] || 0));
    p.e = x === P * t && Math.abs(z - a) === 32 ? (a + z) / 2 : -1;
    p.h = cap || x === P * t ? 0 : p.h + 1;
    p.t = -t;
    if (xeque(p, t)) { desfaz(p); return false; }
    return true;
  }
  function desfaz(p) {
    const u = p.u, h = u.pop(), e = u.pop(), c = u.pop(), cap = u.pop(), x = u.pop(), m = u.pop(), b = p.b, t = p.t = -p.t, a = de(m), z = para(m);
    b[a] = x; b[z] = cap; p.c = c; p.e = e; p.h = h;
    if (x === P * t && z === e) b[z - 16 * t] = -P * t;
    if (x === K * t) {
      p.k[t > 0 ? 0 : 1] = a;
      if (z - a === 2) { b[a + 3] = b[a + 1]; b[a + 1] = 0; } else if (a - z === 2) { b[a - 4] = b[a - 1]; b[a - 1] = 0; }
    }
  }
  const legais = (p) => Array.from(L.subarray(topo, gera(p, false))).filter((m) => faz(p, m) && (desfaz(p), true));
  // posição para contar repetição: a casa de en passant só conta se der mesmo para capturar
  function chave(p) {
    const ep = p.e >= 0 && legais(p).some((m) => para(m) === p.e && Math.abs(p.b[de(m)]) === P);
    return p.b.join('') + p.t + '/' + p.c + '/' + (ep ? p.e : '');
  }
  function semMaterial(p) {   // ninguém mais consegue dar mate
    let leve = 0; const bispos = new Set(); let cav = 0;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) continue;
      const x = Math.abs(p.b[s]);
      if (x === P || x === R || x === Q) return false;
      if (x === N) { cav++; leve++; }
      if (x === B) { bispos.add(((s >> 4) + s) & 1); leve++; }
    }
    return leve < 2 || (!cav && bispos.size === 1);
  }
  const soRei = (p, lado) => !p.b.some((x) => x * lado > 0 && x * lado !== K);
  function nota(p, m, ls) {   // notação em português: C = cavalo, T = torre, D = dama, R = rei
    const a = de(m), z = para(m), x = Math.abs(p.b[a]);
    let s;
    if (x === K && Math.abs(z - a) === 2) s = z > a ? 'O-O' : 'O-O-O';
    else {
      const cap = p.b[z] || (x === P && z === p.e);
      if (x === P) s = cap ? nome(a)[0] : '';
      else {
        s = NOTA[x];
        const ig = ls.filter((o) => para(o) === z && de(o) !== a && Math.abs(p.b[de(o)]) === x);
        if (ig.length) s += ig.every((o) => (de(o) & 7) !== (a & 7)) ? nome(a)[0] : ig.every((o) => de(o) >> 4 !== a >> 4) ? nome(a)[1] : nome(a);
      }
      s += (cap ? 'x' : '') + nome(z) + (promo(m) ? '=' + NOTA[promo(m)] : '');
    }
    faz(p, m);
    if (xeque(p, p.t)) s += legais(p).length ? '+' : '#';
    desfaz(p);
    return s;
  }

  // ================= computador =================
  const VALOR = [0, 100, 320, 330, 500, 900, 0];
  // bônus por casa, do ponto de vista das brancas, fileira 8 em cima
  const CASAS = [null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 12,12,22,32,32,22,12,12, 6,6,12,27,27,12,6,6, 0,0,2,24,24,2,0,0, 5,-4,-8,2,2,-8,-4,5, 5,10,10,-22,-22,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-38,-28,-28,-28,-28,-38,-50, -38,-18,0,2,2,0,-18,-38, -28,2,12,16,16,12,2,-28, -28,5,16,21,21,16,5,-28, -28,2,16,20,20,16,2,-28, -28,5,12,14,14,12,5,-28, -38,-18,0,5,5,0,-18,-38, -50,-36,-28,-28,-28,-28,-36,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,6,10,10,6,0,-10, -10,6,6,10,10,6,6,-10, -10,0,11,11,11,11,0,-10, -10,10,10,10,10,10,10,-10, -10,7,0,0,0,0,7,-10, -20,-10,-12,-10,-10,-12,-10,-20],
    [0,0,0,2,2,0,0,0, 6,11,11,11,11,11,11,6, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,2,6,6,3,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-4,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 18,18,-4,-6,-6,-4,18,18, 18,28,12,-4,0,8,30,18]];
  const REI_FINAL = (s) => 30 - 12 * (Math.abs((s & 7) - 3.5) + Math.abs((s >> 4) - 3.5));
  function valor(p) {   // vantagem de quem joga agora, em centésimos de peão
    let v = 0, peso = 0; const b = p.b;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const x = b[s]; if (!x) continue;
      const a = x > 0 ? x : -x, i = x > 0 ? (7 - (s >> 4)) * 8 + (s & 7) : (s >> 4) * 8 + (s & 7);
      if (a === K) continue;
      if (a !== P) peso += VALOR[a];
      v += x > 0 ? VALOR[a] + CASAS[a][i] : -VALOR[a] - CASAS[a][i];
    }
    const w = p.k[0], k = p.k[1];
    v += peso < 2600 ? REI_FINAL(w) - REI_FINAL(k) : CASAS[K][(7 - (w >> 4)) * 8 + (w & 7)] - CASAS[K][(k >> 4) * 8 + (k & 7)];
    return v * p.t | 0;
  }
  const MATE = 100000, TETO = 1000000;
  let nos = 0, limite = 0;
  // O que olhar primeiro: peça cara capturada por peça barata, promoção e depois quem melhora de casa
  function peso(p, m) {
    const x = Math.abs(p.b[de(m)]), c = Math.abs(p.b[para(m)]), pr = promo(m);
    if (c || pr) return (c ? 5 * VALOR[c] - (VALOR[x] >> 1) + 500 : 0) + (VALOR[pr] >> 1);
    const v = p.t > 0 ? 7 : 0, t = CASAS[x];
    return 120 + t[((para(m) >> 4) ^ v) * 8 + (para(m) & 7)] - t[((de(m) >> 4) ^ v) * 8 + (de(m) & 7)];
  }
  function lista(p, soCaptura) { const n = gera(p, soCaptura); for (let i = topo; i < n; i++) L[i] |= peso(p, L[i]) << 17; return n; }
  function proximo(i, n) {   // traz o melhor dos que faltam para a vez
    let k = i; for (let j = i + 1; j < n; j++) if (L[j] > L[k]) k = j;
    const m = L[k]; L[k] = L[i]; L[i] = m; return m & 0x1ffff;
  }
  function trocas(p, a, b) {   // segue só as capturas, para não parar no meio de uma troca de peças
    if (!(++nos & 511) && performance.now() > limite) throw 0;
    const v = valor(p); if (v >= b) return v; if (v > a) a = v;
    const i0 = topo, n = topo = lista(p, true);
    for (let i = i0; i < n; i++) { if (!faz(p, proximo(i, n))) continue; const x = 0 - trocas(p, 0 - b, 0 - a); desfaz(p); if (x > a) a = x; if (a >= b) break; }
    topo = i0; return a;
  }
  function busca(p, prof, a, b, alt) {
    if (p.h >= 100) return 0;
    const x0 = xeque(p, p.t); if (x0 && alt < 8) prof++;
    if (prof <= 0) return trocas(p, a, b);
    if (!(++nos & 511) && performance.now() > limite) throw 0;
    let achou = false; const i0 = topo, n = topo = lista(p, false);
    for (let i = i0; i < n; i++) { if (!faz(p, proximo(i, n))) continue; achou = true; const x = 0 - busca(p, prof - 1, 0 - b, 0 - a, alt + 1); desfaz(p); if (x > a) a = x; if (a >= b) break; }
    topo = i0; return achou ? a : x0 ? alt - MATE : 0;
  }
  const NIVEIS = { facil: { prof: 1, erro: 65, solto: .22, ms: 300 }, medio: { prof: 2, erro: 18, solto: 0, ms: 800 }, dificil: { prof: 6, erro: 0, solto: 0, ms: 1000 } };
  // Pensa em pedaços curtos (uns 50 ms seguidos, no máximo) para não travar o vídeo nem a tela da chamada.
  // "erro" sorteia entre lances quase iguais; "vistas" = posições que já apareceram (repetir vale empate).
  async function pensa(p0, nivel, vistas, parou) {
    const n = NIVEIS[nivel] || NIVEIS.medio, fim = performance.now() + n.ms;
    const erro = Math.max(n.erro, vistas && vistas.size < 8 ? 10 : 0), sorte = () => (Math.random() * 2 - 1) * erro;
    const depois = (m) => { const p = Object.assign({}, p0, { b: p0.b.slice(), k: p0.k.slice(), u: [] }); faz(p, m); return p; };
    let ls = legais(p0).sort((x, y) => peso(p0, y) - peso(p0, x)).map((m) => [m, 0]), folga = performance.now();
    if (ls.length < 2) return ls.length ? ls[0][0] : 0;
    if (Math.random() < n.solto) return ls[Math.floor(Math.random() * ls.length)][0];
    let melhor = ls[0][0];
    for (let d = 1; d <= n.prof; d++) {
      const nv = []; let top = -TETO;
      for (const [m, antes] of ls) {
        if (performance.now() - folga > 12) { await new Promise((r) => setTimeout(r, 0)); folga = performance.now(); if (parou()) return 0; }
        if (d > 1 && performance.now() > fim) break;
        const p = depois(m); let v; nos = topo = 0; limite = performance.now() + 40;
        if (vistas && vistas.get(chave(p))) v = 0;
        else try { v = 0 - busca(p, d - 1, -TETO, 2 * erro + 1 - top, 1); }
        catch (e) { topo = 0; if (e !== 0) throw e; v = d > 1 ? antes - 15 : -valor(depois(m)); }   // não deu tempo: vale a conta da rodada anterior
        nv.push([m, v]); if (v > top) top = v;
      }
      if (nv.length > 1) melhor = nv.map(([m, v]) => [m, v + sorte()]).reduce((x, y) => (y[1] > x[1] ? y : x))[0];
      if (nv.length < ls.length || top > MATE - 100 || performance.now() > fim) break;
      ls = nv.sort((x, y) => y[1] - x[1]);
    }
    return melhor;
  }

  // ================= tela =================
  // As peças, as skins e as setas do botão direito estão em analise/visual.js e visual.css, que jogos.js baixa junto com este arquivo.
  const NOMES = ['', 'peão', 'cavalo', 'bispo', 'torre', 'dama', 'rei'];

  const CSS = `
  .jg-win.xad { width: max-content; max-width: calc(100vw - 20px); } .jg-win.xad .jg-body { scrollbar-width: thin; scrollbar-color: #3a4050 transparent; }
  .cz-xad { --lado: max(240px, min(600px, calc(100dvh - 236px), calc(100vw - 268px))); user-select: none; -webkit-user-select: none; }
  .cz-xad .mesa { display: grid; grid-template: "t c" auto "t l" minmax(0, 1fr) "t i" auto "t b" auto / var(--lado) minmax(0, 250px); gap: 8px 14px; height: max(var(--lado), 290px); }
  .cz-xad .cima { grid-area: c; } .cz-xad .baixo { grid-area: b; }
  .cz-xad .jog { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 1px 8px; padding: 5px 8px 5px 10px; border-radius: 10px; background: #1b1f26; }
  .cz-xad .jog.vez { background: rgba(0,189,189,.2); }
  .cz-xad .jog b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .cz-xad .bol { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid #7b818a; background: #0f1115; }
  .cz-xad .bol.br { background: #f3f6f6; border-color: #f3f6f6; }
  .cz-xad .cap { grid-column: 1 / 3; display: flex; align-items: center; height: 17px; overflow: hidden; color: #8a919b; font-size: 12px; }
  .cz-xad .cap svg { flex: 0 1 15px; min-width: 0; height: 17px; overflow: visible; } .cz-xad .cap svg.p { flex-basis: 10px; }   /* faltou espaço: as iguais se sobrepõem */
  .cz-xad .cap svg.u { flex-shrink: .25; } .cz-xad .cap svg:last-child { flex: none; width: 17px; }
  .cz-xad .cap i { flex: none; font-style: normal; margin-right: 6px; }
  .cz-xad .rel { grid-column: 3; grid-row: 1 / 3; font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; padding: 4px 9px; border-radius: 8px; background: #11141a; color: #8a919b; }
  .cz-xad .rel.on { background: #00BDBD; color: #05080A; }
  .cz-xad .rel.on.fim { background: #ff6b6b; }
  .cz-xad .tab { grid-area: t; position: relative; width: var(--lado); height: var(--lado); border-radius: 8px; overflow: hidden; touch-action: none; }
  .cz-xad .casas { display: grid; grid-template: repeat(8, 1fr) / repeat(8, 1fr); width: 100%; height: 100%; }
  .cz-xad .casas button { position: relative; padding: 0; border-radius: 0; min-width: 0; min-height: 0; opacity: 1; cursor: default; transition: none; outline: none; }
  .cz-xad .casas button.minha { cursor: grab; } .cz-xad .casas button.vai { cursor: pointer; }
  .cz-xad .casas button.vai::after { content: ''; position: absolute; inset: 34%; border-radius: 50%; background: var(--po); }
  .cz-xad .casas button.vai.come::after { inset: 5%; background: none; border: 4px solid var(--po); }
  .cz-xad .casas button.vai:hover::after { inset: 29%; } .cz-xad .casas button.vai.come:hover::after { inset: 5%; border-width: 6px; }
  .cz-xad .casas.tecla button:focus-visible { outline: 3px solid #f5c000; outline-offset: -3px; z-index: 1; }
  .cz-xad .casas em { position: absolute; font: 600 10px/1 system-ui, sans-serif; pointer-events: none; }
  .cz-xad em.l { left: 3px; top: 3px; } .cz-xad em.c { right: 3px; bottom: 3px; }
  .cz-xad .pecas { position: absolute; inset: 0; pointer-events: none; }
  .cz-xad .pc { position: absolute; left: 0; top: 0; width: 12.5%; height: 12.5%; transition: transform .16s ease-out; }
  .cz-xad .pc.mao { transition: none; z-index: 3; will-change: transform; } .cz-xad .pc.dedo svg { transform: translateY(-45%) scale(1.7); }
  .cz-xad .cap svg.pt { stroke: #a9bfc1; }
  .cz-xad .prom { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(8,11,14,.6); z-index: 4; }
  .cz-xad .prom div { display: flex; gap: 6px; padding: 10px; border-radius: 14px; background: var(--c1); }
  .cz-xad .prom button { width: 58px; height: 58px; padding: 4px; background: none; } .cz-xad .prom button:hover, .cz-xad .prom button:focus-visible { background: var(--sel); outline: none; opacity: 1; }
  .cz-xad .lances { grid-area: l; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #3a4050 transparent; display: grid; grid-template-columns: 30px 1fr 1fr; align-content: start; gap: 2px 4px; padding: 8px; border-radius: 10px; background: #1b1f26; font-size: 13px; font-variant-numeric: tabular-nums; }
  .cz-xad .lances span { padding: 2px 5px; border-radius: 5px; } .cz-xad .lances .n { color: #7b818a; } .cz-xad .lances .u { background: #00BDBD; color: #05080A; font-weight: 600; }
  .cz-xad .lances .vazio { grid-column: 1 / -1; color: #8a919b; }
  .cz-xad .info { grid-area: i; display: flex; flex-direction: column; gap: 8px; container-type: inline-size; }
  .cz-xad .av { padding: 8px 10px; border-radius: 10px; background: #1b1f26; line-height: 1.35; } .cz-xad .av b { display: block; }
  .cz-xad .av.ok { background: rgba(0,189,189,.2); }
  .cz-xad .bts { display: flex; gap: 6px; flex-wrap: wrap; } .cz-xad .bts .jg-btn { flex: 1 1 auto; font-size: 13px; padding: 9px 6px; }
  @container (max-width: 399px) { .cz-xad .bts.par .jg-btn:first-child:nth-last-child(5) { flex-basis: 100%; } }   /* não coube: de dois em dois, e o que sobrar é o primeiro, com a linha toda */
  @container (max-width: 339px) { .cz-xad .bts.par .jg-btn { flex-basis: 40%; } .cz-xad .bts.par .jg-btn:first-child:nth-last-child(odd) { flex-basis: 100%; } }
  @container (max-width: 231px) { .cz-xad .bts .jg-btn:first-child:nth-last-child(4), .cz-xad .bts .jg-btn:first-child:nth-last-child(4) ~ .jg-btn { flex-basis: 40%; } }
  .cz-xad .skins { grid-area: 2 / 2 / 4 / 3; min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #3a4050 transparent; padding: 8px 10px 10px; border-radius: 10px; background: #1b1f26; }
  .cz-xad .mesa.sk .lances, .cz-xad .mesa.sk .info, .cz-xad .lob.sk .op, .cz-xad .lob.sk .cad .jg-btn { display: none; }
  .cz-xad .skins .cab { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; margin-bottom: 8px; } .cz-xad .skins .cab .jg-btn { grid-area: 1 / 2 / 3 / 3; padding: 6px 12px; font-size: 13px; }
  .cz-xad .jg-chip.on { border-color: #00BDBD; background: rgba(0,189,189,.2); }
  .cz-xad .lob { display: flex; flex-direction: column; gap: 14px; width: min(500px, calc(100vw - 50px)); }
  .cz-xad .cads { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .cz-xad .cad { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 10px; border-radius: 12px; background: #1b1f26; text-align: center; }
  .cz-xad .cad .fig { width: 74px; height: 74px; padding: 7px; border-radius: 12px; background: var(--c2); } .cz-xad .cad.pt .fig { background: var(--c1); }
  .cz-xad .cad b { max-width: 100%; overflow-wrap: anywhere; } .cz-xad .cad .jg-btn { width: 100%; padding: 8px; font-size: 13px; }
  .cz-xad .op { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; } .cz-xad .op > span { width: 92px; color: #8a919b; font-size: 13px; }
  @supports not (height: 1dvh) { .cz-xad { --lado: min(calc(100vw - 50px), 460px); } }
  @media (max-width: 640px) {
    .cz-xad { --lado: min(calc(100vw - 50px), max(290px, calc(100dvh - 460px))); }
    .cz-xad .mesa { grid-template: "c" auto "t" auto "b" auto "i" auto "l" auto / calc(100vw - 50px); justify-items: center; gap: 6px; height: auto; }
    .cz-xad .jog, .cz-xad .info, .cz-xad .lances { width: 100%; }
    .cz-xad .lances { display: flex; overflow: auto hidden; padding: 5px 8px; } .cz-xad .lances span { white-space: nowrap; }
    .cz-xad .skins { grid-area: 4 / 1 / 6 / 2; width: 100%; } .cz-xad .skins .ops { display: flex; margin: -3px -10px; padding: 3px 10px; overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; } .cz-xad .skins .ops button { flex: 0 0 80px; }
  }
  @media (prefers-reduced-motion: reduce) { .cz-xad .pc { transition: none; } }
  `;

  const TEMPOS = [[0, 'Sem relógio'], [3, '3 min'], [5, '5 min'], [10, '10 min'], [30, '30 min']];
  const NVS = [['facil', 'Fácil'], ['medio', 'Médio'], ['dificil', 'Difícil']];
  const relogio = (ms) => { ms = Math.max(0, ms); const s = ms < 20000 ? Math.floor(ms / 100) / 10 : Math.ceil(ms / 1000); return ms < 20000 ? '0:' + String(s.toFixed(1)).padStart(4, '0') : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function start(ctx) {
    const { el, me } = ctx, S = ctx.state = {}, win = ctx.body.parentElement, Z = window.CZVisual, svg = Z.peca;
    const css = el('style'); css.textContent = CSS; document.head.append(css); win.classList.add('xad');
    const raiz = el('div', 'cz-xad'); ctx.body.append(raiz, Z.tintas()); Z.le(); Z.veste(raiz);
    const T = [];   // relógios e esperas para limpar no fim
    let fechado = false;

    // ---------------- mestre ----------------
    // f: 'lobby' | 'jogo' | 'fim'; b/p: quem joga de brancas/pretas (id, 'pc' ou null); w/k: tempo que sobra; of: quem ofereceu empate; rc: lance em que o empate foi recusado
    let M = null, mp = null, vistas = null, t0 = 0, pensando = 0, envio = 0, faltas = {};
    const lado = (id) => (M.b === id ? 1 : M.p === id ? -1 : 0);
    const vezDe = () => (mp.t > 0 ? M.b : M.p);
    const cheio = () => M.b && M.p;
    const roda = () => M.f === 'jogo' && M.tp && M.mv.length > 1 && cheio();
    function cobra() {   // desconta o tempo de quem está pensando
      const agora = performance.now();
      if (roda() && t0) { if (mp.t > 0) M.w -= agora - t0; else M.k -= agora - t0; }
      t0 = agora;
    }
    function manda() {   // junta mudanças seguidas num envio só (a sala descarta mensagens coladas)
      if (fechado) return;
      cobra(); recebe(foto());
      if (envio) return;
      envio = setTimeout(() => { envio = 0; if (fechado) return; cobra(); ctx.broadcastOnly('st', foto()); }, 70);
    }
    const foto = () => ({ f: M.f, b: M.b, p: M.p, nb: M.nb, np: M.np, nv: M.nv, tp: M.tp, w: Math.round(M.w), k: Math.round(M.k), of: M.of, rc: M.rc, r: M.r, j: M.j, mv: M.mv.join(' ') });
    const chama = (id) => (id === 'pc' ? 'Computador' : id ? String(ctx.rawName(id) || 'Alguém').slice(0, 40) : '');
    function senta(id, cor) {
      const o = cor === 'b' ? 'p' : 'b';
      if (M[cor]) return false;
      if (id !== 'pc' && M[o] === id) { if (M.f !== 'lobby') return false; M[o] = null; M['n' + o] = ''; }
      if (id === 'pc' && M[o] === 'pc') return false;
      if (M.f === 'jogo') cobra();
      M[cor] = id; M['n' + cor] = chama(id); return true;
    }
    function comeca() {
      if (!cheio()) return;
      try { localStorage.setItem('callzinha.xadrez', JSON.stringify({ nv: M.nv, tp: M.tp })); } catch (e) {}
      M.f = 'jogo'; M.mv = []; M.w = M.k = M.tp * 60000; M.of = ''; M.rc = -1; M.r = null; M.j++;
      mp = inicio(); vistas = new Map([[chave(mp), 1]]); t0 = 0;
      manda(); computador();
    }
    function acaba(v, m) { cobra(); M.f = 'fim'; M.of = ''; M.r = { v, m }; manda(); }
    function lance(m) {
      cobra();
      if (M.tp && (mp.t > 0 ? M.w : M.k) <= 0) return estourou();
      const quem = mp.t > 0 ? 'b' : 'p';
      faz(mp, m); M.mv.push(txt(m)); M.of = '';
      const c = chave(mp), rep = (vistas.get(c) || 0) + 1; vistas.set(c, rep);
      if (!legais(mp).length) return xeque(mp, mp.t) ? acaba(quem, 'mate') : acaba('', 'afogado');
      if (semMaterial(mp)) return acaba('', 'material');
      if (rep >= 3) return acaba('', 'repete');
      if (mp.h >= 100 || M.mv.length >= 1000) return acaba('', 'cinquenta');
      manda(); computador();
    }
    function estourou() { const perde = mp.t; acaba(soRei(mp, -perde) ? '' : perde > 0 ? 'p' : 'b', 'tempo'); }
    async function computador() {
      if (M.f !== 'jogo' || vezDe() !== 'pc' || !cheio()) return;
      const ficha = ++pensando, jogo = M.j, n = M.mv.length, ini = performance.now();
      const outro = () => fechado || ficha !== pensando || M.j !== jogo || M.mv.length !== n || M.f !== 'jogo' || vezDe() !== 'pc';
      const m = await pensa(mp, M.nv, vistas, outro);
      await new Promise((r) => setTimeout(r, Math.max(0, 500 - (performance.now() - ini))));
      if (m && !outro()) lance(m);
    }
    function mestre(de_, a, d) {
      if (a === 'oi') return manda();
      const l = lado(de_);
      if (a === 'cad') {
        if (d.c === 'sai') { if (M.f !== 'jogo' && l) { const c = l > 0 ? 'b' : 'p'; M[c] = null; M['n' + c] = ''; M.f = 'lobby'; } }
        else if ((d.c === 'b' || d.c === 'p') && (M.f === 'lobby' || M.f === 'jogo')) { if (senta(de_, d.c)) computador(); }
        return manda();
      }
      if (a === 'nova' && M.f === 'fim' && (l || de_ === me) && cheio()) { [M.b, M.p, M.nb, M.np] = [M.p, M.b, M.np, M.nb]; return comeca(); }
      if (M.f !== 'jogo' || !l || d.j !== M.j) return manda();
      if (a === 'lance') {
        if (d.n !== M.mv.length || l !== mp.t || !cheio()) return manda();
        const m = legais(mp).find((x) => txt(x) === d.m); if (m) lance(m); else manda();
      } else if (a === 'desiste') acaba(l > 0 ? 'p' : 'b', 'desiste');
      else if (a === 'empate') {
        const eu = l > 0 ? 'b' : 'p', ele = l > 0 ? M.p : M.b;
        if (M.of && M.of !== eu) return acaba('', 'acordo');
        if (ele === 'pc') {   // o computador aceita se não estiver ganhando
          if (M.mv.length >= 20 && valor(mp) * mp.t * -l <= 0) return acaba('', 'acordo');
          M.rc = M.mv.length; return manda();
        }
        M.of = eu; manda();
      } else if (a === 'recusa' && M.of) { M.of = ''; M.rc = M.mv.length; manda(); }
    }
    if (ctx.isMaster) {
      const so = ctx.people().filter((x) => x !== me).length === 0;
      let g = {}; try { g = JSON.parse(localStorage.getItem('callzinha.xadrez')) || {}; } catch (e) {}
      M = { f: 'lobby', b: me, p: so ? 'pc' : null, nb: chama(me), np: so ? 'Computador' : '', nv: NIVEIS[g.nv] ? g.nv : 'medio', tp: TEMPOS.some((x) => x[0] === g.tp) ? g.tp : 0, mv: [], w: 0, k: 0, of: '', rc: -1, r: null, j: 0 };
      T.push(setInterval(() => {
        if (roda()) { cobra(); if ((mp.t > 0 ? M.w : M.k) <= 0) return estourou(); }
      }, 250), setInterval(() => {   // quem saiu da sala deixa a cadeira vaga (o relógio para)
        const aqui = new Set(ctx.people()); let mudou = false;
        for (const c of ['b', 'p']) {
          const id = M[c]; if (!id || id === 'pc' || id === me || aqui.has(id)) { faltas[c] = 0; continue; }
          faltas[c] = (faltas[c] || 0) + 1; if (faltas[c] < 3) continue;
          cobra(); M[c] = null; M.of = ''; faltas[c] = 0; mudou = true;
        }
        if (mudou) manda();
      }, 1500), setInterval(manda, 6000));   // se um aviso se perdeu, este corrige; quem entrou depois na sala também descobre o jogo por ele
    }

    // ---------------- o que cada um vê ----------------
    let V = null, vp = inicio(), hist = [], notas = [], ls = [], ultimo = 0, chegou = 0;   // vp: posição na tela
    let sel = -1, virado = null, pede = null, tela = '', marca = '', desisteAte = 0, abriuProm = 0;
    let sumiu = 0, espera = 0;   // meu lance já aparece na tela; até "espera" ele aguarda a confirmação do mestre
    let pre = [], caiu = -1;   // pre: pré-lances em fila, [de, para]; caiu: lance em que a fila deixou de valer
    const cor = () => (V.b === me ? 1 : V.p === me ? -1 : 0);
    const embaixo = () => (virado !== null ? virado : cor() || 1);
    const ativo = () => (V.f === 'jogo' && V.b && V.p ? cor() : 0);   // minha cor, se estou jogando agora
    const minha = () => ativo() !== 0 && ativo() === vp.t;
    const quem = (c) => { const id = V[c]; return id === me ? 'Você' : id === 'pc' ? 'Computador' : V['n' + c] || 'Cadeira vaga'; };

    function recebe(d) {
      if (!d || !/^(lobby|jogo|fim)$/.test(d.f)) return;
      const s = (x) => (typeof x === 'string' ? x.slice(0, 80) : ''), num = (x) => (Number.isFinite(x) ? x : 0);
      const n = { f: d.f, b: s(d.b) || null, p: s(d.p) || null, nb: s(d.nb), np: s(d.np), nv: s(d.nv), tp: num(d.tp), w: num(d.w), k: num(d.k), of: s(d.of), rc: Number.isFinite(d.rc) ? d.rc : -1, j: num(d.j), r: d.r && typeof d.r === 'object' ? { v: s(d.r.v), m: s(d.r.m) } : null };
      const mv = typeof d.mv === 'string' && d.mv ? d.mv.slice(0, 7000).split(' ') : [];
      const novoJogo = !V || V.j !== n.j;
      if (!novoJogo && n.f === 'jogo' && n.b && n.p && performance.now() < espera && mv.length === hist.length - 1 && mv.every((x, i) => x === hist[i])) return;   // aviso de antes do meu lance
      const antes = V ? hist.length : Infinity; espera = 0;
      if (novoJogo) { virado = null; desisteAte = 0; }
      const comum = !novoJogo && mv.length >= hist.length && hist.every((x, i) => x === mv[i]);
      if (!comum) { vp = inicio(); hist = []; notas = []; ultimo = 0; pre = []; caiu = -1; ri.limpa(); }
      for (const t of mv.slice(hist.length)) if (!anda(t)) break;
      if (!comum || !ls.length) ls = legais(vp);
      const outra = novoJogo && V && n.f === 'jogo';
      if (skins && V && (V.f !== n.f || n.of && n.of !== V.of)) skins = false;   // começou, acabou ou ofereceram empate: o painel sai da frente
      V = n; chegou = performance.now(); clearTimeout(sumiu);
      if (outra && cor()) ctx.chama('Começou outra partida de xadrez. Feche a análise para jogar.');
      if (hist.length > antes) toc();
      confere();
      if (pre.length && minha()) queueMicrotask(solta); else desenha();   // o mestre ainda está no meio do lance do outro: o pré-lance sai logo depois
    }
    function confere() {   // a peça da fila, da mão ou escolhida continua lá?
      const c = ativo(), i = pre.findIndex(([a], n) => visto(n)[a] * c <= 0);
      if (i >= 0) { pre.length = i; caiu = hist.length; }   // capturaram: a fila cai dali para a frente
      const b = visto();
      if (mao && !(c && b[mao.s] === mao.o.x)) largaMao();
      if (sel >= 0 && b[sel] * c <= 0) sel = -1;
      if (!minha()) pede = null;
    }
    function anda(t) {
      const l = legais(vp), m = l.find((x) => txt(x) === t); if (!m) return false;
      ri.limpa(); notas.push(nota(vp, m, l)); faz(vp, m); vp.u.length = 0; hist.push(t); ultimo = m; ls = legais(vp); return true;
    }
    function toc(depois) {   // batidinha da peça no tabuleiro; respeita o volume e o "Silenciar os sons" dos extras
      try {
        const vol = localStorage.getItem('callzinha.fx.vol'), ac = localStorage.getItem('callzinha.fx.mute') !== '1' && ctx.api.getAudioCtx && ctx.api.getAudioCtx(); if (!ac) return;
        const t = ac.currentTime + (depois || 0), o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(90, t + .06);
        g.gain.setValueAtTime(Math.max(.0002, .3 * (vol === null ? .5 : +vol || 0)), t); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .1); o.onended = () => g.disconnect();
      } catch (e) {}
    }
    function joga(a, z, pr, pronto) {   // pronto: veio da fila de pré-lances
      const ops = ls.filter((m) => de(m) === a && para(m) === z); if (!ops.length || !minha()) return false;
      if (ops.length > 1 && !pr) { pede = [a, z]; desenha(); return true; }
      const m = ops.length > 1 ? ops.find((x) => promo(x) === pr) : ops[0], n = hist.length, t = txt(m);
      if (V.tp && n > 1) { const g = performance.now() - chegou; if (vp.t > 0) V.w -= g; else V.k -= g; }
      sel = -1; pede = null; anda(t); chegou = performance.now(); V.of = '';   // mostra na hora; o mestre confirma
      desenha(); toc(pronto && .12);
      const jogo = V.j, envia = (vezes) => {
        if (fechado) return;
        if (!ctx.isMaster && vezes) { espera = performance.now() + 2500; sumiu = setTimeout(() => envia(vezes - 1), 2000); }
        ctx.toMaster('lance', { m: t, n, j: jogo });
      };
      envia(3);
      return true;
    }

    // ---- pré-lance ----
    // Na vez do outro dá para deixar lances prontos, em fila. Eles só existem nesta tela: ninguém mais vê, e cada um sai assim que chega a vez.
    function visto(n) {   // o tabuleiro da tela: a posição de verdade com os pré-lances já andados (todos, ou os n primeiros)
      if (!pre.length) return vp.b;
      const b = vp.b.slice();
      for (const [a, z] of pre.slice(0, n)) {
        const x = b[a], t = Math.abs(x), d = z > a ? 1 : -1, r = d > 0 ? a + 3 : a - 4, torre = x / K * R;
        b[a] = 0; b[z] = t === P && (z < 8 || z > 111) ? x * Q : x;
        if (t === K && Math.abs(z - a) === 2 && b[r] === torre) { b[r] = 0; b[a + d] = torre; }
      }
      return b;
    }
    // Para onde a peça pode ir (casa -> tem peça lá). Na vez do outro entram as casas que ainda dão tempo de valer: cada lance dele tira uma
    // peça dele do caminho ou captura uma minha, e quem capturou precisa sair, menos na casa de chegada (dá para deixar a recaptura pronta).
    function alvos(s) {
      const r = new Map(), c = ativo(), b = visto(), x = Math.abs(b[s]), k = pre.length + 1;
      if (!c || !x) return r;
      if (minha()) { ls.forEach((m) => { if (de(m) === s) r.set(para(m), !!b[para(m)] || para(m) === vp.e && x === P); }); return r; }
      const tenta = (z, ...vazias) => {   // vazias: casas que precisam estar livres até lá
        const dele = vazias.filter((q) => b[q] * c < 0).length, meu = vazias.filter((q) => b[q] * c > 0).length;
        if (b[z] * c === K || meu + Math.max(dele, meu || b[z] * c > 0 ? 1 : 0) > k) return false;
        r.set(z, !!b[z]); return true;
      };
      if (x === P) {
        const z = s + 16 * c, l = z + 16 * c;
        for (const d of [z - 1, z + 1]) if (!(d & 0x88)) tenta(d);
        if (tenta(z, z) && s >> 4 === (c > 0 ? 1 : 6)) tenta(l, z, l);
        return r;
      }
      for (const d of x === N ? PULO : x === B ? DIAG : x === R ? RETO : TODOS) for (let z = s + d, meio = []; !(z & 0x88) && tenta(z, ...meio); z += d) { if (x === N || x === K) break; meio.push(z); }
      if (x === K && s === (c > 0 ? 4 : 116)) {   // roque: só se ainda der depois dos lances da fila
        const q = pre.reduce((o, [a, z]) => o & ~((ROQUE[a] || 0) | (ROQUE[z] || 0)), vp.c) >> (c > 0 ? 0 : 2);
        if (q & 1) tenta(s + 2, s + 1, s + 2);
        if (q & 2) tenta(s - 2, s - 1, s - 2, s - 3);
      }
      return r;
    }
    function vai(a, z) {   // na minha vez joga; na vez do outro, entra na fila
      if (minha()) return joga(a, z);
      if (!alvos(a).has(z)) return false;
      pre.push([a, z]); sel = caiu = -1; desenha(); return true;
    }
    function solta() {   // chegou a minha vez: sai o primeiro da fila. Se ele não vale mais, a fila toda cai
      if (fechado) return;
      if (!pre.length || !minha()) return desenha();
      const [a, z] = pre.shift(), s = sel;   // s: a próxima peça já pode estar escolhida, ou na mão
      if (!joga(a, z, Q, true)) { pre = []; caiu = hist.length; }
      sel = s; confere(); desenha(); pinta();
    }

    // ---- tabuleiro ----
    const tab = el('div', 'tab'), casas = el('div', 'casas'), pecas = el('div', 'pecas'), bot = {};
    let noTab = [];   // [{ s, x, e }] peças desenhadas
    casas.setAttribute('role', 'group'); casas.setAttribute('aria-label', 'Tabuleiro. Use as setas para andar e Enter para escolher.'); tab.append(casas, pecas);
    const xy = (s) => (embaixo() > 0 ? [s & 7, 7 - (s >> 4)] : [7 - (s & 7), s >> 4]);
    const poe = (o) => { const [x, y] = xy(o.s); o.e.style.transform = 'translate(' + x * 100 + '%,' + y * 100 + '%)'; };
    let montado = 0, foco = -1, mao = null;
    function monta() {
      if (montado === embaixo()) return; montado = embaixo(); casas.replaceChildren();
      for (let i = 0; i < 64; i++) {
        const x = i & 7, y = i >> 3, s = montado > 0 ? (7 - y) * 16 + x : y * 16 + 7 - x, b = bot[s] = el('button', ((s >> 4) + s) & 1 ? '' : 'e');
        b.type = 'button'; b.dataset.s = s; b.tabIndex = -1;
        if (!x) b.append(el('em', 'l', (s >> 4) + 1)); if (y === 7) b.append(el('em', 'c', nome(s)[0]));
        casas.append(b);
      }
      foco = montado > 0 ? 4 : 116; bot[foco].tabIndex = 0; noTab.forEach(poe); ri.pinta();
    }
    function arruma() {   // aproveita as peças que já estão na tela: só a que andou desliza
      const falta = [], sobra = [], b = visto();
      const tem = {}; noTab.forEach((o) => { if (b[o.s] === o.x && !tem[o.s]) tem[o.s] = o; else sobra.push(o); });
      for (let s = 0; s < 120; s++) if (!(s & 0x88) && b[s] && !tem[s]) falta.push(s);
      const novo = Object.values(tem); novo.forEach((o) => { if (!mao || mao.o !== o) poe(o); });
      for (const s of falta) {
        const x = b[s]; let i = sobra.findIndex((o) => o.x === x);
        if (i < 0 && ultimo && promo(ultimo) && para(ultimo) === s) i = sobra.findIndex((o) => o.s === de(ultimo));
        if (i < 0 && pre.length) i = sobra.findIndex((o) => o.x * x === Q && pre.some(([a, z]) => a === o.s && z === s));   // peão que já aparece como dama
        let o;
        if (i >= 0) { o = sobra.splice(i, 1)[0]; if (o.x !== x) { o.x = x; o.e.innerHTML = svg(x); } o.s = s; }
        else { o = { s, x, e: el('div', 'pc') }; o.e.innerHTML = svg(x); pecas.append(o.e); }
        poe(o); novo.push(o);
      }
      sobra.forEach((o) => o.e.remove()); noTab = novo;
    }
    function pinta() {
      const c = ativo(), v = visto(), al = sel >= 0 ? alvos(sel) : new Map(), fila = new Set(pre.flat()), leva = mao && mao.foi;
      const rx = V.f !== 'lobby' && xeque(vp, vp.t) ? vp.k[vp.t > 0 ? 0 : 1] : -1;
      for (const k in bot) {
        const s = +k, b = bot[s], x = v[s], minhaP = x * c > 0, ir = al.has(s) && (leva || !minhaP);   // em cima de uma peça minha (para recapturar) só arrastando: clicar nela troca a escolha
        b.className = (((s >> 4) + s) & 1 ? '' : 'e') + (ultimo && (de(ultimo) === s || para(ultimo) === s) ? ' ult' : '') + (fila.has(s) ? ' pre' : '') + (s === rx ? ' xq' : '') + (s === sel ? ' sel' : '') + (minhaP ? ' minha' : '') + (ir ? ' vai' + (al.get(s) ? ' come' : '') : '');
        b.setAttribute('aria-label', nome(s) + (x ? ', ' + NOMES[Math.abs(x)] + (x > 0 ? ' branco' : ' preto') : '') + (fila.has(s) ? ', pré-lance' : '') + (ir ? ', pode ir' : ''));
      }
    }
    function toca(s, dedo) {
      const c = ativo(); if (!c) return;
      if (visto()[s] * c > 0) sel = s !== sel ? s : -1;
      else if (sel >= 0) { if (vai(sel, s)) return; sel = -1; }
      else if (dedo && pre.length) { pre = []; desenha(); }   // o dedo não tem botão direito: tocar numa casa vazia tira os pré-lances
      pinta();
    }
    function largaMao() { const g = mao; mao = null; if (g) { poe(g.o); g.o.e.offsetWidth; g.o.e.classList.remove('mao', 'dedo'); } }
    function cancela() {   // botão direito ou Esc: larga a peça escolhida; sem nenhuma escolhida, tira os pré-lances
      if (mao) Z.semMenu();   // a peça pode estar fora do tabuleiro quando o botão subir
      if (mao || sel >= 0 || pede) { largaMao(); sel = -1; pede = null; } else if (pre.length) pre = []; else return false;
      desenha(); pinta(); return true;
    }
    const onde = (e) => { const r = tab.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : embaixo() > 0 ? (7 - y) * 16 + x : y * 16 + 7 - x; };
    // Cálculo: o botão direito desenha setas de lances possíveis e marca casas, só nesta tela. Elas saem com um clique do esquerdo, com Esc ou quando alguém joga
    const ri = Z.riscos(tab, casas, onde, xy, { agora: () => vp, legais, faz });
    tab.oncontextmenu = (e) => e.preventDefault();
    tab.onpointerdown = (e) => { if (e.button === 2) ri.desce(e, cancela()); else if (!e.button) ri.limpa(); };
    casas.onpointerdown = (e) => {
      const c = ativo(); if (e.button || !c || mao) return;
      const s = onde(e); if (s < 0) return;
      if (visto()[s] * c <= 0) { toca(s, e.pointerType !== 'mouse'); return; }
      const era = sel === s; sel = s; pinta();
      mao = { id: e.pointerId, s, era, x: e.clientX, y: e.clientY, o: noTab.find((o) => o.s === s), foi: false };
      try { casas.setPointerCapture(e.pointerId); } catch (er) {}
    };
    casas.onpointermove = (e) => {
      if (!mao || e.pointerId !== mao.id) return;
      if (e.buttons & 2) { cancela(); return; }   // com o esquerdo apertado, o direito chega aqui, e não no pointerdown
      if (!mao.foi && Math.hypot(e.clientX - mao.x, e.clientY - mao.y) < 5) return;
      if (!mao.foi) { mao.foi = true; pinta(); }
      const r = tab.getBoundingClientRect(), l = r.width / 8; mao.o.e.classList.add('mao'); mao.o.e.classList.toggle('dedo', e.pointerType === 'touch');
      mao.o.e.style.transform = 'translate(' + (e.clientX - r.left - l / 2) + 'px,' + (e.clientY - r.top - l / 2) + 'px)';
      const s = onde(e); for (const k in bot) bot[k].classList.toggle('alvo', +k === s && bot[k].classList.contains('vai'));
    };
    const larga = (e, ok) => {
      if (!mao || e.pointerId !== mao.id) return;
      const g = mao, s = ok ? onde(e) : -1; mao = null;
      if (g.foi) {
        if (!(s >= 0 && s !== g.s && vai(g.s, s))) { poe(g.o); pinta(); }
        g.o.e.offsetWidth; g.o.e.classList.remove('mao', 'dedo');
      } else if (g.era) { sel = -1; pinta(); }
    };
    casas.onpointerup = (e) => larga(e, true); casas.onpointercancel = (e) => larga(e, false);
    casas.onclick = (e) => { if (e.detail === 0 && e.target.dataset.s) toca(+e.target.dataset.s); };   // só teclado: o mouse já foi tratado
    casas.addEventListener('focusin', (e) => casas.classList.toggle('tecla', e.target.matches(':focus-visible')));   // o contorno é de quem chegou pelo teclado: sem isto, apertar Shift depois de um clique acendia a casa
    casas.onkeydown = (e) => {
      if (e.key === 'Escape' && (cancela() || ri.limpa())) { e.stopPropagation(); return; }
      const d = { ArrowUp: 16, ArrowDown: -16, ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const s = foco + d * embaixo(); if (s & 0x88) return;
      bot[foco].tabIndex = -1; foco = s; bot[s].tabIndex = 0; bot[s].focus();
    };

    // ---- telas ----
    const bt = (t, cls, fn, dica) => { const b = el('button', 'jg-btn ' + (cls || ''), t); b.type = 'button'; b.onclick = fn; if (dica) { b.title = dica; b.setAttribute('aria-label', dica); } return b; };
    const manda1 = (a, d) => ctx.toMaster(a, Object.assign({ j: V.j }, d));
    function opcoes(nomeOp, lista, atual, muda) {
      const l = el('div', 'op'), c = el('div', 'jg-chips'); l.append(el('span', '', nomeOp), c);
      lista.forEach(([v, t]) => { const b = el('button', 'jg-chip' + (v === atual ? ' on' : ''), t); b.type = 'button'; b.setAttribute('aria-pressed', String(v === atual)); if (muda) b.onclick = () => muda(v); else if (v !== atual) return; c.append(b); });
      return l;
    }
    // Skins: tabuleiro e peças, cada um escolhe os da própria tela. O painel fica no lugar dos lances (ou das opções, antes de começar), para dar para ver a troca
    let skins = false, amostras = null;
    function abreSkins(v) {
      skins = v;
      if (v && !amostras) {
        const cab = el('div', 'cab'); cab.append(el('b', '', 'Skins'), el('span', 'jg-muted', 'Só mudam na sua tela'), bt('Pronto', 'ghost', () => abreSkins(false)));
        amostras = el('div', 'skins'); amostras.append(cab, Z.painel(raiz, vestiu));
        amostras.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); abreSkins(false); } };
      }
      desenha();
      const b = v ? amostras.querySelector('[aria-pressed="true"]') : [...raiz.querySelectorAll('.jg-btn, .jg-chip')].find((x) => x.dataset.sk); if (b) b.focus({ preventScroll: true });
      if (v) amostras.scrollIntoView({ block: 'nearest' });
    }
    function vestiu() {   // trocou de skin: redesenha as peças que estão na tela
      noTab.forEach((o) => { o.e.innerHTML = svg(o.x); }); raiz.querySelectorAll('.fig').forEach((f, i) => { f.innerHTML = svg(i ? -K : K); });
      if (pede) { marca = ''; desenha(); }
    }
    function lobby() {
      const dono = ctx.isMaster, l = el('div', 'lob' + (skins ? ' sk' : '')), cs = el('div', 'cads');
      [['b', 'Brancas', K], ['p', 'Pretas', -K]].forEach(([c, t, x]) => {
        const cd = el('div', 'cad ' + (c === 'b' ? 'br' : 'pt')), fig = el('div', 'fig'); fig.innerHTML = svg(x);
        cd.append(fig, el('span', 'jg-muted', t), el('b', '', V[c] ? quem(c) : 'Vaga'));
        if (V[c] === me) cd.append(bt('Levantar', 'ghost', () => manda1('cad', { c: 'sai' })));
        else if (!V[c]) {
          cd.append(bt('Sentar aqui', 'blue', () => manda1('cad', { c })));
          if (dono && V[c === 'b' ? 'p' : 'b'] !== 'pc') cd.append(bt('Pôr o computador', 'ghost', () => { senta('pc', c); manda(); }));
        } else if (dono) cd.append(bt(V[c] === 'pc' ? 'Tirar o computador' : 'Liberar a cadeira', 'ghost', () => { M[c] = null; M['n' + c] = ''; manda(); }));
        cs.append(cd);
      });
      l.append(cs);
      if (V.b === 'pc' || V.p === 'pc') l.append(opcoes('Computador', NVS, V.nv, dono && ((v) => { M.nv = v; manda(); })));
      l.append(opcoes('Tempo de cada', TEMPOS, V.tp, dono && ((v) => { M.tp = v; manda(); })));
      const sk = opcoes('Skins', [[1, 'Tabuleiro e peças']], 0, () => abreSkins(true)); sk.querySelector('button').dataset.sk = 1; l.append(sk);
      const linhas = skins ? [...amostras.querySelectorAll('.ops')] : [], rol = linhas.map((x) => x.scrollLeft); if (skins) l.append(amostras);
      if (dono) { const b = bt(V.b && V.p ? 'Começar' : 'Falta alguém sentar', 'blue', comeca); b.disabled = !(V.b && V.p); l.append(b); }
      else l.append(el('div', 'jg-muted jg-center', V.b && V.p ? 'Esperando ' + (ctx.nameOf(ctx.master) || 'quem abriu') + ' começar.' : 'Sente numa cadeira para jogar, ou fique para assistir.'));
      raiz.replaceChildren(l); linhas.forEach((x, i) => { x.scrollLeft = rol[i]; });
    }
    const cima = el('div', 'jog cima'), baixo = el('div', 'jog baixo'), prom = el('div', 'prom'), lista = el('div', 'lances'), info = el('div', 'info');
    let rels = [];
    function capturas(c) {   // peças que este lado já comeu e a vantagem em pontos
      const f = [0, 8, 2, 2, 2, 1, 0], v = [0, 1, 3, 3, 5, 9, 0]; const n = { 1: f.slice(), '-1': f.slice() }; let pts = 0;
      for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const x = vp.b[s]; if (x) { n[Math.sign(x)][Math.abs(x)]--; pts += Math.sign(x) * v[Math.abs(x)]; } }
      const d = el('span', 'cap'); let h = ''; for (let t = 1; t < 6; t++) if (n[-c][t] > 0) h += svg(-c * t, 'padrao', t === P ? ' p' : '').repeat(n[-c][t] - 1) + svg(-c * t, 'padrao', ' u');
      d.innerHTML = h.replace(/<svg/g, '$& preserveAspectRatio="xMinYMid slice"'); if (pts * c > 0) d.prepend(el('i', '', '+' + pts * c)); return d;
    }
    function barra(d, c) {
      const k = c > 0 ? 'b' : 'p'; d.classList.toggle('vez', V.f === 'jogo' && vp.t === c); d.replaceChildren(el('i', 'bol' + (c > 0 ? ' br' : '')), el('b', '', quem(k)), capturas(c));
      if (V.tp) { const r = el('span', 'rel'); r.setAttribute('role', 'timer'); d.append(r); rels.push([r, c]); }
    }
    function tempos() {
      if (!V || V.f === 'lobby') return;
      const anda_ = V.f === 'jogo' && hist.length > 1 && V.b && V.p;
      rels.forEach(([r, c]) => { const vez = V.f === 'jogo' && vp.t === c, ms = (c > 0 ? V.w : V.k) - (anda_ && vez ? performance.now() - chegou : 0); const t = relogio(ms); if (r.textContent !== t) r.textContent = t; r.className = 'rel' + (vez ? ' on' : '') + (ms < 20000 ? ' fim' : ''); });
    }
    T.push(setInterval(() => { if (V && V.tp && V.f === 'jogo' && !win.classList.contains('min')) tempos(); }, 100));
    const FIM = { mate: 'Xeque-mate', tempo: 'O tempo acabou', desiste: 'Desistência', afogado: 'Rei afogado: não tem lance, mas não está em xeque', material: 'Ninguém tem peças para dar mate', repete: 'A mesma posição apareceu 3 vezes', cinquenta: '50 lances sem captura nem peão', acordo: 'Os dois aceitaram o empate' };
    function pgn() {   // a partida em texto, para o analisador. Os lances vão como casa de saída e de chegada: ele confere tudo de novo
      const limpo = (t) => String(t || '').replace(/[\\"[\],\s]+/g, ' ').trim() || '?', d = new Date(), dois = (n) => String(n).padStart(2, '0'), v = V.r && V.r.v, nv = (NVS.find((x) => x[0] === V.nv) || NVS[1])[1].toLowerCase();
      const nm = (c) => (V[c] === 'pc' ? 'Computador (' + nv + ')' : limpo(V['n' + c])), r = v === 'b' ? '1-0' : v === 'p' ? '0-1' : '1/2-1/2';
      return Object.entries({ Event: 'Partida no CallZinha', Site: 'CallZinha', Date: [d.getFullYear(), dois(d.getMonth() + 1), dois(d.getDate())].join('.'), White: nm('b'), Black: nm('p'), Result: r, TimeControl: V.tp ? V.tp * 60 : '-' })
        .map(([k, x]) => '[' + k + ' "' + x + '"]').join('\n') + '\n\n' + hist.map((m, i) => (i & 1 ? '' : i / 2 + 1 + '. ') + m).join(' ') + ' ' + r;
    }
    function placar() { const v = V.r && V.r.v; return !v ? 'Empate' : quem(v) + ' venceu'; }
    function partida() {
      const dedo = matchMedia('(pointer: coarse)').matches;
      if (tela !== 'jogo') { const m = el('div', 'mesa'); m.append(cima, tab, lista, info, baixo); raiz.replaceChildren(m); }
      const mesa = raiz.firstChild; mesa.classList.toggle('sk', skins); if (!skins) { if (amostras) amostras.remove(); } else if (amostras.parentNode !== mesa) mesa.append(amostras);
      monta(); arruma(); pinta(); rels = [];
      barra(cima, -embaixo()); barra(baixo, embaixo()); tempos();
      lista.replaceChildren();
      if (!notas.length) lista.append(el('span', 'vazio', 'Os lances aparecem aqui.' + (dedo ? '' : ' Para calcular, arraste uma peça com o botão direito: a seta mostra o lance, e só você vê.')));
      notas.forEach((n, i) => { if (!(i & 1)) lista.append(el('span', 'n', i / 2 + 1 + '.')); lista.append(el('span', i === notas.length - 1 ? 'u' : '', n)); });
      const av = el('div', 'av'), bts = el('div', 'bts par'), c = cor(), meu = c > 0 ? 'b' : 'p', x = xeque(vp, vp.t); av.setAttribute('role', 'status');
      if (V.f === 'fim') {
        av.classList.add('ok'); av.append(el('b', '', placar()), document.createTextNode((V.r && FIM[V.r.m]) || ''));
        if ((c || ctx.isMaster) && V.b && V.p) bts.append(bt('Jogar de novo', 'blue', () => manda1('nova')));
        if (hist.length) bts.append(bt('Analisar', 'ghost', () => ctx.analisa({ pgn: pgn(), eu: cor() }), 'Ver os melhores lances, os brilhantes e os erros desta partida'));
        if (ctx.isMaster) bts.append(bt('Trocar jogadores', 'ghost', () => { M.f = 'lobby'; manda(); }));
      } else if (!V.b || !V.p) {
        const vg = V.b ? 'p' : 'b'; av.append(el('b', '', 'Cadeira vaga'), document.createTextNode('Quem jogava de ' + (vg === 'b' ? 'brancas' : 'pretas') + ' saiu. A partida está parada.'));
        if (!c) bts.append(bt('Continuar no lugar', 'blue', () => manda1('cad', { c: vg })));
        else if (ctx.isMaster && V[meu] === me) bts.append(bt('Pôr o computador', 'ghost', () => { if (senta('pc', vg)) { manda(); computador(); } }));
      } else {
        const v = vp.t > 0 ? 'b' : 'p', of = V.of && c && V.of !== meu;
        if (of) { av.classList.add('ok'); av.append(el('b', '', quem(V.of) + ' ofereceu empate')); bts.append(bt('Aceitar', 'blue', () => manda1('empate')), bt('Recusar', 'ghost', () => manda1('recusa'))); }
        else {
          bts.classList.remove('par'); if (minha()) av.classList.add('ok');
          av.append(el('b', '', V[v] === me ? 'Sua vez' : V[v] === 'pc' ? 'Computador pensando' : 'Vez de ' + quem(v)));
          const fila = !pre.length ? (caiu === hist.length ? 'O pré-lance não valia mais.' : '') : pre.length + (pre.length > 1 ? ' pré-lances. ' : ' pré-lance. ') + (dedo ? 'Tocar numa casa vazia cancela.' : 'Botão direito cancela.');
          av.append(document.createTextNode([x ? 'Xeque!' : '', V.of ? quem(V.of) + ' ofereceu empate.' : V.rc === hist.length ? 'Empate recusado.' : '', fila].join(' ')));
          if (c) {
            if (V.of !== meu) bts.append(bt('Empate', 'ghost', () => manda1('empate'), 'Propor empate'));
            const certo = performance.now() < desisteAte;
            bts.append(bt(certo ? 'Certeza?' : 'Desistir', 'ghost', () => { if (performance.now() < desisteAte) { desisteAte = 0; manda1('desiste'); } else { desisteAte = performance.now() + 4000; desenha(); T.push(setTimeout(() => { if (!fechado) desenha(); }, 4100)); } }));
          }
        }
      }
      bts.append(bt('Virar', 'ghost', () => { virado = -embaixo(); noTab.forEach((o) => o.e.classList.add('mao')); desenha(); tab.offsetWidth; noTab.forEach((o) => o.e.classList.remove('mao')); }, 'Virar o tabuleiro'));
      const bs = bt('Skins', 'ghost', () => abreSkins(true), 'Trocar o tabuleiro e as peças na sua tela'); bs.dataset.sk = 1; bts.append(bs);
      info.replaceChildren(av, bts);
      lista.scrollTop = lista.scrollHeight; lista.scrollLeft = lista.scrollWidth;
      if (pede) {
        const d = el('div'); [Q, R, B, N].forEach((t) => { const b = el('button'); b.type = 'button'; b.innerHTML = svg(t * vp.t); b.title = 'Virar ' + NOMES[t]; b.setAttribute('aria-label', b.title); b.onclick = (e) => { e.stopPropagation(); joga(pede[0], pede[1], t); }; d.append(b); });
        prom.replaceChildren(d); prom.onclick = () => { if (performance.now() - abriuProm > 350) { pede = null; sel = -1; desenha(); } };   // o toque que abriu não fecha
        if (!prom.isConnected) { abriuProm = performance.now(); tab.append(prom); d.firstChild.focus({ preventScroll: true }); }
      } else prom.remove();
    }
    function desenha() {
      if (fechado || !V) return;
      const t = V.f === 'lobby' ? 'lobby' : 'jogo';
      const m = JSON.stringify([V.f, V.b, V.p, V.nb, V.np, V.nv, V.tp, V.of, V.rc, V.r, V.j, hist.join(' '), pede, pre, caiu, virado, skins, performance.now() < desisteAte]);
      if (m === marca) { tempos(); return; }   // só o relógio mudou: não refaz os botões (um clique no meio se perderia)
      marca = m;
      const f = document.activeElement, foi = f && raiz.contains(f) && /jg-(btn|chip)/.test(f.className) ? f.textContent : '';
      if (t === 'lobby') lobby(); else partida();
      tela = t;
      if (foi) { const b = [...raiz.querySelectorAll('.jg-btn, .jg-chip')].find((x) => x.textContent === foi); if (b) b.focus({ preventScroll: true }); }
      else if (skins && amostras.contains(f)) f.focus({ preventScroll: true });
      ctx.setStatus(t === 'lobby' ? 'escolhendo lugares' : V.f === 'fim' ? placar() : minha() ? 'sua vez' : !cor() ? 'assistindo' : 'vez do outro');
    }

    S.msg = (from, a, d) => { if (fechado) return; if (a === 'st') { if (from === ctx.master && !ctx.isMaster) recebe(d); } else if (ctx.isMaster) mestre(from, a, d); };
    S.resync = () => { if (M) manda(); };
    S.volta = () => { Z.le(); Z.veste(raiz); if (amostras) amostras.remove(); amostras = null; skins = false; vestiu(); desenha(); };   // fechou o analisador, onde também dá para trocar a skin
    S.jogando = () => !!V && V.f === 'jogo' && !!cor() && !!V.b && !!V.p;
    S.fim = () => { fechado = true; T.forEach((t) => { clearInterval(t); clearTimeout(t); }); clearTimeout(envio); clearTimeout(sumiu); css.remove(); };
    if (ctx.isMaster) manda();
    else { raiz.append(el('div', 'jg-muted jg-center', 'Entrando no jogo...')); const oi = (n) => { if (!fechado && !V && n) { ctx.toMaster('oi'); T.push(setTimeout(() => oi(n - 1), 1500)); } }; oi(8); }
  }

  window.CZJogoXadrez = {
    start,
    onMsg: (ctx, from, a, d) => ctx.state && ctx.state.msg(from, a, d),
    resync: (ctx) => ctx.state.resync(),
    jogando: (ctx) => ctx.state.jogando(),
    volta: (ctx) => ctx.state.volta(),
    destroy: (ctx) => ctx.state.fim(),
    motor: { deFen, inicio, legais, faz, desfaz, txt, nota, xeque, pensa, chave, semMaterial },   // usado pelos testes
  };
})();
