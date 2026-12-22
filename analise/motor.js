// Conversa com o Stockfish, que roda dentro do navegador (WebAssembly), em segundo plano. Nenhuma posição sai do aparelho.
// O Stockfish é um programa à parte (pasta motor/, licença GPL v3): aqui só trocamos mensagens de texto com ele, no padrão UCI.
import { finais } from './classifica.js';

const ARQUIVO = new URL('motor/stockfish-19-lite-single.js', import.meta.url).href;
export const NIVEIS = {   // quantas posições olhar em cada lance
  rapida: { nome: 'Rápida', nos: 60000 }, normal: { nome: 'Normal', nos: 250000 }, profunda: { nome: 'Profunda', nos: 1000000 }
};
export const NUCLEOS = Math.max(1, Math.min(8, navigator.hardwareConcurrency || 2));
// Cada núcleo ocupa uns 65 MB enquanto analisa: dentro do CallZinha é um só, para a call continuar leve
export const NO_APP = !/^https?:$/.test(location.protocol) || window.parent !== window || !!window.Capacitor;
export const nucleosPadrao = () => (NO_APP || NUCLEOS < 4 || navigator.deviceMemory <= 2 ? 1 : 2);

class Motor {
  constructor() {
    this.w = new Worker(ARQUIVO); this.ouve = this.falha = null; this.t = 0;
    this.w.onmessage = (e) => { for (const l of String(e.data).split('\n')) if (this.ouve) this.ouve(l.trim()); };
    this.w.onerror = (e) => { e.preventDefault(); if (this.falha) this.falha(new Error('O Stockfish não abriu neste aparelho.')); };
  }
  pede(cmds, fim, cada, espera = 60000) {   // manda comandos e espera a linha que marca o fim
    return new Promise((ok, no) => {
      const acaba = (f, v) => { clearTimeout(this.t); this.ouve = this.falha = null; f(v); }, conta = () => { clearTimeout(this.t); this.t = setTimeout(() => acaba(no, new Error('O Stockfish parou de responder.')), espera); };
      this.ouve = (l) => { conta(); if (cada) cada(l); if (fim.test(l)) acaba(ok, l); };
      this.falha = (e) => acaba(no, e);
      conta(); cmds.forEach((c) => this.w.postMessage(c));
    });
  }
  async abre(linhas) { await this.pede(['uci'], /^uciok/); await this.pede(['setoption name Hash value 16', 'setoption name MultiPV value ' + linhas, 'ucinewgame', 'isready'], /^readyok/); return this; }
  // vez: 1 se as brancas jogam. Devolve a avaliação no ponto de vista das brancas
  async pensa(posicao, vez, nos, aoVer) {
    const l = []; let pr = 0;
    const melhor = await this.pede([posicao, 'go nodes ' + nos], /^bestmove/, (x) => {
      const m = /^info .*?\bdepth (\d+) .*?\bmultipv (\d+) score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*?\bpv (.+)$/.exec(x);
      if (!m) return;
      l[m[2] - 1] = { [m[3] === 'cp' ? 'cp' : 'mt']: m[4] * vez + 0, pv: m[5].split(' ').slice(0, 12) }; if (m[2] === '1') pr = +m[1];
      if (aoVer) aoVer({ l: l.slice(), pr });
    });
    const u = melhor.split(' ')[1];
    if (!l.length || !l[0]) throw new Error('O Stockfish não respondeu a esta posição.');
    if (l[0].pv[0] !== u && l[1] && l[1].pv[0] === u) l.reverse();
    return { l: l.filter(Boolean), pr };
  }
  para() { this.w.postMessage('stop'); }
  fecha() { clearTimeout(this.t); this.w.terminate(); this.ouve = this.falha = null; }
}
const posicao = (g, i) => 'position ' + (g.fen0 ? 'fen ' + g.fen0 : 'startpos') + (i ? ' moves ' + g.uci.slice(0, i).join(' ') : '');
const vez = (g, i) => ((g.fen0 && g.fen0.split(' ')[1] === 'b' ? 1 : 0) + i) % 2 ? -1 : 1;

// Analisa todas as posições da partida, do fim para o começo: assim o motor já conhece o que vem depois de cada lance.
// Quando acaba (ou é cancelado) os motores são fechados e a memória deles volta para o sistema.
export async function analisa(g, { nos, nucleos, sinal, aoVer }) {
  const total = g.uci.length + 1, fins = finais(g), avs = [], blocos = []; let feitos = 0;
  for (let f = total, passo = Math.max(4, Math.ceil(total / (nucleos * 3))); f > 0; f -= passo) blocos.push([f - 1, Math.max(0, f - passo)]);
  const abertos = new Set(), cancela = () => abertos.forEach((m) => m.fecha());
  let sai; const cancelado = new Promise((_, no) => { sai = () => { cancela(); no(new DOMException('Análise cancelada', 'AbortError')); }; });
  if (sinal.aborted) throw new DOMException('Análise cancelada', 'AbortError');
  sinal.addEventListener('abort', sai);
  const novo = async () => { const m = new Motor(); abertos.add(m); return m.abre(2); };
  const trabalha = async () => {
    let m = null;
    while (blocos.length) {
      const [a, z] = blocos.shift();
      for (let i = a; i >= z; i--) {
        if (fins[i]) avs[i] = fins[i];
        else {
          for (let vezes = 0; ; vezes++) {   // se o motor travar, abre outro e tenta de novo uma vez
            try { m = m || await novo(); avs[i] = await m.pensa(posicao(g, i), vez(g, i), nos); break; }
            catch (e) { if (m) { m.fecha(); abertos.delete(m); } m = null; if (vezes || sinal.aborted) throw e; }
          }
        }
        feitos++; if (aoVer) aoVer(i, avs[i], feitos, total);
      }
    }
    if (m) { m.fecha(); abertos.delete(m); }
  };
  try { await Promise.race([Promise.all(Array.from({ length: Math.min(nucleos, blocos.length) }, trabalha)), cancelado]); }
  finally { sinal.removeEventListener('abort', sai); cancela(); }
  return avs;
}

// Avalia uma posição solta, para quem está testando lances no tabuleiro. Só existe enquanto a pessoa testa:
// 15 segundos depois da última resposta o motor é fechado, e volta sozinho no próximo lance.
export class AoVivo {
  constructor() { this.m = null; this.n = this.sono = 0; }
  async ve(g, uci, aoVer) {
    const meu = ++this.n, jogo = { fen0: g.fen0, uci }; clearTimeout(this.sono);
    if (this.pensando) { this.m.para(); try { await this.pensando; } catch (e) {} }
    if (meu !== this.n) return;
    try {
      if (!this.m) { const m = this.m = new Motor(); this.pensando = m.abre(2); await this.pensando; }
      if (meu !== this.n) return;
      this.pensando = this.m.pensa(posicao(jogo, uci.length), vez(jogo, uci.length), 1500000, (av) => { if (meu === this.n) aoVer(av, false); });
      const av = await this.pensando; this.pensando = null; if (meu !== this.n) return;
      this.sono = setTimeout(() => this.fecha(), 15000); aoVer(av, true);
    } catch (e) { if (this.m) this.m.fecha(); this.m = this.pensando = null; if (meu === this.n) throw e; }
  }
  fecha() { this.n++; clearTimeout(this.sono); if (this.m) this.m.fecha(); this.m = this.pensando = null; }
}
