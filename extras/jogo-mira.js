// Jogo "Mira": treino de mira com a sensibilidade do CS. Só é baixado quando a pessoa abre, cada um joga quando quiser
// e fechar desliga tudo: para o desenho, solta o mouse, remove os eventos, a página e o próprio código.
// Na sala passam só as pontuações: oi (cheguei), eu (meus recordes e o sorteio), p (pontos), sai (fechei).
(function () {
'use strict';
const CSS = `
.cz-mira { --line:#262b34; --txt:#eaeaea; --mut:#8a919b; --aqua:#00bdbd; --gold:#f5c000; --ink:#05080a; --win:#15181e; line-height:1.4; color-scheme:dark; overflow:hidden; border-radius:0 0 15px 15px; }
.cz-mira * { box-sizing:border-box; }
.cz-mira button { font:inherit; cursor:pointer; border:0; background:none; color:inherit; }
.cz-mira button:focus-visible, .cz-mira input:focus-visible, .cz-mira select:focus-visible { outline:2px solid var(--aqua); outline-offset:2px; }
.cz-mira [hidden] { display:none !important; }
.cz-mira .arena { position:relative; aspect-ratio:16/9; background:#0b0d10; }
.cz-mira .arena > canvas { position:absolute; inset:0; display:block; width:100%; height:100%; touch-action:none; cursor:crosshair; user-select:none; }
.cz-mira .arena.menu { aspect-ratio:auto !important; background:var(--win); }
.cz-mira .arena.menu > canvas, .cz-mira .arena.menu .hud { visibility:hidden; }
.cz-mira .play:fullscreen { display:flex; background:var(--win); }
.cz-mira .play:fullscreen .arena { flex:1; aspect-ratio:auto !important; overflow:auto; display:grid; }
.cz-mira.pc .play:fullscreen { background:#0b0d10; }
.cz-mira.pc .play:fullscreen .arena:not(.menu) { flex:none; width:min(100%,calc(1440px / var(--dpr))); height:min(100%,calc(810px / var(--dpr))); margin:auto; overflow:hidden; }
.cz-mira .hud { position:absolute; z-index:1; inset:12px 18px auto; display:flex; justify-content:space-between; pointer-events:none; font-size:20px; font-weight:700; font-variant-numeric:tabular-nums; }
.cz-mira .hud em { margin-left:8px; font-style:normal; font-size:14px; color:var(--gold); }
.cz-mira .stop { position:absolute; z-index:2; top:10px; right:10px; padding:6px 14px; border-radius:99px; background:#22272f; }
.cz-mira .fps { position:absolute; left:10px; bottom:6px; color:#5b626c; font-size:11px; pointer-events:none; }
.cz-mira .count { position:absolute; inset:0; display:grid; place-content:center; pointer-events:none; font-size:72px; font-weight:700; }
.cz-mira .tela { width:100%; max-width:440px; margin:auto; padding:18px 20px 20px; }
.cz-mira h2 { margin:0 0 10px; font-size:18px; font-weight:600; }
.cz-mira p { margin:0; color:var(--mut); font-size:13px; }
.cz-mira .md { display:block; width:100%; padding:9px 12px; border-radius:10px; text-align:left; font-size:15px; font-weight:500; color:#b4bac3; }
.cz-mira .md:hover { color:var(--txt); }
.cz-mira .md[aria-pressed=true] { background:#1f242c; color:var(--txt); }
.cz-mira .md span { float:right; color:var(--mut); font-size:13px; font-weight:400; line-height:21px; font-variant-numeric:tabular-nums; }
.cz-mira .md small { display:block; margin-top:1px; color:var(--mut); font-size:13px; font-weight:400; }
.cz-mira .seg { display:flex; flex-wrap:wrap; gap:4px; }
.cz-mira .seg button { padding:5px 12px; border-radius:8px; font-size:13px; font-weight:500; color:var(--mut); }
.cz-mira .seg button:hover { color:var(--txt); }
.cz-mira .seg button[aria-pressed=true] { background:#1f242c; color:var(--txt); }
.cz-mira .seg.off { visibility:hidden; }
.cz-mira [data-i="difs"] { margin:12px 0 18px; }
.cz-mira .pe { display:flex; align-items:center; gap:8px; margin-top:20px; }
.cz-mira .go { padding:10px 26px; border-radius:10px; background:var(--aqua); color:var(--ink); font-size:15px; font-weight:700; }
.cz-mira .go:hover { background:#14cccc; }
.cz-mira .q { padding:10px 12px; border-radius:10px; color:var(--mut); font-size:14px; font-weight:500; }
.cz-mira .q:hover { color:var(--txt); }
.cz-mira .fim { margin-left:auto; }
.cz-mira .warn { margin-top:12px; color:var(--gold); }
.cz-mira .warn:empty { display:none; }
.cz-mira .ln { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:46px; font-size:14px; }
.cz-mira .ln input:not([type=checkbox]), .cz-mira .ln select { height:34px; width:150px; padding:0 10px; border:0; border-radius:8px; background:#1f242c; color:var(--txt); font:inherit; }
.cz-mira .ln input[type=checkbox] { width:18px; height:18px; accent-color:var(--aqua); }
.cz-mira .ln .q { margin-right:-12px; }
.cz-mira .nota { margin:2px 0 6px; }
.cz-mira [data-i="xp"] { display:block; width:220px; height:130px; margin:14px auto; border-radius:10px; }
.cz-mira .sw { display:flex; gap:8px; }
.cz-mira .sw button { flex:none; padding:0; width:24px; height:24px; border-radius:50%; }
.cz-mira .sw button[aria-pressed=true] { box-shadow:0 0 0 2px var(--win), 0 0 0 4px #eaeaea; }
.cz-mira input[type=range] { accent-color:var(--aqua); background:none !important; padding:0 !important; }
.cz-mira .pts { margin:2px 0 4px; font-size:44px; font-weight:700; line-height:1.1; font-variant-numeric:tabular-nums; }
.cz-mira .sub { color:var(--txt); }
.cz-mira [data-i="eS"] { margin-top:16px; }
.cz-mira [data-i="eS"] div { display:flex; justify-content:space-between; padding:5px 0; font-size:14px; font-variant-numeric:tabular-nums; }
.cz-mira [data-i="eS"] span { color:var(--mut); }
.cz-mira .mapa { display:flex; gap:16px; align-items:center; margin-top:14px; }
.cz-mira [data-i="map"] { width:170px; height:170px; flex:none; }
.cz-mira .sala { margin-top:18px; padding-top:14px; border-top:1px solid var(--line); }
.cz-mira .rank { position:relative; margin-top:6px; }
.cz-mira .rk { position:absolute; left:0; right:0; display:flex; gap:10px; height:30px; align-items:center; font-size:14px; color:var(--mut); transition:transform .25s ease; font-variant-numeric:tabular-nums; }
.cz-mira .rk.me { color:var(--txt); font-weight:600; }
.cz-mira .rk i { font-style:normal; width:14px; }
.cz-mira .rk span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cz-mira .rk b { font-weight:inherit; }
@media (max-width:700px) { .cz-mira .arena { aspect-ratio:4/5; } .cz-mira .md { padding:11px 12px; } .cz-mira .seg button { padding:8px 14px; } }
@media (max-width:430px) { .cz-mira .mapa { flex-direction:column; align-items:flex-start; } }
@media (prefers-reduced-motion:reduce) { .cz-mira .rk { transition:none; } }
.cz-mira svg { display:block; flex:none; fill:currentColor; shape-rendering:crispEdges; }
.cz-mira .logo { display:grid; justify-content:center; margin:12px 0 26px; color:var(--aqua); }
.cz-mira .logo svg { filter:drop-shadow(0 5px 0 #045a5c); }
.cz-mira .md { display:flex; align-items:center; gap:12px; height:38px; padding:0 8px; border-radius:0; color:#747c88; }
.cz-mira .md:focus-visible { outline:0; }
.cz-mira .md[aria-pressed=true] { background:none; color:#fff; }
.cz-mira .md .cur { color:var(--gold); visibility:hidden; }
.cz-mira .md[aria-pressed=true] .cur { visibility:visible; animation:mirapisca 1s steps(1) infinite; }
.cz-mira .md .rc { float:none; margin-left:auto; color:var(--gold); }
@keyframes mirapisca { 60% { opacity:0; } }
.cz-mira .dica { min-height:20px; margin:8px 0 0 30px; }
.cz-mira [data-i="difs"] { display:flex; align-items:center; justify-content:center; gap:10px; margin:18px 0 22px; }
.cz-mira [data-i="difs"] .nd { width:116px; display:grid; justify-content:center; color:#fff; }
.cz-mira [data-i="difs"] button { padding:10px 14px; color:var(--mut); }
.cz-mira [data-i="difs"] button:disabled { opacity:.25; cursor:default; }
.cz-mira [data-i="difs"] button:first-child svg { transform:scaleX(-1); }
.cz-mira .go { padding:9px 22px 13px; border-radius:4px; box-shadow:0 5px 0 #046f70; margin-bottom:5px; }
.cz-mira .go:active { transform:translateY(4px); box-shadow:0 1px 0 #046f70; }
.cz-mira [data-i="goBtn"] { width:100%; display:grid; justify-content:center; padding:12px 0 17px; }
.cz-mira [data-i="start"] .pe { flex-direction:column; gap:8px; margin-top:0; }
.cz-mira [data-i="start"] .fim { margin:0 auto; }
.cz-mira .pts { margin:4px 0 12px; color:var(--gold); }
@media (prefers-reduced-motion:reduce) { .cz-mira .md .cur { animation:none !important; } }
`;
// letras de pixel desenhadas aqui mesmo (5x7, uma letra em base 32 por linha): não baixa fonte nenhuma
const PX = { A:'ehhvhhh', B:'uhhuhhu', C:'ehggghe', D:'uhhhhhu', E:'vgguggv', F:'vgguggg', G:'ehgnhhe', I:'e44444e', J:'72222ic', L:'ggggggv', M:'hrllhhh', N:'hhpljhh', O:'ehhhhhe', P:'uhhuggg', Q:'ehhhlid', R:'uhhukih', S:'fgge11u', T:'v444444', U:'hhhhhhe', V:'hhhhha4', X:'hha4ahh', 0:'ehjlphe', 1:'4c4444e', 2:'eh1248v', 3:'v2421he', 4:'26aiv22', 5:'vgu11he', 6:'68guhhe', 7:'v124888', 8:'ehhehhe', 9:'ehhf12c', '.':'00000cc', '>':'gosusog' };
const TIL = { '\u0301': '24', '\u0303': '9m' };
function pixel(txt, k) {   // texto -> desenho; k = tamanho de cada pixel
  let d = '', x = -6, topo = 3; const liga = (linhas, y0) => [...linhas].forEach((c, y) => { const v = parseInt(c, 32); for (let b = 0; b < 5; b++) if (v >> (4 - b) & 1) { let n = 1; while (b + n < 5 && v >> (4 - b - n) & 1) n++; d += 'M' + (x + b) + ' ' + (y0 + y) + 'h' + n + 'v1h-' + n + 'z'; b += n; } });
  for (const c of String(txt).toUpperCase().normalize('NFD')) { if (TIL[c]) { liga(TIL[c], 0); topo = 0; continue; } x += 6; if (PX[c]) liga(PX[c], 3); }
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), f = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 ' + topo + ' ' + (x + 5) + ' ' + (10 - topo)); s.setAttribute('width', (x + 5) * k); s.setAttribute('height', (10 - topo) * k); s.setAttribute('aria-hidden', 'true'); if (!topo) s.style.marginTop = -3 * k + 'px';
  f.setAttribute('d', d); s.append(f); if (k < 6) { const g = f.cloneNode(); g.setAttribute('transform', 'translate(' + 1 / k + ')'); s.append(g); s.style.overflow = 'visible'; }   // letra pequena: traço 1 px mais grosso
  return s;
}
const HTML = `<div class="play" data-i="play"><div class="arena menu" data-i="arena"><canvas data-i="cv"></canvas>
    <div class="hud" data-i="hud"><span><b data-i="hP">0</b><em data-i="hX"></em></span><span data-i="hT"></span></div>
    <button class="stop" data-i="stop" hidden>Parar</button><span class="fps" data-i="fps"></span><div class="count" data-i="count" hidden></div>
    <div class="tela" data-i="start">
      <div class="logo" data-i="logo"></div><div data-i="modos"></div><p class="dica" data-i="dica"></p><div data-i="difs"></div>
      <p class="warn" data-i="warn"></p>
      <div class="pe"><button class="go" data-i="goBtn">Jogar</button><button class="q fim" data-i="ajBtn">Ajustes</button></div>
    </div>
    <div class="tela" data-i="aj" hidden><h2>Ajustes</h2>
      <div data-i="cfg">
        <label class="ln">Sensibilidade do CS<input data-i="sens" inputmode="decimal" autocomplete="off"></label>
        <label class="ln">DPI do mouse<input data-i="dpi" inputmode="numeric" autocomplete="off"></label>
        <p class="nota" data-i="turn"></p>
        <label class="ln">Tela do CS<select data-i="asp"><option value="n">16:9 ou 16:10</option><option value="s">4:3 esticado</option></select></label>
        <label class="ln">Tela cheia<input type="checkbox" data-i="full"></label>
      </div>
      <label class="ln">Limite de fps<select data-i="lim"><option value="0">Do monitor</option><option value="240">240</option><option value="180">180</option><option value="144">144</option><option value="120">120</option><option value="60">60 (mais leve)</option></select></label>
      <label class="ln">Som<input type="checkbox" data-i="som"></label>
      <p class="warn" data-i="warn2"></p>
      <div class="pe"><button class="go" data-i="ajOk">Pronto</button><button class="q fim" data-i="xBtn">Mudar a mira</button><button class="q" data-i="calBtn">Conferir giro</button></div></div>
    <div class="tela" data-i="xh" hidden><h2>Sua mira</h2><canvas data-i="xp"></canvas>
      <div class="seg" data-i="xf"></div>
      <div class="ln">Cor<div class="sw" data-i="xc"></div></div>
      <label class="ln">Tamanho<input type="range" data-i="xt" min="1" max="10" step="1"></label>
      <div class="pe"><button class="go" data-i="xOk">Pronto</button></div></div>
    <div class="tela" data-i="cal" hidden><h2 data-i="cT"></h2><p data-i="cP"></p><div class="pe" style="flex-wrap:wrap"><button class="go" data-i="cOk">Está igual</button><button class="q" data-i="cNo">Conferir de novo</button><button class="q" data-i="cFix">Isto foi uma volta inteira no CS</button></div></div>
    <div class="tela" data-i="end" hidden><p data-i="eT"></p><div class="pts" data-i="eP"></div><p class="sub" data-i="eB"></p><div data-i="eS"></div>
      <div class="mapa" data-i="eF" hidden><canvas data-i="map"></canvas><p data-i="eM"></p></div>
      <div class="sala" data-i="sala" hidden><p>Placar da sala</p><div class="rank" data-i="rank"></div></div>
      <div class="pe"><button class="go" data-i="again">Jogar de novo</button><button class="q" data-i="cfgBtn">Voltar</button><button class="q fim" data-i="eV">Ver detalhes</button></div></div>
  </div></div>`;
function abre(ctx) {
const fim = new AbortController(), estilo = document.createElement('style'), raiz = document.createElement('div'); let fechado = false;
estilo.textContent = CSS; document.head.append(estilo); raiz.className = 'cz-mira' + (location.protocol === 'app:' ? ' pc' : '');   // app de PC: desenha sem placa de vídeo, e a tela cheia inteira a 180 fps perde quadros; com 1440x810 no meio não perde nenhum
raiz.style.setProperty('--dpr', devicePixelRatio || 1); raiz.innerHTML = HTML; ctx.body.style.padding = 0; ctx.body.append(raiz);
const nos = {}, $ = (id) => nos[id] || (nos[id] = raiz.querySelector('[data-i="' + id + '"]')), cv = $('cv'), cx = cv.getContext('2d', { alpha: false });
const ouve = (alvo, ev, f) => alvo.addEventListener(ev, f, { signal: fim.signal });   // tudo isto some de uma vez ao fechar
const tx = (id, v) => { v = String(v); const n = $(id); if (n._v !== v) { n._v = v; n.textContent = v; } };   // só mexe na página quando o número muda
const DUR = 30000, RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FPS = matchMedia('(any-pointer: fine)').matches && !!cv.requestPointerLock;   // celular: toca direto no alvo
// CS: cada passo do mouse gira sensibilidade x 0,022 grau (m_yaw e m_pitch); a visão tem 73,74 graus na vertical (90 na horizontal em 4:3)
const YAW = 0.022, TANV = 0.75, TRIES = 8;
const MODOS = {
  rapido: ['Clique rápido', 'Acerte as bolas antes que elas sumam.'],
  precisao: ['Precisão', 'A bola encolhe. Acerte bem no centro.'],
  seguir: ['Seguir o alvo', FPS ? 'Fique em cima da bola, sem clicar.' : 'Mantenha o dedo em cima da bola.'],
  reflexo: ['Reflexo', FPS ? 'Clique assim que a tela clarear.' : 'Toque assim que a tela clarear.'],
  calmo: ['Tranquilo', 'Sem tempo e sem pontos.' + (FPS ? ' Esc para parar.' : '')],
};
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
const longe = (b, l, far) => l.every((o) => !o || Math.hypot(b.y - o.y, b.p - o.p) >= far);
function spot(l, far) {   // l: bolas que já estão na tela (a nova nasce longe delas)
  const g = S.r; let b, k = 0;
  do { b = { y: g(), p: g() }; if (FPS) { b.y = b.y * 56 - 28; b.p = b.p * 24 - 9; } } while (l && !longe(b, l, far) && ++k < 20);
  return b;
}
function near(o, l) {   // Tranquilo: a próxima bola nasce perto da que estourou, para não precisar girar rápido
  let b, d, k = 0; const [lo, hi] = FPS ? [7, 15] : [.2, .42], far = FPS ? 6 : .16;
  do { b = spot(); d = Math.hypot(b.y - o.y, b.p - o.p); } while ((d < lo || d > hi || !longe(b, l, far)) && ++k < 80);
  return b;
}
const QUANTAS = { rapido: 3, calmo: 3 };   // como no Gridshot: três bolas na tela, e cada uma que estoura dá lugar a outra
function next(now, i) {
  const [, sz, tm] = DIFS[cfg.dif], el = (now - S.t0) / DUR, calmo = S.m === 'calmo', velha = S.ts[i], resto = S.ts.filter((o, j) => j !== i);
  const t = Object.assign(calmo && velha ? near(velha, resto) : spot(velha ? [velha, ...resto] : resto, FPS ? 8 : .22), { born: now, from: { y: cam.y, p: cam.p } });
  if (calmo) { t.s0 = FPS ? 3 : .055; t.life = Infinity; }
  else if (S.m === 'precisao') { t.s0 = (FPS ? 3.6 : .062) * sz; t.life = (FPS ? 2400 : 2000) * tm; }
  else { t.s0 = (FPS ? 2.5 : .043) * sz; t.life = (FPS ? 1900 - 500 * el : 1500 - 450 * el) * tm * (S.ts.length > 1 || QUANTAS[S.m] > 1 ? 1.6 : 1); }   // com três bolas, cada uma fica mais tempo
  t.size = t.s0; S.ts[i] = t;
}
function walk(now) {   // Seguir: curva suave entre pontos sorteados, em função só do tempo (não depende dos quadros por segundo)
  const T = (now - S.t0) / 1000, P = S.path, v = (FPS ? 21 : .4) * DIFS[cfg.dif][3];
  while (P.length < 3 || P[P.length - 2].t < T + .1) { const a = P[P.length - 1], b = spot(a, FPS ? 10 : .25); b.t = a ? a.t + Math.hypot(b.y - a.y, b.p - a.p) / v : 0; P.push(b); }
  let i = 0; while (P[i + 1].t < T) i++;
  const a = P[i], b = P[i + 1], o = P[i - 1] || a, n = P[i + 2] || b, h = b.t - a.t, u = (T - a.t) / h, u2 = u * u, u3 = u2 * u, r = {};
  for (const k of ['y', 'p']) { const m0 = (b[k] - o[k]) / (b.t - o.t) * h, m1 = (n[k] - a[k]) / (n.t - a.t) * h; r[k] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1; }
  const old = S.ts[0]; S.ts[0] = { y: r.y, p: r.p, born: 0, life: 1, size: (FPS ? 2.6 : .05) * DIFS[cfg.dif][1], vy: old ? r.y - old.y : 0, vp: old ? r.p - old.p : 0 };
}
const shrink = (now) => { if (S.m === 'precisao') for (const t of S.ts) t.size = t.s0 * Math.max(.15, 1 - .85 * (now - t.born) / t.life); };
function place(t) {   // onde o alvo está na tela (null = atrás da câmera)
  if (!FPS) { const u = Math.sqrt(W * H), r = t.size * u, m = .085 * u + 4; return { x: m + t.y * (W - 2 * m), y: m + t.p * (H - 2 * m), r, e: 1 }; }
  const c = view(dir(t.y, t.p)); if (c[2] < .1) return null;
  const q = scr(c); q.r = Math.tan(t.size * RAD) * fy() / c[2]; q.e = 1; return q;   // redonda também em 4:3 esticado
}
// distância da mira até o centro do alvo, em raios do alvo (menor que 1 = em cima). dx > 0: mira à direita; dy > 0: acima
function off(at, t = S.ts[0]) {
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
function pop(at, txt, col, boom) { S.fx.push({ at: Object.assign({}, at), txt, col, t: performance.now(), boom: boom ? cacos() : null }); if (S.fx.length > 12) S.fx.shift(); }
// ---------- estouro da bola (início) ----------
// Clarão rápido, onda e cacos que voam e caem. Tudo medido em raios da bola, então fica igual perto ou longe. Dura 0,4 s.
const COR_CACO = ['#c9fbfa', '#7ff0ee', '#14c8c8', '#0a9da0'];
function cacos() {
  const l = [], n = 11;
  for (let i = 0; i < n; i++) l.push({ a: (i + Math.random() * .7) / n * 6.283, v: .9 + Math.random() * 1.5, s: .17 + Math.random() * .15, g: Math.random() * 6.283, w: (Math.random() - .5) * 14, c: COR_CACO[i % 4] });
  return l;
}
function estouro(c, q, k, f, calmo) {   // k: 0 no acerto, 1 no fim
  const r = q.r, e = 1 - (1 - k) ** 3;
  if (calmo) { c.globalAlpha = 1 - k; c.fillStyle = '#14c8c8'; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill(); c.globalAlpha = 1; return; }
  if (k < .22) { const u = k / .22; c.globalAlpha = (1 - u) * .95; c.fillStyle = '#eafffe'; c.beginPath(); c.arc(q.x, q.y, r * (1 + .3 * u), 0, 7); c.fill(); }
  c.globalAlpha = (1 - k) * .7; c.strokeStyle = '#7ff0ee'; c.lineWidth = Math.max(1, r * .14 * (1 - k)); c.beginPath(); c.arc(q.x, q.y, r * (1.05 + 1.25 * e), 0, 7); c.stroke();
  c.globalAlpha = 1 - k * k;
  for (const p of f) {
    const d = r * (.35 + p.v * e), x = q.x + Math.cos(p.a) * d, y = q.y + Math.sin(p.a) * d + r * .9 * k * k, s = r * p.s * (1 - .6 * k), g = p.g + p.w * k * .4;
    c.fillStyle = p.c; c.beginPath(); c.moveTo(x + Math.cos(g) * s, y + Math.sin(g) * s); c.lineTo(x + Math.cos(g + 2.3) * s, y + Math.sin(g + 2.3) * s); c.lineTo(x + Math.cos(g + 4.1) * s * .8, y + Math.sin(g + 4.1) * s * .8); c.fill();
  }
  c.globalAlpha = 1;
}
// ---------- estouro da bola (fim) ----------
function mira(x, y) {   // qual bola o tiro pegou (i) e qual estava mais perto da mira (j, para o mapa dos erros)
  let i = -1, j = 0, o = null, d = Infinity;
  S.ts.forEach((t, k) => { const a = off({ x, y }, t), e = Math.hypot(a.dx, a.dy); if (e < d) { d = e; j = k; o = a; } });
  if (d <= 1) i = j; return { i, j, o, d };
}
function shoot(x, y) {
  if (!S || !S.on) return;
  const now = performance.now();
  if (S.m === 'reflexo') return react(now);
  if (S.m === 'calmo') {
    const { i } = mira(x, y); if (i < 0) return;
    S.hits++; pop(S.ts[i], '', '', 1); beep(520, .25); return next(now, i);
  }
  if (S.m === 'seguir' || now - S.t0 >= DUR) return;
  shrink(now);
  const { i, j, o, d } = mira(x, y), t = S.ts[j], hit = i >= 0; S.shots++;
  if (FPS) { const my = t.y - t.from.y, mp = t.p - t.from.p; o.over = Math.hypot(my, mp) > t.s0 ? o.dx * my + o.dy * mp > 0 : null; }
  o.hit = hit; S.map.push(o);
  if (hit) {
    const ms = now - t.born; S.hits++; S.c++; S.mc = Math.max(S.mc, S.c); S.ms += ms;
    const base = S.m === 'precisao' ? 40 + 60 * (1 - d * t.size / t.s0) : (50 + 50 * Math.max(0, 1 - ms / t.life));
    const pts = Math.round(base * mult()); S.p += pts;
    pop(t, '+' + pts, '#22d3d3', 1); beep(620 + Math.min(S.c, 20) * 12, .09); next(now, i);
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
function quit() { tx('fps', ''); if (S && S.m === 'calmo' && S.on) return finish(); mode = ''; looking = false; if (S) { S.on = false; S.dead = true; } S = null; rank(); home(); }
ouve(document, 'pointerlockchange', () => { looking = document.pointerLockElement === cv; if (!looking && mode && !busy) quit(); else if (looking && !mode) document.exitPointerLock(); });
const free = () => { tx('fps', ''); mode = ''; looking = false; if (document.pointerLockElement) document.exitPointerLock(); };

// ---------- desenho ----------
function hud(now) {
  tx('hP', Math.round(S.p));
  const m = S.m === 'reflexo' || S.m === 'seguir' ? 1 : mult(); tx('hX', m > 1 ? 'x' + String(m).replace('.', ',') : '');
  tx('hT', S.m === 'reflexo' ? Math.min(TRIES, S.tries.length + 1) + '/' + TRIES : Math.ceil(Math.max(0, DUR - (now - S.t0)) / 1000));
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
    const seg = S.m === 'seguir', slow = S.m === 'calmo';
    for (const t of S.ts) {
      const q = place(t); if (!q) continue;
      const age = now - t.born;
      cx.globalAlpha = seg ? (S.in ? 1 : .55) : slow ? Math.min(1, age / 300) : 1;
      ball(q, q.r * (calm || seg ? 1 : Math.min(1, .6 + age / 200))); cx.globalAlpha = 1;
    }
  }
  if (S) {
    cx.font = font(16, 1); cx.textAlign = 'center'; S.fx = S.fx.filter((f) => now - f.t < 520);
    for (const f of S.fx) {
      const q = f.at.px != null ? { x: f.at.px, y: f.at.py, r: 7, e: 1 } : place(f.at); if (!q) continue;
      if (f.boom && now - f.t < 400) estouro(cx, q, (now - f.t) / 400, f.boom, calm);
      const k = Math.max(0, (now - f.t) / 500); if (!f.txt) continue; cx.globalAlpha = 1 - k; cx.strokeStyle = cx.fillStyle = f.col;
      if (!calm && !f.boom) { cx.lineWidth = 2; disc(q, q.r * (1 + k)); cx.stroke(); }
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
        if (can && now - S.snap > 120) { S.snap = now; o.hit = S.in; o.over = o.dx * S.ts[0].vy + o.dy * (FPS ? S.ts[0].vp : -S.ts[0].vp) > 0; S.map.push(o); }
      } else { shrink(now); S.ts.forEach((t, i) => { if (now - t.born > t.life) { pop(t, 'escapou', '#8a979b'); S.c = 0; S.lost++; next(now, i); } }); }
    }
    hud(now); if (now - S.rk > 250) { S.rk = now; avisa(); }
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
  $('sala').hidden = l.length < 2; $('rank').style.height = l.length * 30 + 'px';
  l.forEach((o, i) => {
    let r = rows[o.id];
    if (!r) { r = rows[o.id] = document.createElement('div'); r.className = 'rk' + (o.me ? ' me' : ''); r.append(document.createElement('i'), document.createElement('span'), document.createElement('b')); $('rank').append(r); }
    r.style.transform = 'translateY(' + i * 30 + 'px)'; r.children[0].textContent = i + 1; r.children[1].textContent = o.n; r.children[2].textContent = br(o.p);
  });
  return l.length > 1 ? l.findIndex((o) => o.me) + 1 : 0;
}
const key = (m) => m === 'reflexo' ? m : m + '-' + cfg.dif;   // o Reflexo não tem dificuldade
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
const janela = ctx.body.parentNode;
function show(id) {   // nos menus a janela é pequena; ela só cresce para jogar
  $('stop').hidden = FPS || id || cfg.modo !== 'calmo'; $('hud').hidden = cfg.modo === 'calmo' || mode === 'cal';
  for (const i of ['start', 'aj', 'end', 'cal', 'xh', 'count']) $(i).hidden = i !== id;
  const m = !!id && id !== 'count'; $('arena').classList.toggle('menu', m); janela.style.width = m ? 'min(440px, calc(100vw - 20px))' : '';
}
function home(msg) { $('warn').textContent = msg || ''; menu(); show('start'); }
function ajustes(msg) { $('warn2').textContent = msg || ''; info(); show('aj'); }
const NOLOCK = 'Não deu para prender o mouse, e sem isso a mira não gira. Espere um segundo e clique em Jogar de novo.';
function sorteio(m) {   // a partida 1, 2, 3... de cada modo é igual para todo mundo da sala
  const k = key(m), n = rodada[k] = (rodada[k] || 0) + 1; let h = semente ^ Math.imul(n, 2654435761); for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0;
}
async function play() {
  if (busy || !read()) return;
  busy = true; const m = cfg.modo, aim = FPS && m !== 'reflexo'; S = null; mode = 'play'; show('');
  if (aim && !await lock()) { busy = false; mode = ''; return home(NOLOCK); }
  if (fechado) { if (document.pointerLockElement) document.exitPointerLock(); return; }
  looking = aim; cam = { y: 0, p: 0 }; touch = null;
  const me = S = { m, on: false, p: 0, c: 0, mc: 0, hits: 0, shots: 0, lost: 0, early: 0, ms: 0, all: 0, good: 0, run: 0, snap: 0, map: [], tries: [], path: [], fx: [], ts: [], rk: 0, t0: performance.now(), r: rng(sorteio(m)) };
  hud(S.t0); gira(); const c = $('count'); c.hidden = false; busy = false;
  for (const n of m === 'calmo' ? [] : [3, 2, 1]) { c.replaceChildren(pixel(n, 12)); beep(420, .08); await new Promise((r) => setTimeout(r, 700)); if (me.dead || fechado) return; }
  c.hidden = true; const now = performance.now(); S.t0 = S.last = now;
  if (m === 'reflexo') arm(now); else if (m === 'seguir') walk(now); else for (let i = 0; i < (QUANTAS[m] || 1); i++) next(now, i);
  S.on = true;
}
function finish() {
  const m = S.m, me = S, k = key(m), p = Math.round(S.p), old = cfg.rec[k] || 0, rec = p > old, calmo = m === 'calmo';
  S.p = p; S.on = false; S.fx = []; $('eF').hidden = true; $('eV').hidden = calmo; free();
  if (calmo) { $('eT').textContent = S.hits === 1 ? 'Bola acertada' : 'Bolas acertadas'; $('eP').replaceChildren(pixel(br(S.hits), 6)); $('eB').textContent = ''; $('eS').replaceChildren(); $('sala').hidden = true; return setTimeout(() => { if (S === me) show('end'); }, 250); }
  if (rec) { cfg.rec[k] = p; save(); }
  meu[k] = Math.max(meu[k] || 0, p); avisa(true);
  const pos = rank();
  $('eT').textContent = MODOS[m][0] + (m === 'reflexo' ? '' : ', ' + DIFS[cfg.dif][0].toLowerCase()); $('eP').replaceChildren(pixel(br(p), 6)); $('eP').setAttribute('aria-label', br(p) + ' pontos');
  const st = m === 'reflexo' ? [['Média', Math.round(avg(S.tries)) + ' ms'], ['Melhor', Math.round(Math.min(...S.tries)) + ' ms'], ['Cedo demais', S.early]]
    : m === 'seguir' ? [['Tempo no alvo', Math.round(S.good / (S.all || 1) * 100) + '%'], ['Maior tempo sem perder', br(S.mc / 1000, 1) + ' s']]
    : [['Precisão', S.shots ? Math.round(S.hits / S.shots * 100) + '%' : '—'], ['Tempo por alvo', S.hits ? Math.round(S.ms / S.hits) + ' ms' : '—'], ['Maior sequência', S.mc], ['Escaparam', S.lost]];
  $('eS').replaceChildren(...st.map(([a, b]) => { const d = document.createElement('div'), n = document.createElement('span'), v = document.createElement('b'); n.textContent = a; v.textContent = b; d.append(n, v); return d; })); $('eS').hidden = true; $('eV').textContent = 'Ver detalhes';
  $('eB').textContent = [rec ? (old ? 'Novo recorde. O anterior era ' + br(old) + '.' : 'Seu primeiro recorde.') : old ? 'Seu recorde é ' + br(old) + '.' : '', pos ? 'Você está em ' + pos + 'º na sala.' : ''].join(' ').trim();
  $('eM').textContent = chart(m);
  setTimeout(() => { if (S === me) show('end'); }, 450);   // quem ainda está clicando não aperta "Jogar de novo" sem querer
}

// ---------- ajustes ----------
const num = (id) => Number($(id).value.trim().replace(',', '.'));
function read() {
  if (!FPS) return true;
  const s = num('sens'), d = num('dpi');
  if (!(s > 0 && s <= 20)) { ajustes('Digite a sensibilidade que aparece no CS, por exemplo 1,25.'); $('sens').focus(); return false; }
  cfg.sens = s; if (d >= 100 && d <= 32000) cfg.dpi = d; cfg.asp = $('asp').value; cfg.full = $('full').checked; save(); return true;
}
function info() { const s = num('sens'), d = num('dpi'); $('turn').textContent = s > 0 && d >= 100 ? 'Uma volta inteira são ' + br(360 / (YAW * s * d) * 2.54, 1) + ' cm de mouse.' + (cfg.fix !== 1 ? ' Com a sua correção de giro.' : '') : ''; }
function seg(id, list, cur, pick) {
  $(id).replaceChildren(...Object.keys(list).map((k) => {
    const b = document.createElement('button'); b.textContent = Array.isArray(list[k]) ? list[k][0] : list[k]; b.setAttribute('aria-pressed', k === cur);
    b.onclick = () => { pick(k); save(); const n = [...$(id).children].find((x) => x.getAttribute('aria-pressed') === 'true'); if (n) n.focus(); };
    return b;
  }));
}
function menu() {
  $('modos').replaceChildren(...Object.keys(MODOS).map((m) => {
    const b = document.createElement('button'), r = cfg.rec[key(m)], cur = pixel('>', 2); b.className = 'md'; b.setAttribute('aria-pressed', m === cfg.modo); cur.classList.add('cur');
    b.append(cur, pixel(MODOS[m][0], 2)); b.setAttribute('aria-label', MODOS[m][0] + (r ? ', recorde ' + br(r) : ''));
    if (r && m !== 'calmo') { const v = pixel(br(r), 2); v.classList.add('rc'); b.append(v); }
    b.onclick = () => escolhe(m); b.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); play(); } }; return b;
  }));
  $('dica').textContent = MODOS[cfg.modo][1];
  const ds = Object.keys(DIFS), i = ds.indexOf(cfg.dif), n = document.createElement('div'); n.className = 'nd'; n.setAttribute('aria-label', 'Dificuldade: ' + DIFS[cfg.dif][0]); n.append(pixel(DIFS[cfg.dif][0], 2));
  const seta = (para, nome) => { const b = document.createElement('button'); b.append(pixel('>', 2)); b.setAttribute('aria-label', nome); b.disabled = !ds[para]; b.onclick = () => nivel(para); return b; };
  $('difs').replaceChildren(seta(i - 1, 'Mais fácil'), n, seta(i + 1, 'Mais difícil')); $('difs').style.visibility = cfg.modo === 'reflexo' || cfg.modo === 'calmo' ? 'hidden' : '';
}
function escolhe(m) { if (!m) return; cfg.modo = m; save(); menu(); $('modos').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }
function nivel(i) { const k = Object.keys(DIFS)[i]; if (!k || $('difs').style.visibility) return; cfg.dif = k; save(); menu(); }
ouve(document, 'keydown', (e) => {   // setas escolhem, Enter joga
  if (mode || busy || $('start').hidden || !e.key.startsWith('Arrow') || janela.classList.contains('min') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
  const l = Object.keys(MODOS), i = l.indexOf(cfg.modo); e.preventDefault();
  if (e.key === 'ArrowDown') escolhe(l[i + 1]); else if (e.key === 'ArrowUp') escolhe(l[i - 1]);
  else { nivel(Object.keys(DIFS).indexOf(cfg.dif) + (e.key === 'ArrowRight' ? 1 : -1)); $('modos').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }
});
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
for (const i of ['sens', 'dpi']) $(i).oninput = () => { $('warn2').textContent = ''; info(); };
$('sens').onkeydown = (e) => { if (e.key === 'Enter') $('ajOk').click(); };
$('goBtn').onclick = $('again').onclick = play;
$('cfgBtn').onclick = () => { S = null; home(); }; $('cOk').onclick = () => ajustes();
$('ajBtn').onclick = () => ajustes(); $('ajOk').onclick = () => { if (read()) home(); };
$('eV').onclick = () => { const v = $('eS').hidden; $('eS').hidden = $('eF').hidden = !v; $('eV').textContent = v ? 'Esconder detalhes' : 'Ver detalhes'; };
$('calBtn').onclick = $('cNo').onclick = startCal;
$('xBtn').onclick = () => { if (read()) { look(); show('xh'); } };
$('xOk').onclick = () => ajustes();
$('xt').oninput = () => { cfg.xt = Number($('xt').value); save(); look(); };
$('cFix').onclick = () => { cfg.fix *= 360 / Math.abs(spin); save(); ajustes('Giro corrigido. Confira de novo para ter certeza.'); };
$('stop').onclick = () => { if (S && S.on) finish(); };
$('som').checked = cfg.som; $('som').onchange = () => { cfg.som = $('som').checked; save(); beep(620, .09); };
$('lim').value = cfg.fps; $('lim').onchange = () => { cfg.fps = Number($('lim').value) || 0; save(); };
if (!FPS) { $('arena').style.aspectRatio = '4/5'; $('cfg').hidden = $('xBtn').hidden = $('calBtn').hidden = true; }
$('logo').append(pixel('MIRA', 8)); raiz.querySelectorAll('.go').forEach((b) => { const t = b.textContent; b.setAttribute('aria-label', t); b.replaceChildren(pixel(t, b === $('goBtn') ? 3 : 2)); });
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
  janela.style.width = ''; ctx.broadcastOnly('sai', {}); estilo.remove(); raiz.remove();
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
