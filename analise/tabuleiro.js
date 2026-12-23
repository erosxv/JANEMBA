// Tabuleiro na tela: destaques, seta do melhor lance, setas de cálculo, nota do lance e jogar com o mouse ou o dedo.
import { de, para, promo, legais, faz, xeque, nome, Q, N, R, B } from './regras.js';
import './visual.js';   // peças, skins e setas: o mesmo arquivo do jogo de xadrez da sala

const { peca, riscos, semMenu } = window.CZVisual;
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
    this.el.addEventListener('contextmenu', (e) => e.preventDefault()); this.riscos = riscos(this.el, this.grade, (e) => this.casaDe(e), (s) => this.onde(s), { agora: () => this.p, legais, faz });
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
    const outra = !this.p || p.b.some((x, i) => x !== this.p.b[i]);
    this.p = p; this.virado = virado; this.larga(); this.tiraEscolha(); this.riscos[outra ? 'limpa' : 'pinta']();   // as setas de cálculo são da posição em que foram feitas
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
    if (e.button === 2) { const tinha = !!this.pega || this.sel >= 0 || !!this.caixa; this.cancela(); this.riscos.desce(e, tinha); return; }
    if (!e.button) this.riscos.limpa();
    if (e.pointerType === 'touch' || e.button || !this.p || this.caixa) return;
    const s = this.casaDe(e), v = this.pc.find((x) => x.s === s);
    if (v && v.x * this.p.t > 0) { this.pega = { v, x: e.clientX, y: e.clientY, id: e.pointerId, anda: false }; e.preventDefault(); }
  }
  move(e) {
    const g = this.pega; if (!g) return;
    if (e.buttons & 2) return this.cancela();   // com o esquerdo apertado, o direito chega aqui, e não no pointerdown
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
  cancela() {   // botão direito: larga a peça da mão, ou a escolhida
    if (this.pega) { this.arrastou = true; semMenu(); }   // a peça pode estar fora do tabuleiro quando o botão subir
    this.tiraEscolha(); this.larga(); this.pc.forEach((v) => this.poe(v));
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
