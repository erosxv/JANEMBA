// Transforma as avaliações do motor em notas para cada lance: brilhante, erro, capivarada, precisão da partida e a explicação.
// Avaliação de uma posição, sempre do ponto de vista das brancas: { l: [{ cp ou mt, pv: ['e2e4', ...] }, ...], pr: profundidade } ou { fim: 1 | 0 | -1 }
import { P, N, K, Q, de, para, promo, deFen, inicio, legais, faz, desfaz, lerUci, paraUci, san, nome, chave, semMaterial, xeque } from './regras.js';
import { aberturas } from './aberturas.js';

export const CLASSES = {
  brilhante: { nome: 'Brilhante', varios: 'Brilhantes', sinal: '!!', nag: '$3' },
  otimo: { nome: 'Excelente', varios: 'Excelentes', sinal: '!', nag: '$1' },
  livro: { nome: 'Livro', varios: 'Livro', sinal: 'M11 6Q7 3 2 5v13q5-2 9 1zM13 6q4-3 9-1v13q-5-2-9 1z', nag: '' },
  melhor: { nome: 'Melhor lance', varios: 'Melhores', sinal: 'M12 2l3 6.500 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21.100l1.400-7L2 9.300l7-.8z', nag: '' },
  excelente: { nome: 'Ótimo', varios: 'Ótimos', sinal: 'M3 10h4v11H3zM9 10l4-8q3 0 2 7h6l-2 12H9z', nag: '' },
  bom: { nome: 'Bom', varios: 'Bons', sinal: 'M3 13l3-3 4 4 8-9 3 3L10 20z', nag: '' },
  imprecisao: { nome: 'Imprecisão', varios: 'Imprecisões', sinal: '?!', nag: '$6' },
  erro: { nome: 'Erro', varios: 'Erros', sinal: '?', nag: '$2' },
  perdida: { nome: 'Chance perdida', varios: 'Chances perdidas', sinal: 'M5 8l3-3 4 4 4-4 3 3-4 4 4 4-3 3-4-4-4 4-3-3 4-4z', nag: '$2' },
  capivarada: { nome: 'Capivarada', varios: 'Capivaradas', sinal: '??', nag: '$4' }
};
export const RUINS = ['imprecisao', 'erro', 'perdida', 'capivarada'];
export const sinal = (id) => { const s = CLASSES[id].sinal; return s[2] ? `<svg viewBox="0 0 24 24"><path d="${s}"/></svg>` : s; };   // o desenho dentro da bolinha: sinal escrito ou figura

const VALOR = [0, 1, 3, 3, 5, 9, 0], PECA = ['', 'o peão', 'o cavalo', 'o bispo', 'a torre', 'a dama', 'o rei'];
// Chance de vitória (0 a 100) a partir da vantagem em centésimos de peão. A curva é a que o Lichess publicou, medida em partidas de gente.
const curva = (a) => (a.mt ? (a.mt > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * a.cp)));
export const chance = (av) => (av.fim !== undefined ? 50 + 50 * av.fim : curva(av.l[0]));
const nota = (perda) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * perda) - 3.1669));

export function texto(av) {   // +1,2 | −0,4 | M3 (mate em 3) | 1-0
  if (!av) return '';
  if (av.fim !== undefined) return av.fim > 0 ? '1-0' : av.fim < 0 ? '0-1' : '½';
  const a = av.l ? av.l[0] : av;
  if (a.mt) return (a.mt < 0 ? '−' : '') + 'M' + Math.abs(a.mt);
  const v = Math.round(a.cp / 10) / 10;
  return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1).replace('.', ',');
}

export function percorre(g, cb) {   // passa pela partida; cb recebe a posição ANTES do lance i (ou a posição final, com m = 0)
  const p = g.fen0 ? deFen(g.fen0) : inicio();
  g.uci.forEach((u, i) => { const ls = legais(p), m = lerUci(p, u, ls); cb(p, m, i, ls); faz(p, m); p.u.length = 0; });
  cb(p, 0, g.uci.length, legais(p));
  return p;
}
export function finais(g) {   // posições que as regras já resolvem (mate, afogamento, empate): não precisam do motor
  const vistas = new Map(), r = [];
  percorre(g, (p, m, i, ls) => {
    const c = chave(p), n = (vistas.get(c) || 0) + 1; vistas.set(c, n);
    if (!ls.length) r[i] = { fim: xeque(p) ? -p.t : 0 };
    else if (semMaterial(p) || (!m && (n >= 3 || p.h >= 100))) r[i] = { fim: 0 };
  });
  return r;
}

function troca(p, s) {   // quanto ganha quem joga, capturando na casa s e trocando enquanto valer a pena
  let m = 0, v = 99;
  for (const x of legais(p)) if (para(x) === s && VALOR[Math.abs(p.b[de(x)])] + (Math.abs(p.b[de(x)]) === K ? 50 : 0) < v && (!promo(x) || promo(x) === Q)) { m = x; v = VALOR[Math.abs(p.b[de(x)])] + (Math.abs(p.b[de(x)]) === K ? 50 : 0); }
  if (!m || !p.b[s]) return 0;
  const g = VALOR[Math.abs(p.b[s])] + (promo(m) ? 8 : 0);
  faz(p, m); const r = Math.max(0, g - troca(p, s)); desfaz(p);
  return r;
}
function solta(p) {   // a peça (não peão) que o adversário, que joga agora, ganha com mais lucro: [quanto, casa]
  let r = [0, -1];
  for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const x = -p.b[s] * p.t; if (x >= N && x <= Q) { const g = troca(p, s); if (g > r[0]) r = [g, s]; } }
  return r;
}
// Sacrifício: depois do lance o adversário pode ganhar pelo menos uma peça por peão, e dava para não entregar nada.
function sacrificio(p, m, ls) {
  const custo = (x) => { const g = VALOR[Math.abs(p.b[para(x)])] + (promo(x) ? 8 : 0); faz(p, x); const [q, s] = solta(p), t = s < 0 ? 0 : Math.abs(p.b[s]); desfaz(p); return [q - g, t]; };
  const [c, peca] = custo(m);
  return c >= 2 && ls.some((x) => x !== m && custo(x)[0] < 2) ? peca : 0;
}

export function classifica(g, avs) {
  const livro = aberturas(), ch = avs.map(chance), lances = [], n = g.uci.length;
  let abertura = '', noLivro = !g.fen0, antes = 0;
  percorre(g, (p, m, i, ls) => {
    if (!m) return;
    const cor = p.t, u = paraUci(m), av = avs[i], melhor = av.l && av.l[0], outro = av.l && av.l[1];
    const lado = (c) => (cor > 0 ? c : 100 - c), ganhava = lado(ch[i]), ganha = lado(ch[i + 1]);
    const igual = melhor && melhor.pv[0] === u, perda = igual ? 0 : Math.max(0, ganhava - ganha), alternativa = outro ? lado(curva(igual ? outro : melhor)) : 0;
    const retoma = antes && para(antes) === para(m) && p.b[para(m)], mate = avs[i + 1].fim === cor;
    let peca = 0;
    if (noLivro) { faz(p, m); const nm = livro.get(chave(p)); desfaz(p); if (nm === undefined) noLivro = false; else if (nm) abertura = nm; }
    let cl = perda < 2 ? 'excelente' : perda < 5 ? 'bom' : perda < 10 ? 'imprecisao' : perda < 20 ? 'erro' : 'capivarada';
    if (perda >= 10 && i && lances[i - 1].pd >= 10 && ganha >= 40) cl = 'perdida';   // o adversário errou, e o presente voltou para ele sem que a partida ficasse perdida
    if (igual || mate) cl = 'melhor';
    if (noLivro && perda < 10) cl = 'livro';
    else if (ls.length > 1 && perda < 2 && !mate) {
      if (ganha >= 50 && alternativa < 97 && (peca = sacrificio(p, m, ls))) cl = 'brilhante';
      // o único lance bom: com o segundo melhor a vantagem some (retomar uma peça ou pegar o que está solto não conta)
      else if (igual && outro && ganha >= 30 && alternativa < 58 && ganha - alternativa >= 15 && !retoma && !troca1(p, m)) cl = 'otimo';
    }
    lances.push({ cl, pd: Math.round(perda * 10) / 10, nt: Math.round(nota(perda) * 10) / 10, ...(peca ? { pc: peca } : {}), ...(ls.length === 1 ? { un: 1 } : {}) });
    antes = m;
  });
  const lado = (cor) => {
    const comeca = g.fen0 && g.fen0.split(' ')[1] === 'b' ? 1 : 0, meus = lances.filter((_, i) => (i + comeca) % 2 === (cor > 0 ? 0 : 1)), cont = {};
    meus.forEach((l) => { cont[l.cl] = (cont[l.cl] || 0) + 1; });
    return { prec: precisao(ch, lances, comeca, cor), cont, lances: meus.length };
  };
  return { lances, abertura: abertura || (g.fen0 ? 'Posição montada' : 'Abertura fora da lista'), b: lado(1), p: lado(-1), n };
}
function troca1(p, m) {   // captura que já ganha material sozinha
  const g = VALOR[Math.abs(p.b[para(m)])]; if (!g) return false;
  faz(p, m); const r = g - troca(p, para(m)); desfaz(p); return r > 0;
}
// Precisão da partida: média das notas, dando mais peso aos momentos em que o jogo estava virando, junto com a média harmônica (que castiga os lances muito ruins)
function precisao(ch, lances, comeca, cor) {
  const n = lances.length, jan = Math.max(2, Math.min(8, Math.floor(n / 10))), notas = [], pesos = [];
  for (let i = 0; i < n; i++) {
    if ((i + comeca) % 2 !== (cor > 0 ? 0 : 1)) continue;
    const a = Math.max(0, i + 2 - jan), v = ch.slice(a, Math.max(a + jan, i + 2)), m = v.reduce((x, y) => x + y, 0) / v.length;
    notas.push(lances[i].nt); pesos.push(Math.max(0.5, Math.min(12, Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length))));
  }
  if (!notas.length) return null;
  const s = pesos.reduce((x, y) => x + y, 0), media = notas.reduce((x, y, i) => x + y * pesos[i], 0) / s, harm = notas.length / notas.reduce((x, y) => x + 1 / Math.max(1, y), 0);
  return Math.round((media + harm) / 2 * 10) / 10;
}

export function emSan(p0, pv, max = 8) {   // linha do motor em notação: [{ san, n (número), t (quem joga), uci }]
  const p = { ...p0, b: p0.b.slice(), k: p0.k.slice(), u: [] }, r = [];
  for (const u of pv.slice(0, max)) { const m = lerUci(p, u); if (!m) break; r.push({ san: san(p, m), n: p.n, t: p.t, uci: u }); faz(p, m); }
  return r;
}

export function explica(p, m, l, av, prox) {   // frase curta sobre o lance m, jogado na posição p. prox: avaliação depois dele
  const melhor = av.l && lerUci(p, av.l[0].pv[0]), bom = melhor ? san(p, melhor) : '', cor = p.t, meu = (a) => a.mt && a.mt * cor > 0, contra = (a) => a.mt && a.mt * cor < 0;
  if (l.un) return 'Era o único lance possível.';
  if (prox.fim === cor) return 'Xeque-mate!';
  if (l.cl === 'livro') return 'Lance conhecido de abertura.';
  if (l.cl === 'brilhante') return `Entrega ${PECA[l.pc]} de propósito, e ${prox.l && meu(prox.l[0]) ? 'leva ao mate' : 'é o melhor caminho'}.`;
  if (l.cl === 'otimo') return `Era o único lance bom. O segundo melhor deixava em ${texto(av.l[1])}.`;
  if (l.cl === 'melhor') return 'É o lance que o Stockfish escolheria.';
  if (!RUINS.includes(l.cl)) return bom ? `Quase perfeito. O Stockfish prefere ${bom}.` : '';
  let r = '';
  if (av.l && meu(av.l[0]) && !(prox.l && meu(prox.l[0]))) r = `Havia mate em ${Math.abs(av.l[0].mt)} com ${bom}.`;
  else if (prox.l && contra(prox.l[0]) && !(av.l && contra(av.l[0]))) r = `Permite mate em ${Math.abs(prox.l[0].mt)}. O melhor era ${bom}.`;
  else if (prox.fim === 0) r = `Deixa a partida empatar. O melhor era ${bom}.`;
  else {
    const pegou = VALOR[Math.abs(p.b[para(m)])];
    faz(p, m);
    const resp = prox.l && lerUci(p, prox.l[0].pv[0]), alvo = resp ? Math.abs(p.b[para(resp)]) : 0;
    if (alvo > P && troca(p, para(resp)) - pegou >= 2) r = pegou ? `A troca sai cara: ${san(p, resp)}.` : `Perde ${PECA[alvo]} de ${nome(para(resp))}: ${san(p, resp)}.`;
    desfaz(p);
    r = (r ? r + ' ' : '') + `O melhor era ${bom}.`;
  }
  return (l.cl === 'perdida' ? 'O adversário tinha errado, e dava para aproveitar. ' : '') + r;
}
