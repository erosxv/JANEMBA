// Jogo "Mira": treino de mira com a sensibilidade do CS. Só é baixado quando a pessoa abre, cada um joga quando quiser
// e fechar desliga tudo: para o desenho, solta o mouse, remove os eventos, a página e o próprio código.
// Na sala passam só as pontuações: oi (cheguei), eu (meus recordes e o sorteio), p (pontos), sai (fechei).
(function () {
'use strict';
const CSS = `
.cz-mira { --line:#262b34; --txt:#eaeaea; --mut:#8a979b; --aqua:#00bdbd; --aqua-hi:#22d3d3; --gold:#f5c000; --ink:#05080a; --win:#15181e; line-height:1.4; overflow:hidden; border-radius:0 0 15px 15px; }
.cz-mira * { box-sizing:border-box; } .cz-mira button { font-family:inherit; cursor:pointer; border:0; } .cz-mira button:focus-visible { outline:2px solid var(--aqua-hi); outline-offset:2px; }
.cz-mira .body { display:grid; grid-template-columns:minmax(0,1fr) 190px; }
.cz-mira .stop { position:absolute; z-index:2; top:8px; right:8px; padding:6px 14px; border-radius:99px; background:rgba(34,40,43,.9); color:#eaeaea; font-weight:700; }
.cz-mira .fps { position:absolute; left:8px; bottom:6px; color:var(--mut); font-size:11px; pointer-events:none; font-variant-numeric:tabular-nums; }
.cz-mira .play { min-width:0; }
.cz-mira .hud { display:grid; grid-template-columns:repeat(4,1fr); padding:10px 14px; font-variant-numeric:tabular-nums; }
.cz-mira .hud span { color:var(--mut); font-size:12px; }
.cz-mira .hud b { display:block; color:var(--txt); font-size:20px; line-height:1.15; }
.cz-mira .hud .hot b { color:var(--gold); }
.cz-mira .time { height:3px; background:var(--line); }
.cz-mira .time i { display:block; height:100%; background:var(--aqua); transform-origin:left; }
.cz-mira .arena { position:relative; aspect-ratio:16/9; background:#0b0d10; }
.cz-mira canvas { display:block; width:100%; height:100%; touch-action:none; cursor:crosshair; user-select:none; }
.cz-mira .over { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; gap:14px; padding:16px; text-align:center; background:rgba(11,13,16,.86); }
.cz-mira .over[hidden] { display:none; }
.cz-mira .over h2 { margin:0; font-size:26px; }
.cz-mira .over p { margin:0; max-width:400px; color:#b8c2c5; }
.cz-mira .over.count { background:none; pointer-events:none; font-size:84px; font-weight:800; color:var(--aqua-hi); }
.cz-mira .go { padding:11px 24px; border-radius:99px; background:var(--aqua); color:var(--ink); font-size:15px; font-weight:800; }
.cz-mira .go:hover { background:var(--aqua-hi); }
.cz-mira .stats { display:flex; gap:26px; flex-wrap:wrap; justify-content:center; font-variant-numeric:tabular-nums; }
.cz-mira .stats span { color:var(--mut); font-size:12px; }
.cz-mira .stats b { display:block; font-size:24px; color:var(--txt); }
.cz-mira .side { border-left:1px solid var(--line); padding:12px; }
.cz-mira .side h3 { margin:0 0 8px; font-size:13px; color:var(--mut); }
.cz-mira .rank { position:relative; }
.cz-mira .rk { position:absolute; left:0; right:0; display:flex; gap:8px; align-items:center; height:34px; padding:0 10px; border-radius:9px; transition:transform .25s ease; font-variant-numeric:tabular-nums; }
.cz-mira .rk.me { background:rgba(0,189,189,.14); color:var(--aqua-hi); font-weight:800; }
.cz-mira .rk i { font-style:normal; color:var(--mut); width:12px; }
.cz-mira .rk span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cz-mira .side p { margin:12px 0 0; color:var(--mut); font-size:12px; }
@media (max-width:700px) { .cz-mira .body { grid-template-columns:1fr; }
.cz-mira .arena { aspect-ratio:4/5; }
.cz-mira .side { border-left:0; border-top:1px solid var(--line); }
.cz-mira .hud b { font-size:17px; }
}
@media (prefers-reduced-motion:reduce) { .cz-mira .rk { transition:none; }
}
.cz-mira .arena.menu { aspect-ratio:auto !important; min-height:420px; display:grid; }
.cz-mira .arena > canvas { position:absolute; inset:0; }
.cz-mira .arena.menu > canvas { opacity:.45; }
.cz-mira .arena.menu .over:not(.count) { position:relative; inset:auto; padding:22px 16px; }
.cz-mira .play:fullscreen .arena.menu { overflow:auto; }
.cz-mira .seg { display:flex; flex-wrap:wrap; justify-content:center; gap:4px; }
.cz-mira .seg button { padding:8px 14px; border-radius:99px; background:transparent; color:#b8c2c5; font-weight:700; }
.cz-mira .seg button:hover { background:#22282b; }
.cz-mira .seg button[aria-pressed=true] { background:var(--aqua); color:var(--ink); }
.cz-mira .seg.sm button { padding:5px 12px; font-size:13px; }
.cz-mira .seg.sm button[aria-pressed=true] { background:rgba(0,189,189,.18); color:var(--aqua-hi); }
.cz-mira .cfg { display:flex; gap:10px; flex-wrap:wrap; justify-content:center; align-items:end; text-align:left; }
.cz-mira .cfg label { display:grid; gap:4px; color:var(--mut); font-size:12px; }
.cz-mira .cfg input:not([type=checkbox]), .cz-mira .cfg select { height:36px; padding:0 10px; border:1px solid #2f3540; border-radius:9px; background:#15181e; color:var(--txt); font:inherit; font-size:15px; }
.cz-mira .cfg input:not([type=checkbox]) { width:120px; }
.cz-mira .cfg input:focus, .cz-mira .cfg select:focus { outline:2px solid var(--aqua); border-color:transparent; }
.cz-mira .cfg label.ck { display:flex; align-items:center; gap:7px; height:36px; color:var(--txt); font-size:13px; }
.cz-mira .ck input { accent-color:var(--aqua); width:16px; height:16px; }
.cz-mira .row { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; }
.cz-mira .ghost { padding:11px 18px; border-radius:99px; background:transparent; color:var(--aqua-hi); font-weight:800; }
.cz-mira .ghost:hover { background:rgba(0,189,189,.12); }
.cz-mira .warn { color:var(--gold) !important; font-size:13px; }
.cz-mira .warn:empty { display:none; }
.cz-mira .sw { display:flex; gap:8px; }
.cz-mira .sw button { width:30px; height:30px; border-radius:50%; border:3px solid transparent; background-clip:padding-box; }
.cz-mira .sw button[aria-pressed=true] { border-color:#fff; }
.cz-mira [data-i="xp"] { width:220px; height:130px; border-radius:12px; border:1px solid #2f3540; cursor:default; }
.cz-mira .fx2 { display:flex; gap:20px; align-items:center; justify-content:center; flex-wrap:wrap; text-align:left; }
.cz-mira .fx2 p { max-width:270px; }
.cz-mira [data-i="map"] { width:170px; height:170px; flex:none; cursor:default; }
.cz-mira .fld { display:grid; gap:6px; justify-items:center; color:var(--mut); font-size:12px; }
.cz-mira input[type=range] { accent-color:var(--aqua); width:220px; }
.cz-mira .side h3:not(:first-child) { margin-top:20px; }
.cz-mira .rec { display:flex; justify-content:space-between; padding:3px 0; font-variant-numeric:tabular-nums; }
.cz-mira .rec span { color:var(--mut); }
.cz-mira .hud i { font-style:normal; }
.cz-mira .play:fullscreen { display:flex; flex-direction:column; background:var(--win); }
.cz-mira .play:fullscreen .arena { flex:1; aspect-ratio:auto !important; min-height:0; }
.cz-mira.calm .hud, .cz-mira.calm .time, .cz-mira.calm .side { display:none; }
.cz-mira.calm .body { display:block; }
.cz-mira [hidden] { display:none !important; }
`;
const HTML = `<div class="body">
    <div class="play" data-i="play">
      <div class="hud"><span><i data-i="lP">Pontos</i><b data-i="hP">0</b></span><span><i data-i="lA"></i><b data-i="hA">—</b></span><span data-i="hCw"><i data-i="lC"></i><b data-i="hC">0</b></span><span><i data-i="lT"></i><b data-i="hT">30</b></span></div>
      <div class="time"><i data-i="bar"></i></div>
      <div class="arena menu" data-i="arena"><canvas data-i="cv"></canvas><button class="stop" data-i="stop" hidden>Parar</button><span class="fps" data-i="fps"></span>
        <div class="over" data-i="start">
          <div class="seg" data-i="modos"></div>
          <p data-i="how"></p>
          <div class="seg sm" data-i="difs"></div>
          <div class="cfg" data-i="cfg">
            <label>Sensibilidade do CS<input data-i="sens" inputmode="decimal" autocomplete="off"></label>
            <label>DPI do mouse<input data-i="dpi" inputmode="numeric" autocomplete="off"></label>
            <label>Tela do CS<select data-i="asp"><option value="n">16:9 ou 16:10</option><option value="s">4:3 esticado</option></select></label>
            <label class="ck"><input type="checkbox" data-i="full"> Tela cheia</label>
          </div>
          <div class="cfg">
            <label>Quadros por segundo<select data-i="lim"><option value="0">Máximo do monitor</option><option value="240">240 fps</option><option value="180">180 fps</option><option value="144">144 fps</option><option value="120">120 fps</option><option value="60">60 fps (mais leve)</option></select></label>
            <label class="ck"><input type="checkbox" data-i="som"> Som</label>
          </div>
          <p data-i="turn"></p><p class="warn" data-i="warn"></p>
          <div class="row"><button class="go" data-i="goBtn">Jogar</button><button class="ghost" data-i="xBtn">Escolher mira</button><button class="ghost" data-i="calBtn">Conferir giro</button></div>
        </div>
        <div class="over" data-i="xh" hidden><h2>Sua mira</h2><canvas data-i="xp"></canvas>
          <div class="seg sm" data-i="xf"></div><div class="sw" data-i="xc"></div>
          <label class="fld">Tamanho<input type="range" data-i="xt" min="1" max="10" step="1"></label>
          <button class="go" data-i="xOk">Pronto</button></div>
        <div class="over" data-i="cal" hidden><h2 data-i="cT"></h2><p data-i="cP"></p><div class="row"><button class="go" data-i="cOk">Está igual</button><button class="ghost" data-i="cFix">Isto foi uma volta inteira no CS</button><button class="ghost" data-i="cNo">Conferir de novo</button></div></div>
        <div class="over count" data-i="count" hidden></div>
        <div class="over" data-i="end" hidden><h2 data-i="eT"></h2><div class="stats" data-i="eS"></div><p data-i="eB"></p><div class="fx2" data-i="eF"><canvas data-i="map"></canvas><p data-i="eM"></p></div>
          <div class="row"><button class="go" data-i="again">Jogar de novo</button><button class="ghost" data-i="cfgBtn">Trocar modo</button></div></div>
      </div>
    </div>
    <div class="side"><h3 data-i="kT"></h3><div class="rank" data-i="rank"></div><p data-i="kP"></p><h3 data-i="rT"></h3><div data-i="recs"></div></div>
  </div>`;
function abre(ctx) {
const fim = new AbortController(), estilo = document.createElement('style'), raiz = document.createElement('div'); let fechado = false;
estilo.textContent = CSS; document.head.append(estilo); raiz.className = 'cz-mira'; raiz.innerHTML = HTML; ctx.body.style.padding = 0; ctx.body.append(raiz);
const nos = {}, $ = (id) => nos[id] || (nos[id] = raiz.querySelector('[data-i="' + id + '"]')), cv = $('cv'), cx = cv.getContext('2d', { alpha: false });
const ouve = (alvo, ev, f) => alvo.addEventListener(ev, f, { signal: fim.signal });   // tudo isto some de uma vez ao fechar
const tx = (id, v) => { v = String(v); const n = $(id); if (n._v !== v) { n._v = v; n.textContent = v; } };   // só mexe na página quando o número muda
const DUR = 30000, RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FPS = matchMedia('(any-pointer: fine)').matches && !!cv.requestPointerLock;   // celular: toca direto no alvo
// CS: cada passo do mouse gira sensibilidade x 0,022 grau (m_yaw e m_pitch); a visão tem 73,74 graus na vertical (90 na horizontal em 4:3)
const YAW = 0.022, TANV = 0.75, TRIES = 8;
const MODOS = {
  rapido: ['Clique rápido', 'Acerte cada bola antes que ela suma. Quanto mais rápido, mais pontos. Errar custa 20 pontos.'],
  precisao: ['Precisão', 'O alvo vai encolhendo. Quanto mais perto do centro você acertar, mais pontos. Errar custa 40 pontos.'],
  seguir: ['Seguir o alvo', FPS ? 'Mantenha a mira em cima do alvo enquanto ele anda. Não precisa clicar.' : 'Mantenha o dedo em cima do alvo enquanto ele anda.'],
  reflexo: ['Reflexo', 'Quando a tela ficar clara, clique o mais rápido que conseguir. São ' + TRIES + ' tentativas, e clicar antes custa 200 pontos.'],
};
MODOS.calmo = ['Tranquilo', FPS ? 'Uma bola por vez, no seu ritmo. Sem tempo, sem pontos e sem placar. Aperte Esc quando quiser parar.' : 'Uma bola por vez, no seu ritmo. Sem tempo, sem pontos e sem placar.'];
const DIFS = { facil: ['Fácil', 1.35, 1.3, .7], normal: ['Normal', 1, 1, 1], dificil: ['Difícil', .68, .75, 1.45] };   // nome, tamanho, tempo, velocidade
const FORMAS = { cruz: 'Cruz', cruzponto: 'Cruz com ponto', ponto: 'Ponto', circulo: 'Círculo' };
const CORES = { '#7cff6b': 'verde', '#22d3d3': 'aqua', '#ffe14a': 'amarelo', '#ff5ad0': 'rosa', '#ff5a5a': 'vermelho', '#ffffff': 'branco' };
let W = 0, H = 0, S = null, ac = null, quadro = 0, prox = 0, nq = 0, tq = 0, looking = false, busy = false, raw = true, mode = '', spin = 0, cam = { y: 0, p: 0 }, touch = null;
const cfg = Object.assign({ sens: 1, dpi: 800, asp: 'n', full: true, fix: 1, modo: 'rapido', dif: 'normal', xf: 'cruz', xc: '#7cff6b', xt: 4, fps: 0, som: false, rec: {} }, (() => { try { return JSON.parse(localStorage.getItem('callzinha.mira') || '{}'); } catch (e) { return {}; } })());
if (!MODOS[cfg.modo]) cfg.modo = 'rapido';
if (!DIFS[cfg.dif]) cfg.dif = 'normal';
const save = () => { try { localStorage.setItem('callzinha.mira', JSON.stringify(cfg)); } catch (e) {} };
const br = (n, d) => n.toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sharp = (c, w, h) => { const d = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'); c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); return x; };
function fit() { const r = $('arena').getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; sharp(cv, W, H); draw(performance.now()); }

// ---------- câmera ----------
const fy = () => H / 2 / TANV, fx = () => cfg.asp === 's' ? W / 2 : fy();
const dir = (y, p) => [Math.sin(y * RAD) * Math.cos(p * RAD), Math.sin(p * RAD), Math.cos(y * RAD) * Math.cos(p * RAD)];
function view(v) {   // mundo -> câmera
  const cy = Math.cos(cam.y * RAD), sy = Math.sin(cam.y * RAD), cp = Math.cos(cam.p * RAD), sp = Math.sin(cam.p * RAD);
  const x = v[0] * cy - v[2] * sy, z = v[0] * sy + v[2] * cy;
  return [x, v[1] * cp - z * sp, v[1] * sp + z * cp];
}
const scr = (c) => ({ x: W / 2 + c[0] / c[2] * fx(), y: H / 2 - c[1] / c[2] * fy() });
function turn(dx, dy) { const k = cfg.sens * YAW * cfg.fix; cam.y += dx * k; spin += dx * k; cam.p = Math.max(-89, Math.min(89, cam.p - dy * k)); }
// sala vazia só com linhas: dá a noção de giro e custa quase nada para desenhar
const ROOM = (() => {
  const l = [], X = 8, Z = 8, B = -2.2, T = 4.2;
  for (let i = -8; i <= 8; i += 2) l.push([[i, B, -Z], [i, B, Z]], [[-X, B, i], [X, B, i]], [[i, B, Z], [i, T, Z]], [[i, B, -Z], [i, T, -Z]], [[X, B, i], [X, T, i]], [[-X, B, i], [-X, T, i]]);
  for (const h of [B, -.07, 2.07, T]) l.push([[-X, h, Z], [X, h, Z]], [[-X, h, -Z], [X, h, -Z]], [[X, h, -Z], [X, h, Z]], [[-X, h, -Z], [-X, h, Z]]);
  return l;
})();
function room() {
  cx.strokeStyle = '#1c252a'; cx.lineWidth = 1; cx.beginPath();
  for (const [p, q] of ROOM) {
    let a = view(p), b = view(q); const N = .05;
    if (a[2] < N && b[2] < N) continue;
    if (a[2] < N || b[2] < N) { const k = (N - a[2]) / (b[2] - a[2]), m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, N]; if (a[2] < N) a = m; else b = m; }
    const u = scr(a), v = scr(b); cx.moveTo(u.x, u.y); cx.lineTo(v.x, v.y);
  }
  cx.stroke();
}

// ---------- alvos (a mesma semente dá os mesmos alvos para todo mundo da sala) ----------
function spot(o, far) {
  const g = S.r; let y, p, k = 0;
  do { y = g(); p = g(); if (FPS) { y = y * 56 - 28; p = p * 24 - 9; } } while (o && Math.hypot(y - o.y, p - o.p) < far && ++k < 20);
  return { y, p };
}
function near(o) {   // Tranquilo: a próxima bola nasce perto da anterior, para não precisar girar rápido
  let b, d, k = 0; const [lo, hi] = FPS ? [7, 15] : [.2, .42];
  do { b = spot(); d = Math.hypot(b.y - o.y, b.p - o.p); } while ((d < lo || d > hi) && ++k < 60);
  return b;
}
function next(now) {
  const [, sz, tm] = DIFS[cfg.dif], el = (now - S.t0) / DUR, calmo = S.m === 'calmo', at = calmo && S.t ? near(S.t) : spot(S.t, FPS ? 8 : .22);
  const t = S.t = Object.assign(at, { born: now });
  if (calmo) { t.s0 = FPS ? 3 : .055; t.life = Infinity; }
  else if (S.m === 'precisao') { t.s0 = (FPS ? 3.6 : .062) * sz; t.life = (FPS ? 2400 : 2000) * tm; }
  else { t.s0 = (FPS ? 2.5 : .043) * sz; t.life = (FPS ? 1900 - 500 * el : 1500 - 450 * el) * tm; }
  t.size = t.s0; S.from = { y: cam.y, p: cam.p };
}
function walk(now) {   // Seguir: curva suave entre pontos sorteados, em função só do tempo (não depende dos quadros por segundo)
  const T = (now - S.t0) / 1000, P = S.path, v = (FPS ? 21 : .4) * DIFS[cfg.dif][3];
  while (P.length < 3 || P[P.length - 2].t < T + .1) { const a = P[P.length - 1], b = spot(a, FPS ? 10 : .25); b.t = a ? a.t + Math.hypot(b.y - a.y, b.p - a.p) / v : 0; P.push(b); }
  let i = 0; while (P[i + 1].t < T) i++;
  const a = P[i], b = P[i + 1], o = P[i - 1] || a, n = P[i + 2] || b, h = b.t - a.t, u = (T - a.t) / h, u2 = u * u, u3 = u2 * u, r = {};
  for (const k of ['y', 'p']) { const m0 = (b[k] - o[k]) / (b.t - o.t) * h, m1 = (n[k] - a[k]) / (n.t - a.t) * h; r[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1; }
  const old = S.t; S.t = { y: r.y, p: r.p, born: 0, life: 1, size: (FPS ? 2.6 : .05) * DIFS[cfg.dif][1], vy: old ? r.y - old.y : 0, vp: old ? r.p - old.p : 0 };
}
const shrink = (now) => { if (S.m === 'precisao') S.t.size = S.t.s0 * Math.max(.15, 1 - .85 * (now - S.t.born) / S.t.life); };
function place(t) {   // onde o alvo está na tela (null = atrás da câmera)
  if (!FPS) { const u = Math.sqrt(W * H), r = t.size * u, m = .085 * u + 4; return { x: m + t.y * (W - 2 * m), y: m + t.p * (H - 2 * m), r, e: 1 }; }
  const c = view(dir(t.y, t.p)); if (c[2] < .1) return null;
  const q = scr(c); q.r = Math.tan(t.size * RAD) * fy() / c[2]; q.e = 1; return q;   // redonda também em 4:3 esticado
}
// distância da mira até o centro do alvo, em raios do alvo (menor que 1 = em cima). dx > 0: mira à direita; dy > 0: acima
function off(at) {
  const t = S.t;
  if (!FPS) { const q = place(t), r = q.r + 8; return { dx: (at.x - q.x) / r, dy: (q.y - at.y) / r }; }
  const q = place(t); if (q) return { dx: (W / 2 - q.x) / q.r, dy: (q.y - H / 2) / q.r };   // acerta exatamente a bola que aparece na tela
  const c = view(dir(t.y, t.p)), l = Math.hypot(c[0], c[1]), a = Math.atan2(l, c[2]) / RAD / t.size;
  return { dx: -c[0] / (l || 1) * a, dy: -c[1] / (l || 1) * a };
}
const mult = () => S.c >= 20 ? 2 : S.c >= 10 ? 1.5 : S.c >= 5 ? 1.2 : 1;
function beep(f, d) {
  if (!cfg.som) return; ac = ac || new AudioContext();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = f; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function pop(at, txt, col) { S.fx.push({ at: Object.assign({}, at), txt, col, t: performance.now() }); if (S.fx.length > 12) S.fx.shift(); }
function shoot(x, y) {
  if (!S || !S.on) return;
  const now = performance.now();
  if (S.m === 'reflexo') return react(now);
  if (S.m === 'calmo') {
    const o = off({ x, y }); if (Math.hypot(o.dx, o.dy) > 1) return;
    S.hits++; S.fx.push({ at: Object.assign({}, S.t), txt: '', t: now }); beep(520, .25); return next(now);
  }
  if (S.m === 'seguir' || now - S.t0 >= DUR) return;
  shrink(now);
  const t = S.t, o = off({ x, y }), d = Math.hypot(o.dx, o.dy), hit = d <= 1; S.shots++;
  if (FPS) { const my = t.y - S.from.y, mp = t.p - S.from.p; o.over = Math.hypot(my, mp) > t.s0 ? o.dx * my + o.dy * mp > 0 : null; }
  o.hit = hit; S.map.push(o);
  if (hit) {
    const ms = now - t.born; S.hits++; S.c++; S.mc = Math.max(S.mc, S.c); S.ms += ms;
    const base = S.m === 'precisao' ? 40 + 60 * (1 - d * t.size / t.s0) : (50 + 50 * Math.max(0, 1 - ms / t.life));
    const pts = Math.round(base * mult()); S.p += pts;
    pop(t, '+' + pts, '#22d3d3'); beep(620 + Math.min(S.c, 20) * 12, .09); next(now);
  } else {
    const lose = S.m === 'precisao' ? 40 : 20; S.p = Math.max(0, S.p - lose); S.c = 0;
    pop(FPS ? { y: cam.y, p: cam.p, size: .6 } : { px: x, py: y }, '-' + lose, '#ff6b6b'); beep(170, .12);
  }
  hud(now);
}

// ---------- reflexo ----------
function arm(now) { S.go = now + 1000 + S.r() * 2200; S.lit = 0; }
function react(now) {
  if (S.rest) return;
  if (!S.lit) { S.p = Math.max(0, S.p - 200); S.early++; S.msg = 'Cedo demais'; S.rest = now + 900; beep(170, .12); return hud(now); }
  tryDone(Math.min(1000, now - S.lit), now);
}
function tryDone(ms, now) {
  S.tries.push(ms); S.p += Math.round(1000 - ms); S.msg = ms >= 1000 ? 'Passou' : Math.round(ms) + ' ms'; S.lit = 0; S.rest = now + 900;
  beep(620, .09); hud(now);
}

// ---------- entrada ----------
const at = (e) => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
ouve(cv, 'pointerdown', (e) => { if (looking || !S || !mode) return; e.preventDefault(); touch = at(e); shoot(touch.x, touch.y); });
ouve(cv, 'pointermove', (e) => { if (touch && !looking) touch = at(e); });
for (const k of ['pointerup', 'pointercancel']) ouve(window, k, () => { touch = null; });
ouve(document, 'mousedown', (e) => { if (!looking) return; e.preventDefault(); if (mode === 'cal') stopCal(); else if (e.button === 0) shoot(); });
ouve(document, 'mousemove', (e) => { if (looking) turn(e.movementX, e.movementY); });
ouve(cv, 'contextmenu', (e) => e.preventDefault());
ouve(document, 'keydown', (e) => { if (e.key === 'Escape' && mode && !looking) quit(); });
// alguns navegadores nunca respondem a estes pedidos: depois do limite o jogo segue sem esperar
const within = (p, ms) => Promise.race([Promise.resolve(p), new Promise((_, no) => setTimeout(() => no(new Error('sem resposta')), ms))]);
async function lock() {
  try { await within(cv.requestPointerLock({ unadjustedMovement: true }), 1500); raw = true; }   // direto do mouse, sem a aceleração do Windows
  catch (e) { raw = false; try { await within(cv.requestPointerLock(), 1500); } catch (x) { return false; } }
  for (let i = 0; i < 40 && document.pointerLockElement !== cv; i++) await new Promise((r) => setTimeout(r, 25));
  // a tela cheia vem depois: ela gasta o clique da pessoa, e sem clique o navegador não deixa prender o mouse
  if (document.pointerLockElement === cv && cfg.full && mode !== 'cal' && !document.fullscreenElement) { try { await within($('play').requestFullscreen(), 1200); } catch (e) {} }
  return document.pointerLockElement === cv;
}
function quit() { tx('fps', ''); if (S && S.m === 'calmo' && S.on) return finish(); mode = ''; looking = false; if (S) { S.on = false; S.dead = true; } S = null; rank(); home('Você saiu da partida. Clique em Jogar para recomeçar.'); }
ouve(document, 'pointerlockchange', () => { looking = document.pointerLockElement === cv; if (!looking && mode && !busy) quit(); else if (looking && !mode) document.exitPointerLock(); });
const free = () => { tx('fps', ''); mode = ''; looking = false; if (document.pointerLockElement) document.exitPointerLock(); };

// ---------- desenho ----------
function labels(m) {
  const L = m === 'seguir' ? ['No alvo', 'Sem perder', 'Tempo'] : m === 'reflexo' ? ['Última', 'Média', 'Tentativa'] : ['Precisão', 'Sequência', 'Tempo'];
  $('lA').textContent = L[0]; $('lC').textContent = L[1]; $('lT').textContent = L[2];
}
function hud(now) {
  tx('hP', Math.round(S.p));
  const left = Math.max(0, DUR - (now - S.t0)), T = S.tries; let hot = false, k = left / DUR;
  if (S.m === 'reflexo') { tx('hA', T.length ? Math.round(T[T.length - 1]) + ' ms' : '—'); tx('hC', T.length ? Math.round(avg(T)) + ' ms' : '—'); tx('hT', Math.min(TRIES, T.length + 1) + '/' + TRIES); k = 1 - T.length / TRIES; }
  else {
    tx('hT', Math.ceil(left / 1000));
    if (S.m === 'seguir') { tx('hA', S.all > 200 ? Math.round(S.good / S.all * 100) + '%' : '—'); tx('hC', br(S.run / 1000, 1) + ' s'); hot = S.run > 2000; }
    else { const m = mult(); tx('hA', S.shots ? Math.round(S.hits / S.shots * 100) + '%' : '—'); tx('hC', S.c + (m > 1 ? '  x' + String(m).replace('.', ',') : '')); hot = m > 1; }
  }
  if (S.hot !== hot) { S.hot = hot; $('hCw').classList.toggle('hot', hot); } k = Math.round(k * 300) / 300; if (S.bar !== k) { S.bar = k; $('bar').style.transform = 'scaleX(' + k + ')'; }
}
const font = (n, b) => (b ? '800 ' : '') + n + 'px Nunito, "Segoe UI", sans-serif';
const disc = (q, r) => { cx.beginPath(); cx.ellipse(q.x, q.y, r * q.e, r, 0, 0, 7); };
function ball(q, r) {   // uma bola lisa, com luz vindo de cima
  const g = cx.createRadialGradient(q.x - r * .3, q.y - r * .4, r * .1, q.x, q.y, r * Math.max(1, q.e));
  g.addColorStop(0, '#7ff0ee'); g.addColorStop(.45, '#14c8c8'); g.addColorStop(1, '#047c80');
  cx.fillStyle = g; disc(q, r); cx.fill();
}
function cross(c, x, y) {   // a mira escolhida, com contorno escuro para aparecer em qualquer fundo
  const n = cfg.xt, len = 2 + n * 1.5, gap = 2 + n * .4, w = n > 6 ? 3 : 2; x = Math.round(x); y = Math.round(y);
  for (const [col, e] of [['#05080a', 2], [cfg.xc, 0]]) {
    c.strokeStyle = c.fillStyle = col; c.lineWidth = w + e;
    if (cfg.xf.startsWith('cruz')) { c.beginPath(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + i * (gap - e / 2), y + j * (gap - e / 2)); c.lineTo(x + i * (gap + len + e / 2), y + j * (gap + len + e / 2)); } c.stroke(); }
    if (cfg.xf === 'circulo') { c.beginPath(); c.arc(x, y, 3 + n * 1.6, 0, 7); c.stroke(); }
    if (cfg.xf === 'ponto' || cfg.xf === 'cruzponto') { c.beginPath(); c.arc(x, y, (cfg.xf === 'ponto' ? 1 + n * .55 : 1.3) + e / 2, 0, 7); c.fill(); }
  }
}
function draw(now) {
  cx.fillStyle = '#0b0d10'; cx.fillRect(0, 0, W, H);
  if (S && S.m === 'reflexo') {
    const on = S.on && S.lit; cx.fillStyle = on ? '#22d3d3' : '#0b0d10'; cx.fillRect(0, 0, W, H);
    cx.textAlign = 'center'; cx.fillStyle = on ? '#05080a' : S.rest ? '#eaeaea' : '#8a979b'; cx.font = font(38, 1);
    if (S.on) cx.fillText(on ? 'Clique!' : S.rest ? S.msg : 'Espere', W / 2, H / 2 + 12);
    return;
  }
  if (FPS) room();
  if (S && S.on) {
    const t = S.t, q = place(t), seg = S.m === 'seguir';
    if (q) {
      const age = now - t.born, slow = S.m === 'calmo';
      cx.globalAlpha = seg ? (S.in ? 1 : .55) : slow ? Math.min(1, age / 450) : 1;
      ball(q, q.r * (calm || seg || slow ? 1 : Math.min(1, .6 + age / 200))); cx.globalAlpha = 1;
    }
  }
  if (S) {
    cx.font = font(16, 1); cx.textAlign = 'center'; S.fx = S.fx.filter((f) => now - f.t < 500);
    for (const f of S.fx) {
      const q = f.at.px != null ? { x: f.at.px, y: f.at.py, r: 7, e: 1 } : place(f.at); if (!q) continue;
      const k = Math.max(0, (now - f.t) / 500); cx.globalAlpha = 1 - k; if (!f.txt) { ball(q, q.r); continue; } cx.strokeStyle = cx.fillStyle = f.col;
      if (!calm) { cx.lineWidth = 2; disc(q, q.r * (1 + k)); cx.stroke(); }
      cx.fillText(f.txt, q.x, q.y - q.r - 8 - (calm ? 0 : k * 14));
    }
    cx.globalAlpha = 1;
  }
  if (FPS && mode) cross(cx, W / 2, H / 2);
  if (mode === 'cal') { cx.fillStyle = '#eaeaea'; cx.textAlign = 'center'; cx.font = font(40, 1); cx.fillText(br(Math.abs(spin)) + '°', W / 2, H / 2 - 50); cx.font = font(14); cx.fillStyle = '#b8c2c5'; cx.fillText('Faça com o mouse o movimento que dá uma volta inteira no CS e clique', W / 2, H / 2 + 60); }
}
function loop() {
  quadro = 0; if (!mode || fechado) return;
  quadro = requestAnimationFrame(loop);
  const now = performance.now();
  if (cfg.fps) { if (now < prox - 1) return; prox = Math.max(prox + 1000 / cfg.fps, now - 1000 / cfg.fps); }
  nq++; if (now - tq >= 500) { tx('fps', tq && now - tq < 900 ? Math.round(nq * 1000 / (now - tq)) + ' fps' : ''); nq = 0; tq = now; }
  if (S && S.on) {
    const dt = Math.min(100, now - S.last); S.last = now;
    if (S.m === 'reflexo') {
      if (S.rest) { if (now >= S.rest) { S.rest = 0; if (S.tries.length >= TRIES) return finish(); arm(now); } }
      else if (!S.lit && now >= S.go) S.lit = now;
      else if (S.lit && now - S.lit >= 1000) tryDone(1000, now);
    } else {
      if (S.m === 'calmo') { draw(now); return; }
      if (now - S.t0 >= DUR) return finish();
      if (S.m === 'seguir') {
        walk(now); const can = FPS || touch, o = can ? off(touch) : { dx: 9, dy: 9 }; S.in = Math.hypot(o.dx, o.dy) <= 1; S.all += dt;
        if (S.in) { S.good += dt; S.run += dt; S.mc = Math.max(S.mc, S.run); S.p += dt * .1; } else S.run = 0;
        if (can && now - S.snap > 120) { S.snap = now; o.hit = S.in; o.over = o.dx * S.t.vy + o.dy * (FPS ? S.t.vp : -S.t.vp) > 0; S.map.push(o); }
      } else { shrink(now); if (now - S.t.born > S.t.life) { pop(S.t, 'escapou', '#8a979b'); S.c = 0; S.lost++; next(now); } }
    }
    hud(now); if (now - S.rk > 250) { S.rk = now; rank(); avisa(); }
  }
  draw(now);
}

const gira = () => { prox = 0; tq = 0; nq = 0; if (!quadro) loop(); };

// ---------- placar, recordes e mapa ----------
// Cada pessoa joga quando quiser e a sala vê a pontuação. PC e celular ficam em placares separados.
const TIPO = FPS ? 'pc' : 'cel', gente = {}, meu = {}; let semente = ctx.rnd(2 ** 31), oi = 0, ultimo = 0, rodada = {};
const pontos = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(99999, Math.round(v))) : 0);
function avisa(acabou) {   // no máximo um aviso por segundo, e só enquanto joga
  const now = Date.now(); if (!S || S.m === 'calmo' || (!acabou && now - ultimo < 1000)) return;
  ultimo = now; ctx.broadcastOnly('p', { k: key(S.m), p: Math.round(S.p), t: TIPO, f: acabou ? 1 : 0 });
}
function recebe(from, a, d) {
  if (a === 'sai') { delete gente[from]; return rank(); }
  if (d.t !== 'pc' && d.t !== 'cel') return;
  const g = gente[from] || (gente[from] = { best: {}, t: d.t }); g.t = d.t;
  if (a === 'oi' || a === 'eu') {
    if (d.b && typeof d.b === 'object') Object.keys(d.b).slice(0, 20).forEach((k) => { if (/^[a-z]+(-[a-z]+)?$/.test(k)) g.best[k] = pontos(d.b[k]); });
    if (a === 'oi') setTimeout(() => { if (!fechado) ctx.broadcastOnly('eu', { t: TIPO, b: meu, s: semente, oi }); }, 100 + ctx.rnd(500));
    else if (Number.isInteger(d.s) && Number.isFinite(d.oi) && d.oi < oi) { semente = d.s; oi = d.oi; }   // vale o sorteio de quem abriu primeiro: todos recebem as mesmas bolas
  } else if (a === 'p' && typeof d.k === 'string' && /^[a-z]+(-[a-z]+)?$/.test(d.k)) {
    const p = pontos(d.p); g.vivo = d.f ? null : { k: d.k, p, em: Date.now() }; if (d.f) g.best[d.k] = Math.max(g.best[d.k] || 0, p);
  }
  rank();
}
const rows = {};
function rank() {
  const k = key(S ? S.m : cfg.modo), naSala = new Set(ctx.people()), l = [{ id: ctx.me, n: 'Você', p: Math.round(S && S.on ? S.p : meu[k] || 0), me: 1 }];
  for (const id of Object.keys(gente)) {
    if (!naSala.has(id)) { delete gente[id]; continue; }
    const g = gente[id]; if (g.t !== TIPO) continue;
    const v = g.vivo && g.vivo.k === k && Date.now() - g.vivo.em < 5000 ? g.vivo.p : g.best[k]; l.push({ id, n: ctx.nameOf(id), p: v || 0 });
  }
  l.sort((a, b) => b.p - a.p); l.length = Math.min(l.length, 10);
  for (const id of Object.keys(rows)) if (!l.some((o) => o.id === id)) { rows[id].remove(); delete rows[id]; }
  $('rank').style.height = l.length * 38 + 'px';
  l.forEach((o, i) => {
    let r = rows[o.id];
    if (!r) { r = rows[o.id] = document.createElement('div'); r.className = 'rk' + (o.me ? ' me' : ''); r.append(document.createElement('i'), document.createElement('span'), document.createElement('b')); $('rank').append(r); }
    r.style.transform = 'translateY(' + i * 38 + 'px)'; r.children[0].textContent = i + 1; r.children[1].textContent = o.n; r.children[2].textContent = o.p;
  });
  tx('kT', 'Placar da sala' + (FPS ? '' : ' no celular')); tx('kP', l.length > 1 ? 'Melhor partida de cada um desde que abriu a Mira.' : 'Quem abrir a Mira pelo botão Jogos aparece aqui.');
  return l.length > 1 ? l.findIndex((o) => o.me) + 1 : 0;
}
const key = (m) => m === 'reflexo' ? m : m + '-' + cfg.dif;   // o Reflexo não tem dificuldade
function recs() {
  $('rT').textContent = 'Seus recordes no ' + DIFS[cfg.dif][0].toLowerCase();
  $('recs').replaceChildren(...Object.keys(MODOS).filter((m) => m !== 'calmo').map((m) => { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'), r = cfg.rec[key(m)]; d.className = 'rec'; a.textContent = MODOS[m][0]; b.textContent = r ? br(r) : '—'; d.append(a, b); return d; }));
}
function chart(m) {   // mapa dos tiros (ou barras das tentativas, no Reflexo)
  const c = sharp($('map'), 170, 170), P = S.map, bad = P.filter((o) => !o.hit);
  if (m === 'reflexo') {
    const lo = Math.min(...S.tries), hi = Math.max(400, ...S.tries), a = avg(S.tries), sd = Math.sqrt(avg(S.tries.map((v) => (v - a) ** 2)));
    S.tries.forEach((v, i) => { const h = v / hi * 150; c.fillStyle = v === lo ? '#f5c000' : '#00bdbd'; c.fillRect(6 + i * 20, 162 - h, 13, h); });
    if (lo >= 1000) return 'Você não clicou em nenhuma das tentativas.';
    return 'Cada barra é uma tentativa, e a dourada foi a mais rápida. ' + (sd < 30 ? 'Seus tempos foram bem constantes.' : 'Seus tempos variaram cerca de ' + Math.round(sd) + ' ms.');
  }
  const R = 26, lim = 78;
  c.strokeStyle = '#2f3a40'; c.lineWidth = 1; c.beginPath(); c.moveTo(85, 4); c.lineTo(85, 166); c.moveTo(4, 85); c.lineTo(166, 85); c.stroke();
  c.strokeStyle = '#00bdbd'; c.lineWidth = 2; c.beginPath(); c.arc(85, 85, R, 0, 7); c.stroke();
  for (const o of P) { let x = o.dx * R, y = -o.dy * R; const l = Math.hypot(x, y); if (l > lim) { x *= lim / l; y *= lim / l; } c.globalAlpha = o.hit ? .5 : .9; c.fillStyle = o.hit ? '#22d3d3' : '#ff6b6b'; c.beginPath(); c.arc(85 + x, 85 + y, 2.6, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  const intro = 'O círculo é o alvo. Em vermelho, onde a mira estava nos erros. ';
  if (bad.length < 5) return intro + (bad.length ? 'Foram poucos erros para achar um padrão.' : P.length ? 'Você não errou nenhum.' : 'Você não atirou.');
  const cut = (v) => Math.max(-4, Math.min(4, v)), mx = avg(bad.map((o) => cut(o.dx))), my = avg(bad.map((o) => cut(o.dy))), w = [];
  if (Math.abs(mx) > .45) w.push(mx > 0 ? 'à direita' : 'à esquerda');
  if (Math.abs(my) > .45) w.push(my > 0 ? 'acima' : 'abaixo');
  let s = intro + (w.length ? 'Eles ficam mais ' + w.join(' e ') + ' do alvo. ' : 'Eles não puxam para um lado só. ');
  const ov = bad.filter((o) => o.over != null), k = ov.filter((o) => o.over).length / (ov.length || 1);
  if (ov.length >= 5) s += m === 'seguir' ? (k > .62 ? 'Você anda na frente do alvo: tente segurar mais.' : k < .38 ? 'Você fica atrás do alvo: tente antecipar mais.' : '')
    : (k > .62 ? 'Na maioria, você passou do alvo. A sensibilidade pode estar alta.' : k < .38 ? 'Na maioria, você parou antes do alvo. A sensibilidade pode estar baixa.' : '');
  return s;
}

// ---------- telas ----------
function show(id) { $('stop').hidden = FPS || id || cfg.modo !== 'calmo'; for (const i of ['start', 'end', 'cal', 'xh', 'count']) $(i).hidden = i !== id; $('arena').classList.toggle('menu', !!id && id !== 'count'); }
function home(msg) { $('warn').textContent = msg || ''; labels(cfg.modo); tx('hP', 0); for (const i of ['hA', 'hC', 'hT']) tx(i, '—'); $('bar').style.transform = ''; menu(); show('start'); info(); }
const NOLOCK = 'Não deu para prender o mouse, e sem isso a mira não gira. Espere um segundo e clique em Jogar de novo.';
function sorteio(m) {   // a partida 1, 2, 3... de cada modo é igual para todo mundo da sala
  const k = key(m), n = rodada[k] = (rodada[k] || 0) + 1; let h = semente ^ Math.imul(n, 2654435761); for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0;
}
async function play() {
  if (busy || !read()) return;
  busy = true; const m = cfg.modo, aim = FPS && m !== 'reflexo'; S = null; mode = 'play'; show('');
  if (aim && !await lock()) { busy = false; mode = ''; return home(NOLOCK); }
  if (fechado) { if (document.pointerLockElement) document.exitPointerLock(); return; }
  looking = aim; cam = { y: 0, p: 0 }; touch = null; labels(m);
  const me = S = { m, on: false, p: 0, c: 0, mc: 0, hits: 0, shots: 0, lost: 0, early: 0, ms: 0, all: 0, good: 0, run: 0, snap: 0, map: [], tries: [], path: [], fx: [], t: null, from: cam, rk: 0, t0: performance.now(), r: rng(sorteio(m)) };
  rank(); hud(S.t0); gira(); const c = $('count'); c.hidden = false; busy = false;
  for (const n of m === 'calmo' ? [] : [3, 2, 1]) { c.textContent = n; beep(420, .08); await new Promise((r) => setTimeout(r, 700)); if (me.dead || fechado) return; }
  c.hidden = true; const now = performance.now(); S.t0 = S.last = now;
  if (m === 'reflexo') arm(now); else if (m === 'seguir') walk(now); else next(now);
  S.on = true;
}
function finish() {
  if (S.m === 'calmo') {
    const n = S.hits, me = S; S.on = false; S.fx = []; free();
    $('eT').textContent = n ? 'Você acertou ' + br(n) + (n === 1 ? ' bola' : ' bolas') : 'Até a próxima'; $('eS').replaceChildren(); $('eB').textContent = $('eM').textContent = ''; $('eF').hidden = true;
    return setTimeout(() => { if (S === me) show('end'); }, 250);
  }
  $('eF').hidden = false;
  const m = S.m, k = key(m), p = Math.round(S.p), old = cfg.rec[k] || 0, rec = p > old;
  S.p = p; hud(performance.now()); S.on = false; S.fx = []; free();
  if (rec) { cfg.rec[k] = p; save(); }
  meu[k] = Math.max(meu[k] || 0, p); avisa(true);
  const pos = rank(); recs();
  $('eT').textContent = !pos ? 'Fim da partida' : pos === 1 ? 'Você está em 1º na sala' : 'Você está em ' + pos + 'º na sala';
  const st = m === 'reflexo' ? [['Pontos', br(p)], ['Média', Math.round(avg(S.tries)) + ' ms'], ['Melhor', Math.round(Math.min(...S.tries)) + ' ms'], ['Cedo demais', S.early]]
    : m === 'seguir' ? [['Pontos', br(p)], ['Tempo no alvo', Math.round(S.good / (S.all || 1) * 100) + '%'], ['Maior tempo sem perder', br(S.mc / 1000, 1) + ' s']]
    : [['Pontos', br(p)], ['Precisão', S.shots ? Math.round(S.hits / S.shots * 100) + '%' : '—'], ['Tempo por alvo', S.hits ? Math.round(S.ms / S.hits) + ' ms' : '—'], ['Maior sequência', S.mc]];
  $('eS').replaceChildren(...st.map(([a, b]) => { const s = document.createElement('span'), v = document.createElement('b'); s.textContent = a; v.textContent = b; s.append(v); return s; }));
  $('eB').textContent = (rec ? (old ? 'Novo recorde! O anterior era ' + br(old) + '.' : 'Primeiro recorde guardado.') : old ? 'Seu recorde é ' + br(old) + '.' : '') + (S.lost ? ' ' + (S.lost === 1 ? '1 alvo escapou.' : S.lost + ' alvos escaparam.') : '');
  $('eM').textContent = chart(m);
  const me = S; setTimeout(() => { if (S === me) show('end'); }, 450);   // quem ainda está clicando não aperta "Jogar de novo" sem querer
}

// ---------- ajustes ----------
const num = (id) => Number($(id).value.trim().replace(',', '.'));
function read() {
  if (!FPS) return true;
  const s = num('sens'), d = num('dpi');
  if (!(s > 0 && s <= 20)) { $('warn').textContent = 'Digite a sensibilidade que aparece no CS, por exemplo 1,25.'; $('sens').focus(); return false; }
  cfg.sens = s; if (d >= 100 && d <= 32000) cfg.dpi = d; cfg.asp = $('asp').value; cfg.full = $('full').checked; save(); return true;
}
function info() { const s = num('sens'), d = num('dpi'); $('turn').textContent = s > 0 && d >= 100 ? 'Uma volta inteira dá ' + br(360 / (YAW * s * d) * 2.54, 1) + ' cm de mouse, igual no CS.' + (cfg.fix !== 1 ? ' Com a sua correção de giro.' : '') : ''; }
function seg(id, list, cur, pick) {
  $(id).replaceChildren(...Object.keys(list).map((k) => {
    const b = document.createElement('button'); b.textContent = Array.isArray(list[k]) ? list[k][0] : list[k]; b.setAttribute('aria-pressed', k === cur);
    b.onclick = () => { pick(k); save(); const n = [...$(id).children].find((x) => x.getAttribute('aria-pressed') === 'true'); if (n) n.focus(); };
    return b;
  }));
}
function menu() {
  seg('modos', MODOS, cfg.modo, (k) => { cfg.modo = k; menu(); labels(k); rank(); });
  seg('difs', DIFS, cfg.dif, (k) => { cfg.dif = k; menu(); rank(); });
  $('how').textContent = MODOS[cfg.modo][1];
  const aim = FPS && cfg.modo !== 'reflexo'; $('cfg').hidden = $('turn').hidden = $('calBtn').hidden = $('xBtn').hidden = !aim; $('difs').hidden = cfg.modo === 'reflexo' || cfg.modo === 'calmo'; raiz.classList.toggle('calm', cfg.modo === 'calmo'); recs(); if (!S && W) draw(performance.now());
}
function look() {
  seg('xf', FORMAS, cfg.xf, (k) => { cfg.xf = k; look(); });
  $('xc').replaceChildren(...Object.keys(CORES).map((k) => { const b = document.createElement('button'); b.style.backgroundColor = k; b.title = CORES[k]; b.setAttribute('aria-label', 'Cor ' + CORES[k]); b.setAttribute('aria-pressed', k === cfg.xc); b.onclick = () => { cfg.xc = k; save(); look(); }; return b; }));
  $('xt').value = cfg.xt; const c = sharp($('xp'), 220, 130); c.fillStyle = '#0b0d10'; c.fillRect(0, 0, 220, 130); c.fillStyle = '#00bdbd'; c.beginPath(); c.arc(160, 65, 30, 0, 7); c.fill(); cross(c, 60, 65); cross(c, 160, 65);
}
async function startCal() {
  if (busy || !read()) return;
  busy = true; mode = 'cal'; S = null; show(''); const ok = await lock(); busy = false;
  if (!ok) { mode = ''; return home(NOLOCK); }
  looking = true; cam = { y: 0, p: 0 }; spin = 0; gira();
}
function stopCal() {
  free(); const a = Math.abs(spin); show('cal'); $('cT').textContent = 'Você girou ' + br(a) + '°'; $('cFix').hidden = a < 90;
  $('cP').textContent = 'Uma volta são 360°. Alguns graus de diferença são normais, porque a mão não repete o movimento exato.';
}
$('sens').value = String(cfg.sens).replace('.', ','); $('dpi').value = cfg.dpi; $('asp').value = cfg.asp; $('full').checked = cfg.full;
for (const i of ['sens', 'dpi']) $(i).oninput = () => { $('warn').textContent = ''; info(); };
$('sens').onkeydown = (e) => { if (e.key === 'Enter') play(); };
$('goBtn').onclick = $('again').onclick = play;
$('cfgBtn').onclick = $('cOk').onclick = () => { S = null; home(); };
$('calBtn').onclick = $('cNo').onclick = startCal;
$('xBtn').onclick = () => { if (read()) { look(); show('xh'); } };
$('xOk').onclick = () => home();
$('xt').oninput = () => { cfg.xt = Number($('xt').value); save(); look(); };
$('cFix').onclick = () => { cfg.fix *= 360 / Math.abs(spin); save(); home('Giro corrigido. Confira de novo para ter certeza.'); };
$('stop').onclick = () => { if (S && S.on) finish(); };
$('som').checked = cfg.som; $('som').onchange = () => { cfg.som = $('som').checked; save(); beep(620, .09); };
$('lim').value = cfg.fps; $('lim').onchange = () => { cfg.fps = Number($('lim').value) || 0; save(); };
if (!FPS) $('arena').style.aspectRatio = '4/5';
const ro = new ResizeObserver(fit); ro.observe($('arena')); rank(); home();
oi = Date.now(); ctx.broadcastOnly('oi', { t: TIPO, b: meu });
ouve(document, 'visibilitychange', () => { if (document.hidden) para(); });
const para = () => { if (mode) { if (document.pointerLockElement) document.exitPointerLock(); if (mode) quit(); } };
function desliga() {
  fechado = true; if (mode) { mode = ''; looking = false; } if (S) S.dead = true; S = null;
  cancelAnimationFrame(quadro); quadro = 0; fim.abort(); ro.disconnect();
  if (document.pointerLockElement === cv) document.exitPointerLock();
  if (document.fullscreenElement && raiz.contains(document.fullscreenElement)) document.exitFullscreen().catch(() => {});
  if (ac) ac.close().catch(() => {}); ac = null;
  for (const id of ['cv', 'xp', 'map']) { $(id).width = 0; $(id).height = 0; }   // devolve já a memória das telas
  ctx.broadcastOnly('sai', {}); estilo.remove(); raiz.remove();
}
return { recebe, para, desliga };
}
window.CZJogoMira = {
  start: (ctx) => { ctx.mira = abre(ctx); },
  onMsg: (ctx, from, a, d) => { if (from !== ctx.me) ctx.mira.recebe(from, a, d); },
  pause: (ctx) => ctx.mira.para(),
  destroy: (ctx) => { ctx.mira.desliga(); ctx.mira = null; },
};
})();
