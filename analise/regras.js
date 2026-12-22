// Regras do xadrez: posição, lances legais, FEN e notação. Não mexe na tela e não depende de nada.
// Tabuleiro 0x88: casa = linha * 16 + coluna (linha 0 = fileira 1). Brancas positivas, pretas negativas.
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const PULO = [-33, -31, -18, -14, 14, 18, 31, 33], RETO = [-16, -1, 1, 16], DIAG = [-17, -15, 15, 17], TODOS = RETO.concat(DIAG);
const LETRA = { p: P, n: N, b: B, r: R, q: Q, k: K };
export const PT = ['', '', 'C', 'B', 'T', 'D', 'R'], EN = ['', '', 'N', 'B', 'R', 'Q', 'K'];   // letras das peças em português e no PGN
export const nome = (s) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
export const casa = (t) => (t.charCodeAt(1) - 49) * 16 + t.charCodeAt(0) - 97;
export const FEN0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// lance = de | para << 7 | promoção << 14
export const de = (m) => m & 127, para = (m) => (m >> 7) & 127, promo = (m) => m >> 14;
const mk = (a, z, pr) => a | z << 7 | (pr || 0) << 14;
export const paraUci = (m) => nome(de(m)) + nome(para(m)) + (promo(m) ? ' nbrq'[promo(m) - 1] : '');

export function deFen(fen) {
  const [tab, vez = 'w', roque = '-', ep = '-', meio = '0', num = '1'] = String(fen || '').trim().split(/\s+/);
  const p = { b: new Int8Array(128), t: vez === 'b' ? -1 : 1, c: 0, e: -1, h: Math.max(0, parseInt(meio, 10) || 0), n: Math.max(1, parseInt(num, 10) || 1), k: [-1, -1], u: [] };
  const linhas = tab.split('/'), b = p.b;
  if (linhas.length !== 8) throw new Error('posição inicial (FEN) inválida');
  linhas.forEach((l, i) => {
    let f = 0; const r = 7 - i;
    for (const ch of l) {
      if (ch >= '1' && ch <= '8') { f += +ch; continue; }
      const x = LETRA[ch.toLowerCase()], pt = ch === ch.toLowerCase(), s = r * 16 + f++;
      if (!x || f > 8 || (x === P && (r === 0 || r === 7)) || (x === K && p.k[+pt] >= 0)) throw new Error('posição inicial (FEN) inválida');
      b[s] = pt ? -x : x; if (x === K) p.k[+pt] = s;
    }
    if (f !== 8) throw new Error('posição inicial (FEN) inválida');
  });
  if (p.k[0] < 0 || p.k[1] < 0 || xeque(p, -p.t)) throw new Error('posição inicial (FEN) inválida');
  // só vale o roque de quem ainda está com rei e torre no lugar
  [['K', 1, 4, 7, 1], ['Q', 2, 4, 0, 1], ['k', 4, 116, 119, -1], ['q', 8, 116, 112, -1]].forEach(([l, bit, rei, torre, cor]) => { if (roque.includes(l) && b[rei] === K * cor && b[torre] === R * cor) p.c |= bit; });
  if (/^[a-h][36]$/.test(ep)) { const s = casa(ep); if (!b[s] && b[s - 16 * p.t] === -P * p.t && s >> 4 === (p.t > 0 ? 5 : 2)) p.e = s; }
  return p;
}
export const inicio = () => deFen(FEN0);
export const copia = (p) => ({ ...p, b: p.b.slice(), k: p.k.slice(), u: [] });
export function paraFen(p, num = p.n) {
  let s = '';
  for (let r = 7; r >= 0; r--) {
    let v = 0;
    for (let f = 0; f < 8; f++) { const x = p.b[r * 16 + f]; if (!x) { v++; continue; } if (v) s += v; v = 0; const l = ' pnbrqk'[Math.abs(x)]; s += x > 0 ? l.toUpperCase() : l; }
    if (v) s += v; if (r) s += '/';
  }
  return s + (p.t > 0 ? ' w ' : ' b ') + (['K', 'Q', 'k', 'q'].filter((_, i) => p.c >> i & 1).join('') || '-') + ' ' + (p.e >= 0 ? nome(p.e) : '-') + ' ' + p.h + ' ' + num;
}

export function atacada(p, s, lado) {   // a casa s está atacada pelo lado (1 = brancas)?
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
export const xeque = (p, lado = p.t) => atacada(p, p.k[lado > 0 ? 0 : 1], -lado);

function gera(p) {   // lances possíveis sem olhar se o próprio rei fica em xeque
  const b = p.b, t = p.t, L = [];
  const peao = (a, z) => { if (z >> 4 === (t > 0 ? 7 : 0)) L.push(mk(a, z, Q), mk(a, z, N), mk(a, z, R), mk(a, z, B)); else L.push(mk(a, z)); };
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; }
    const x = b[s] * t; if (x <= 0) continue;
    if (x === P) {
      const z = s + 16 * t;
      if (!b[z]) { peao(s, z); if (s >> 4 === (t > 0 ? 1 : 6) && !b[z + 16 * t]) L.push(mk(s, z + 16 * t)); }
      for (let d = 15; d < 18; d += 2) { const c = s + d * t; if (!(c & 0x88) && (b[c] * t < 0 || c === p.e)) peao(s, c); }
      continue;
    }
    for (const d of x === N ? PULO : x === B ? DIAG : x === R ? RETO : TODOS) {
      let z = s + d;
      while (!(z & 0x88)) {
        const y = b[z] * t;
        if (y > 0) break;
        L.push(mk(s, z));
        if (y < 0 || x === N || x === K) break;
        z += d;
      }
    }
    if (x === K) {
      const cor = t > 0 ? 0 : 2;
      if (p.c >> cor & 1 && !b[s + 1] && !b[s + 2] && !atacada(p, s, -t) && !atacada(p, s + 1, -t)) L.push(mk(s, s + 2));
      if (p.c >> cor & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !atacada(p, s, -t) && !atacada(p, s - 1, -t)) L.push(mk(s, s - 2));
    }
  }
  return L;
}
const ROQUE = { 4: 3, 7: 1, 0: 2, 116: 12, 119: 4, 112: 8 };   // mexeu (ou perdeu a torre) nessa casa: perde esses roques
export function faz(p, m) {   // devolve false (e desfaz) se deixar o próprio rei em xeque
  const b = p.b, t = p.t, a = de(m), z = para(m), x = b[a], cap = b[z];
  p.u.push([m, x, cap, p.c, p.e, p.h]);
  b[z] = promo(m) ? promo(m) * t : x; b[a] = 0;
  if (x === P * t && z === p.e) b[z - 16 * t] = 0;
  if (x === K * t) {
    p.k[t > 0 ? 0 : 1] = z;
    if (z - a === 2) { b[a + 1] = b[a + 3]; b[a + 3] = 0; } else if (a - z === 2) { b[a - 1] = b[a - 4]; b[a - 4] = 0; }
  }
  p.c &= ~((ROQUE[a] || 0) | (ROQUE[z] || 0));
  p.e = x === P * t && Math.abs(z - a) === 32 ? (a + z) / 2 : -1;
  p.h = cap || x === P * t ? 0 : p.h + 1;
  if (t < 0) p.n++;
  p.t = -t;
  if (xeque(p, t)) { desfaz(p); return false; }
  return true;
}
export function desfaz(p) {
  const [m, x, cap, c, e, h] = p.u.pop(), b = p.b, t = p.t = -p.t, a = de(m), z = para(m);
  b[a] = x; b[z] = cap; p.c = c; p.e = e; p.h = h; if (t < 0) p.n--;
  if (x === P * t && z === e) b[z - 16 * t] = -P * t;
  if (x === K * t) {
    p.k[t > 0 ? 0 : 1] = a;
    if (z - a === 2) { b[a + 3] = b[a + 1]; b[a + 1] = 0; } else if (a - z === 2) { b[a - 4] = b[a - 1]; b[a - 1] = 0; }
  }
}
export const legais = (p) => gera(p).filter((m) => faz(p, m) && (desfaz(p), true));

// identifica a posição (para repetição e aberturas): a casa de en passant só conta se der mesmo para capturar
export function chave(p) {
  const ep = p.e >= 0 && legais(p).some((m) => para(m) === p.e && Math.abs(p.b[de(m)]) === P);
  return paraFen(p).split(' ').slice(0, 3).join(' ') + (ep ? ' ' + nome(p.e) : '');
}
export function semMaterial(p) {   // ninguém mais consegue dar mate
  let leve = 0, cav = 0; const bispos = new Set();
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) continue;
    const x = Math.abs(p.b[s]);
    if (x === P || x === R || x === Q) return false;
    if (x === N) { cav++; leve++; }
    if (x === B) { bispos.add(((s >> 4) + s) & 1); leve++; }
  }
  return leve < 2 || (!cav && bispos.size === 1);
}

export function san(p, m, letras = PT, ls = legais(p)) {
  const a = de(m), z = para(m), x = Math.abs(p.b[a]);
  let s;
  if (x === K && Math.abs(z - a) === 2) s = z > a ? 'O-O' : 'O-O-O';
  else {
    const cap = p.b[z] || (x === P && z === p.e);
    if (x === P) s = cap ? nome(a)[0] : '';
    else {
      s = letras[x];
      const ig = ls.filter((o) => para(o) === z && de(o) !== a && Math.abs(p.b[de(o)]) === x);
      if (ig.length) s += ig.every((o) => (de(o) & 7) !== (a & 7)) ? nome(a)[0] : ig.every((o) => de(o) >> 4 !== a >> 4) ? nome(a)[1] : nome(a);
    }
    s += (cap ? 'x' : '') + nome(z) + (promo(m) ? '=' + letras[promo(m)] : '');
  }
  faz(p, m); if (xeque(p)) s += legais(p).length ? '+' : '#'; desfaz(p);
  return s;
}
// Lê um lance escrito (Nf3, exd5, O-O, e8=Q, Ng1f3...). "letras" diz como as peças são chamadas. Devolve 0 se não for possível.
export function lerSan(p, texto, letras = EN, ls = legais(p)) {
  const t = texto.replace(/[+#!?]+$/g, '').replace(/^0-0-0$|^o-o-o$/, 'O-O-O').replace(/^0-0$|^o-o$/, 'O-O');
  if (t === 'O-O' || t === 'O-O-O') return ls.find((m) => Math.abs(p.b[de(m)]) === K && para(m) - de(m) === (t === 'O-O' ? 2 : -2)) || 0;
  const r = new RegExp('^([' + letras.slice(2).join('') + '])?([a-h])?([1-8])?[x:-]?([a-h][1-8])(?:=?\\(?([' + letras.slice(2, 6).join('') + '])\\)?)?$').exec(t);
  if (!r) return 0;
  const x = r[1] ? letras.indexOf(r[1]) : P, z = casa(r[4]), pr = r[5] ? letras.indexOf(r[5]) : 0;
  let c = ls.filter((m) => para(m) === z && Math.abs(p.b[de(m)]) === x && (!r[2] || nome(de(m))[0] === r[2]) && (!r[3] || nome(de(m))[1] === r[3]));
  if (c.length && promo(c[0])) c = c.filter((m) => promo(m) === (pr || Q)); else if (pr) return 0;
  return c.length === 1 ? c[0] : 0;
}
export const lerUci = (p, u, ls = legais(p)) => ls.find((m) => paraUci(m) === u) || 0;
