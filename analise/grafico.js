// Os dois gráficos do analisador, desenhados na mão (SVG), sem biblioteca: a vantagem ao longo da partida e a precisão ao longo do tempo.
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...f) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...f); return e; };
const d = (cl, t) => { const e = document.createElement('div'); e.className = cl; if (t) e.textContent = t; return e; };

class Grafico {   // moldura comum: redesenha quando muda de tamanho e mostra o quadrinho com os valores
  constructor(altura) {
    this.el = d('graf'); this.svg = s('svg'); this.dica = d('dica'); this.dica.hidden = true; this.el.append(this.svg, this.dica); this.alt = altura; this.larg = 0;
    this.obs = new ResizeObserver(() => { const w = this.el.clientWidth; if (w && w !== this.larg) { this.larg = w; this.pinta(); } }); this.obs.observe(this.el);
    this.el.addEventListener('pointermove', (e) => { const i = this.perto(e); if (i !== this.sobre) this.aponta(i); });
    this.el.addEventListener('pointerleave', () => this.aponta(-1));
    this.el.addEventListener('click', (e) => { const i = this.perto(e); if (i >= 0 && this.aoIr) this.aoIr(i); });
    this.sobre = -1;
  }
  perto(e) { const r = this.el.getBoundingClientRect(); return this.n < 0 ? -1 : this.acha(e.clientX - r.left); }
  aponta(i) {
    this.sobre = i; const t = i < 0 ? null : this.rotulo(i);
    this.dica.hidden = !t; if (this.fio) this.fio.setAttribute('visibility', t ? 'visible' : 'hidden');
    if (!t) return;
    const [x, y] = this.xy(i); this.fio.setAttribute('x1', x); this.fio.setAttribute('x2', x);
    this.dica.replaceChildren(...t.map((l, k) => { const e = d(k ? 'd2' : 'd1', l); return e; }));
    const w = this.dica.offsetWidth; this.dica.style.left = Math.max(0, Math.min(this.larg - w, x - w / 2)) + 'px'; this.dica.style.top = (y < this.alt / 2 ? y + 14 : y - this.dica.offsetHeight - 14) + 'px';
  }
  fecha() { this.obs.disconnect(); }
}

// Vantagem na partida: a parte clara é a chance de vitória das brancas (de 0 a 100%), a escura é a das pretas
export class GraficoPartida extends Grafico {
  constructor(aoIr) { super(118); this.aoIr = aoIr; this.n = -1; this.el.classList.add('g-partida'); this.el.tabIndex = 0; this.el.setAttribute('role', 'slider'); this.el.setAttribute('aria-label', 'Gráfico de avaliação da partida'); }
  // ch: chance das brancas em cada posição (null = ainda não analisada); marcas: [{ i, id, sinal }]; dica(i): linhas do quadrinho; num(i): número do lance
  dados(o) { Object.assign(this, o); this.n = this.ch.length - 1; this.el.setAttribute('aria-valuemax', this.n); if (this.larg) this.pinta(); }
  em(i) { this.atual = i; this.el.setAttribute('aria-valuenow', i); this.el.setAttribute('aria-valuetext', this.dica1 ? this.dica1(i).join(', ') : ''); if (this.agora) { const [x] = this.xy(i); this.agora.setAttribute('x1', x); this.agora.setAttribute('x2', x); } }
  rotulo(i) { return this.ch[i] == null ? null : this.dica1(i); }
  get base() { return this.alt - 18; }
  xy(i) { return [this.n ? i / this.n * this.larg : 0, (100 - (this.ch[i] ?? 50)) / 100 * this.base]; }
  acha(x) { return Math.max(0, Math.min(this.n, Math.round(x / this.larg * this.n))); }
  pinta() {
    if (this.n < 0 || !this.larg) return;
    const W = this.larg, H = this.base, v = this.svg, trechos = []; let t = null;
    v.setAttribute('viewBox', `0 0 ${W} ${this.alt}`); v.setAttribute('height', this.alt);
    this.ch.forEach((c, i) => { if (c == null) { t = null; return; } if (!t) trechos.push(t = []); t.push(this.xy(i)); });
    const linha = (p) => 'M' + p.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L');
    const clip = 'c' + Math.random().toString(36).slice(2);
    const fundo = s('g', { 'clip-path': `url(#${clip})` }, s('rect', { class: 'vazio-g', width: W, height: H }), ...trechos.map((p) => s('rect', { class: 'pretas', x: p[0][0], width: p[p.length - 1][0] - p[0][0], height: H })), ...trechos.map((p) => s('path', { class: 'brancas', d: linha(p) + `L${p[p.length - 1][0].toFixed(1)} ${H}L${p[0][0].toFixed(1)} ${H}z` })));
    const passo = [5, 10, 20, 40, 80].find((k) => (this.n / 2 / k) * 44 < W) || 100, nums = [];
    for (let k = passo; k * 2 <= this.n; k += passo) nums.push(s('text', { class: 'eixo', x: this.xy(k * 2 - 1)[0], y: this.alt - 4, 'text-anchor': 'middle' }, String(k)));
    this.agora = s('line', { class: 'agora', y1: 0, y2: H }); this.fio = s('line', { class: 'fio', y1: 0, y2: H, visibility: 'hidden' });
    // notas perto demais uma da outra se cobrem: a mais grave fica por cima
    const marcas = this.marcas.map((m) => { const [x, y] = this.xy(m.i), cy = Math.max(9, Math.min(H - 9, y)), cx = Math.max(9, Math.min(W - 9, x)); return s('g', { class: 'nota c-' + m.id, transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)})` }, s('circle', { r: 8 }), m.sinal[2] ? s('path', { d: m.sinal, transform: 'scale(.42) translate(-12 -12)' }) : s('text', { y: 3.6, 'text-anchor': 'middle' }, m.sinal)); });
    v.replaceChildren(s('defs', {}, s('clipPath', { id: clip }, s('rect', { width: W, height: H, rx: 8 }))), fundo, s('line', { class: 'meio', x1: 0, x2: W, y1: H / 2, y2: H / 2 }), this.agora, this.fio, ...marcas, ...nums);
    this.em(this.atual || 0); if (this.sobre >= 0) this.aponta(this.sobre);
  }
}

// Precisão partida por partida, da mais antiga para a mais nova
export class GraficoPrecisao extends Grafico {
  constructor(aoIr) { super(198); this.aoIr = aoIr; this.n = -1; this.el.classList.add('g-precisao'); }
  dados(pontos) { this.pts = pontos; this.n = pontos.length - 1; this.min = Math.max(0, Math.floor((Math.min(...pontos.map((p) => p.v)) - 5) / 10) * 10); if (this.larg) this.pinta(); }
  xy(i) { const a = 34, b = this.larg - 12; return [this.n ? a + (b - a) * i / this.n : (a + b) / 2, 10 + (100 - this.pts[i].v) / (100 - this.min) * (this.alt - 40)]; }
  acha(x) { return this.n ? Math.max(0, Math.min(this.n, Math.round((x - 34) / (this.larg - 46) * this.n))) : 0; }
  rotulo(i) { return this.pts[i].dica; }
  pinta() {
    if (this.n < 0 || !this.larg) return;
    const W = this.larg, v = this.svg, ps = this.pts.map((_, i) => this.xy(i)), y = (k) => 10 + (100 - k) / (100 - this.min) * (this.alt - 40), grade = [], ult = this.pts[this.n];
    v.setAttribute('viewBox', `0 0 ${W} ${this.alt}`); v.setAttribute('height', this.alt);
    for (let k = this.min; k <= 100; k += this.min < 50 ? 25 : 10) grade.push(s('line', { class: 'grade', x1: 34, x2: W, y1: y(k), y2: y(k) }), s('text', { class: 'eixo', x: 26, y: y(k) + 4, 'text-anchor': 'end' }, String(k)));
    if (this.pts[0].quando) grade.push(s('text', { class: 'eixo', x: 34, y: this.alt - 4 }, this.pts[0].quando));
    if (ult.quando && ult.quando !== this.pts[0].quando) grade.push(s('text', { class: 'eixo', x: W, y: this.alt - 4, 'text-anchor': 'end' }, ult.quando));
    this.fio = s('line', { class: 'fio', y1: 6, y2: this.alt - 28, visibility: 'hidden' });
    v.replaceChildren(...grade, this.fio, s('path', { class: 'linha-g', d: 'M' + ps.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L') }), ...(ps.length > 60 ? [ps[ps.length - 1]] : ps).map(([x, yy]) => s('circle', { class: 'ponto', cx: x, cy: yy, r: 4 })));
    if (this.sobre >= 0) this.aponta(this.sobre);
  }
}
