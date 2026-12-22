// Tabuleiro na tela: peças, destaques, seta do melhor lance, nota do lance e jogar com o mouse ou o dedo.
import { de, para, promo, legais, xeque, nome, Q, N, R, B } from './regras.js';

// Peças desenhadas para o CallZinha (as mesmas do jogo de xadrez da sala)
const BASE = '<rect x="9.5" y="34" width="26" height="5.5" rx="2"/>';
const DES = ['',
  '<path d="M22.5 8.5a6 6 0 0 1 3.7 10.7h2.1v3h-2.6c.3 5 2 8.3 5.3 11.8H14c3.3-3.5 5-6.8 5.3-11.8h-2.6v-3h2.1a6 6 0 0 1 3.7-10.7z"/>',
  '<path d="M13.5 34c0-6.2 3-9 6.9-12.4-2.3.3-4.2 1.2-5.6 2.9l-2.1 1.5-3.2-2.6c.6-4.7 3.3-8.6 6.7-11.2l-.4-5.7 5 3.3c8.2.2 13.7 6.3 13.7 15.7 0 3.2-.4 6-1 8.5z"/><circle class="t" cx="19.3" cy="15.6" r="1.5"/>',
  '<path d="M22.5 4.5a2.7 2.7 0 0 1 1.9 4.6c4.1 2.9 6.8 6.7 6.8 10.9 0 3.1-1.5 5.4-4 6.9l2.3 7.1h-14l2.3-7.1c-2.5-1.5-4-3.8-4-6.9 0-4.2 2.7-8 6.8-10.9a2.7 2.7 0 0 1 1.9-4.6z"/><path class="r" d="M22.5 14.5v8M18.5 18.5h8"/>',
  '<path d="M11.5 7.5H17v4h3v-4h5v4h3v-4h5.5v9.3l-3.5 3V30l2.5 4h-20l2.5-4V19.8l-3.5-3z"/><path class="r" d="M16 20.5h13"/>',
  '<path d="M8 13.5l6.6 8L16.5 9l6 10.5 6-10.5 1.9 12.5 6.6-8L32.5 34h-20z"/><circle cx="8" cy="12" r="2.3"/><circle cx="16.5" cy="8" r="2.3"/><circle cx="28.5" cy="8" r="2.3"/><circle cx="37" cy="12" r="2.3"/>',
  '<path d="M21 3.5h3v3h3v3h-3v4.3c4-3.3 12-2 12 4.7 0 5-3.8 8.5-5 15.5H14c-1.2-7-5-10.5-5-15.5 0-6.7 8-8 12-4.7V9.5h-3v-3h3z"/><path class="r" d="M22.5 17.5V29"/>'];
export const peca = (x) => '<svg viewBox="0 0 45 45" class="' + (x > 0 ? 'br' : 'pt') + '" aria-hidden="true">' + DES[Math.abs(x)] + BASE + '</svg>';
const NOMES = ['', 'peão', 'cavalo', 'bispo', 'torre', 'dama', 'rei'];
const cria = (tag, cl) => { const e = document.createElement(tag); if (cl) e.className = cl; return e; };

export class Tabuleiro {
  constructor(aoMover) {
    this.aoMover = aoMover; this.virado = false; this.p = null; this.pc = []; this.sel = -1; this.vao = []; this.pega = null;
    this.el = cria('div', 'tab'); this.grade = cria('div', 'casas'); this.casas = [];
    for (let i = 0; i < 64; i++) { const c = cria('div', ((i >> 3) + i) & 1 ? 'e' : ''); this.casas.push(c); this.grade.append(c); }
    this.pecas = cria('div', 'pecas'); this.setas = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.setas.setAttribute('class', 'setas'); this.setas.setAttribute('viewBox', '0 0 8 8');
    this.marca = cria('span', 'marca'); this.marca.hidden = true;
    this.el.append(this.grade, this.pecas, this.setas, this.marca); this.el.setAttribute('role', 'img');
    this.el.addEventListener('pointerdown', (e) => this.desce(e)); this.el.addEventListener('pointermove', (e) => this.move(e));
    this.el.addEventListener('pointerup', (e) => this.sobe(e)); this.el.addEventListener('pointercancel', () => this.larga()); this.el.addEventListener('click', (e) => this.clica(e));
  }
  onde(s) { const c = s & 7, l = s >> 4; return this.virado ? [7 - c, l] : [c, 7 - l]; }   // coluna e linha na tela
  casaDe(e) {
    const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : this.virado ? y * 16 + 7 - x : (7 - y) * 16 + x;
  }
  div(s) { const [x, y] = this.onde(s); return this.casas[y * 8 + x]; }
  poe(v, s = v.s) { const [x, y] = this.onde(s); v.e.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }

  // ult: lance que levou até aqui; cl: nota dele; seta: melhor lance agora
  mostra(p, { ult = 0, cl = null, seta = 0, virado = this.virado } = {}) {
    this.p = p; this.virado = virado; this.larga(); this.tiraEscolha();
    this.casas.forEach((c, i) => {
      const x = i & 7, y = i >> 3, s = virado ? y * 16 + 7 - x : (7 - y) * 16 + x;
      c.className = (x + y) & 1 ? 'e' : ''; c.dataset.l = x ? '' : nome(s)[1]; c.dataset.c = y < 7 ? '' : nome(s)[0];
    });
    if (ult) { this.div(de(ult)).classList.add('ult'); this.div(para(ult)).classList.add('ult'); }
    if (xeque(p)) this.div(p.k[p.t > 0 ? 0 : 1]).classList.add('xq');
    const novas = [], velhas = this.pc.slice(); this.pc = [];
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s]) novas.push([s, p.b[s]]);
    const falta = novas.filter(([s, x]) => { const i = velhas.findIndex((v) => v.s === s && v.x === x); if (i < 0) return true; this.pc.push(velhas.splice(i, 1)[0]); return false; });
    for (const [s, x] of falta) {   // a peça igual mais perto desliza até a casa nova; se não houver, aparece
      let i = -1, perto = 99; velhas.forEach((v, k) => { const d = Math.abs((v.s >> 4) - (s >> 4)) + Math.abs((v.s & 7) - (s & 7)); if (v.x === x && d < perto) { perto = d; i = k; } });
      let v; if (i >= 0) { v = velhas.splice(i, 1)[0]; v.s = s; this.pecas.append(v.e); } else { v = { s, x, e: cria('div', 'pc') }; v.e.innerHTML = peca(x); this.poe(v); this.pecas.append(v.e); }
      this.pc.push(v);
    }
    velhas.forEach((v) => v.e.remove()); this.pc.forEach((v) => this.poe(v));
    this.setas.innerHTML = seta ? this.flecha(seta) : '';
    this.marca.hidden = !cl;
    if (cl) { const [x, y] = this.onde(para(ult)); this.marca.className = 'marca selo c-' + cl.id; this.marca.textContent = cl.sinal; this.marca.style.left = Math.min(x + 1, 7.75) * 12.5 + '%'; this.marca.style.top = Math.max(y, .25) * 12.5 + '%'; }
    this.el.setAttribute('aria-label', 'Tabuleiro. ' + this.pc.map((v) => NOMES[Math.abs(v.x)] + (v.x > 0 ? ' branco ' : ' preto ') + nome(v.s)).join(', '));
  }
  flecha(m) {
    const [a, b] = this.onde(de(m)), [c, d] = this.onde(para(m)), dx = c - a, dy = d - b, n = Math.hypot(dx, dy), g = Math.atan2(dy, dx) * 180 / Math.PI;
    return `<path transform="translate(${a + .5} ${b + .5}) rotate(${g})" d="M.32-.085H${n - .42}V-.24L${n - .06} 0 ${n - .42}.24V.085H.32z"/>`;
  }

  // ---------- jogar ----------
  escolhe(s) {
    this.casas.forEach((c) => c.classList.remove('sel', 'vai', 'come')); this.sel = s; this.vao = s < 0 ? [] : legais(this.p).filter((m) => de(m) === s);
    if (s < 0) return;
    this.div(s).classList.add('sel');
    this.vao.forEach((m) => { this.div(para(m)).classList.add('vai'); if (this.p.b[para(m)]) this.div(para(m)).classList.add('come'); });
  }
  joga(s) {   // tenta ir da casa escolhida até s
    const ms = this.vao.filter((m) => para(m) === s);
    if (!ms.length) return false;
    this.escolhe(-1);
    if (ms.length === 1) { this.aoMover(ms[0]); return true; }
    const cx = this.caixa = cria('div', 'prom'), dentro = cria('div');
    for (const x of [Q, R, B, N]) { const b = cria('button'); b.innerHTML = peca(x * this.p.t); b.setAttribute('aria-label', 'Virar ' + NOMES[x]); b.addEventListener('click', (e) => { e.stopPropagation(); this.tiraEscolha(); this.aoMover(ms.find((m) => promo(m) === x)); }); dentro.append(b); }
    cx.append(dentro); cx.addEventListener('click', (e) => { e.stopPropagation(); this.tiraEscolha(); this.pc.forEach((v) => this.poe(v)); }); this.el.append(cx); dentro.firstChild.focus();
    return true;
  }
  tiraEscolha() { if (this.caixa) this.caixa.remove(); this.caixa = null; }
  desce(e) {   // arrastar é só com mouse ou caneta: com o dedo, deslizar no tabuleiro rola a página
    this.arrastou = false;
    if (e.pointerType === 'touch' || e.button || !this.p || this.caixa) return;
    const s = this.casaDe(e), v = this.pc.find((x) => x.s === s);
    if (v && v.x * this.p.t > 0) { this.pega = { v, x: e.clientX, y: e.clientY, id: e.pointerId, anda: false }; e.preventDefault(); }
  }
  move(e) {
    const g = this.pega; if (!g) return;
    if (!g.anda) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
      g.anda = true; this.el.setPointerCapture(g.id); g.v.e.classList.add('mao'); this.escolhe(g.v.s);
    }
    const r = this.el.getBoundingClientRect(), t = r.width / 8;
    g.v.e.style.transform = `translate(${(e.clientX - r.left) / t * 100 - 50}%, ${(e.clientY - r.top) / t * 100 - 50}%)`;
  }
  sobe(e) {
    const g = this.pega; if (!g) return; this.pega = null;
    if (!g.anda) return;
    this.arrastou = true; g.v.e.classList.remove('mao'); const s = this.casaDe(e);
    if (s >= 0 && this.vao.some((m) => para(m) === s)) { this.poe(g.v, s); this.joga(s); } else { this.poe(g.v); this.escolhe(-1); }
  }
  larga() { if (this.pega) { this.pega.v.e.classList.remove('mao'); this.poe(this.pega.v); this.pega = null; } if (this.sel >= 0) this.escolhe(-1); }
  clica(e) {
    if (this.arrastou) { this.arrastou = false; return; }
    if (!this.p || this.caixa) return;
    const s = this.casaDe(e); if (s < 0) return;
    if (this.sel >= 0 && this.joga(s)) return;
    this.escolhe(this.p.b[s] * this.p.t > 0 && s !== this.sel ? s : -1);
  }
}
