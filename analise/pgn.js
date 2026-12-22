// Leitor e escritor de PGN, o formato de texto que todo site e programa de xadrez usa. Funciona sozinho, sem falar com nenhum deles.
import { deFen, inicio, legais, faz, xeque, lerSan, lerUci, paraUci, san, EN, FEN0 } from './regras.js';

// Letras das peças (rei, dama, torre, bispo, cavalo): o padrão é o inglês, mas muita gente copia em outra língua
const IDIOMAS = ['KQRBN', 'RDTBC', 'RDTAC', 'RDTFC', 'KDTLS'].map(([k, q, r, b, n]) => ['', '', n, b, r, q, k]);
const FIGURAS = { '♔': 'K', '♚': 'K', '♕': 'Q', '♛': 'Q', '♖': 'R', '♜': 'R', '♗': 'B', '♝': 'B', '♘': 'N', '♞': 'N', '♙': '', '♟': '' };
const FIM = { '1-0': '1-0', '0-1': '0-1', '1/2-1/2': '1/2-1/2', '½-½': '1/2-1/2', '1/2': '1/2-1/2', '*': '*' };

function separa(bruto) {   // corta o texto em partidas: cabeçalho, lances escritos, relógio e resultado
  const s = String(bruto).replace(/\uFEFF/g, '').replace(/\r\n?/g, '\n').replace(/^%.*$/gm, '').replace(/[♔♚♕♛♖♜♗♝♘♞♙♟]\uFE0E?/g, (c) => FIGURAS[c[0]]);
  const jogos = [], tag = /\[\s*([A-Za-z0-9_]+)\s*"((?:[^"\\\n]|\\.)*)"\s*\]/y, palavra = /[^\s{}()[\];$]+/y, clk = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/;
  let j = null, i = 0;
  const novo = () => (j = { tags: {}, lances: [], clk: [], resultado: '' });
  const fecha = () => { if (j && (j.lances.length || Object.keys(j.tags).length)) jogos.push(j); j = null; };
  const comentario = () => { const f = s.indexOf('}', i), c = s.slice(i + 1, f < 0 ? s.length : f); i = f < 0 ? s.length : f + 1; return c; };
  while (i < s.length) {
    const c = s[i];
    if (c === '{') { const m = clk.exec(comentario()); if (m && j && j.lances.length) j.clk[j.lances.length - 1] = Math.round((m[1] * 3600 + m[2] * 60 + +m[3]) * 10) / 10; continue; }
    if (c === ';') { const f = s.indexOf('\n', i); i = f < 0 ? s.length : f; continue; }
    if (c === '(') {   // variante: não faz parte da partida jogada
      let n = 0;
      do { const d = s[i]; if (d === '{') { comentario(); continue; } if (d === '(') n++; else if (d === ')') n--; i++; } while (n && i < s.length);
      continue;
    }
    if (c === '[') {
      tag.lastIndex = i; const m = tag.exec(s);
      if (m) { if (!j || j.lances.length) { fecha(); novo(); } j.tags[m[1]] = m[2].replace(/\\(.)/g, '$1').trim(); i = tag.lastIndex; continue; }
    }
    palavra.lastIndex = i; const m = palavra.exec(s);
    if (!m) { i++; continue; }
    i = palavra.lastIndex;
    let t = m[0];
    if (FIM[t]) { if (!j) novo(); j.resultado = FIM[t]; fecha(); continue; }
    t = t.replace(/^\d+(\.+|…)/, '').replace(/^(\.+|…)/, '');
    if (!t || /^\d+$/.test(t) || /^[-+=!?/±∓⩲⩱∞]+$/.test(t) || /^e\.?p\.?$/i.test(t)) continue;
    if (!j) novo();
    j.lances.push(t);
  }
  fecha();
  return jogos;
}

function monta(j) {   // refaz a partida no tabuleiro, conferindo cada lance
  const { tags } = j, variante = (tags.Variant || '').toLowerCase();
  if (variante && !/^(standard|normal|chess|from position)$/.test(variante)) throw new Error('é de uma variante (' + tags.Variant + '), e só analiso xadrez normal');
  const fen0 = tags.FEN && tags.FEN.trim() !== FEN0 ? tags.FEN.trim() : '';
  const p = fen0 ? deFen(fen0) : inicio(), pecas = new Set(j.lances.join(' ').match(/[A-NP-Z]/g) || []);
  const letras = IDIOMAS.find((l) => [...pecas].every((c) => l.includes(c))) || EN, uci = [];
  j.lances.forEach((t, i) => {
    const ls = legais(p), m = lerSan(p, t, letras, ls) || lerUci(p, t.toLowerCase(), ls);
    if (!m) throw new Error(!i && !Object.keys(tags).length ? 'não reconheci como uma partida de xadrez' : `o lance ${p.n}${p.t > 0 ? '.' : '...'} ${t} não é possível nessa posição`);
    uci.push(paraUci(m)); faz(p, m); p.u.length = 0;
  });
  if (!uci.length) throw new Error('não tem nenhum lance');
  const mate = !legais(p).length && xeque(p), r = FIM[tags.Result] && tags.Result !== '*' ? FIM[tags.Result] : j.resultado && j.resultado !== '*' ? j.resultado : mate ? (p.t > 0 ? '0-1' : '1-0') : '*';
  return { tags, fen0, uci, clk: j.clk.length ? Array.from(uci, (_, i) => j.clk[i] ?? null) : null, resultado: r };
}

export function lerPgn(texto) {   // devolve as partidas boas e explica o problema das outras
  const t = String(texto || '').trim();
  if (!t) throw new Error('Cole uma partida ou escolha um arquivo .pgn.');
  if (/^https?:\/\/\S+$/i.test(t)) throw new Error('Isso é um link. Abra a partida no site, copie o PGN (o texto com os lances) e cole aqui.');
  const jogos = [], erros = [];
  separa(t).forEach((j, i) => {
    try { jogos.push(monta(j)); } catch (e) { erros.push({ n: i + 1, quem: [j.tags.White, j.tags.Black].filter(Boolean).join(' x '), motivo: e.message }); }
  });
  if (!jogos.length && !erros.length) throw new Error('Não achei nenhuma partida nesse texto.');
  return { jogos, erros };
}

export function escrevePgn(g, notas) {   // notas(i): comentário ou símbolo do lance i, se houver
  const tags = { Event: '?', Site: '?', Date: '????.??.??', Round: '?', White: '?', Black: '?', Result: g.resultado, ...g.tags };
  tags.Result = g.resultado; if (g.fen0) { tags.SetUp = '1'; tags.FEN = g.fen0; }
  const p = g.fen0 ? deFen(g.fen0) : inicio(), out = []; let numero = true;
  g.uci.forEach((u, i) => {
    const m = lerUci(p, u), n = notas ? notas(i) : '';
    if (p.t > 0) out.push(p.n + '.'); else if (numero) out.push(p.n + '...');
    out.push(san(p, m, EN)); if (n) out.push(n); numero = !!n; faz(p, m); p.u.length = 0;
  });
  out.push(g.resultado);
  let linha = '', corpo = '';
  for (const t of out) { if (linha && linha.length + t.length > 78) { corpo += linha + '\n'; linha = ''; } linha += (linha ? ' ' : '') + t; }
  return Object.entries(tags).map(([k, v]) => `[${k} "${String(v).replace(/[\\"]/g, '\\$&')}"]`).join('\n') + '\n\n' + corpo + linha + '\n';
}
