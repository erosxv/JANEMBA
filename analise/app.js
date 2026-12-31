// Telas do analisador: importar, analisar, rever a partida, estatísticas e ajustes. Tudo acontece neste aparelho.
import { lerPgn, escrevePgn } from './pgn.js';
import { deFen, inicio, copia, faz, legais, san, lerUci, paraUci, xeque, semMaterial, N } from './regras.js';
import { CLASSES, RUINS, sinal, chance, texto, classifica, explica, emSan } from './classifica.js';
import { analisa, AoVivo, NIVEIS, NUCLEOS, NO_APP, nucleosPadrao } from './motor.js';
import * as banco from './banco.js';
import { Tabuleiro } from './tabuleiro.js';   // traz junto o visual.js
import { GraficoPartida, GraficoPrecisao } from './grafico.js';

const DENTRO = window.parent !== window;   // aberto por cima de uma sala do CallZinha (veja abreAnalise em extras/jogos.js)
const raiz = document.documentElement, visual = window.CZVisual;   // skins do tabuleiro e das peças, as mesmas do xadrez da sala
raiz.classList.toggle('dentro', DENTRO); visual.veste(raiz); document.body.append(visual.tintas());
// Dentro da sala, trocar de tela não cria passos no histórico: o "voltar" do navegador continua sendo o da sala
const abreTela = (h) => { if (DENTRO) location.replace(h); else location.hash = h; };
const $ = (id) => document.getElementById(id), tela = $('tela'), limpa = (f) => f.flat(3).filter((x) => x != null && x !== false && x !== '');
function el(tag, a = {}, ...f) {   // textos vindos da partida entram sempre como texto puro, nunca como HTML
  const [t, ...c] = tag.split('.'), e = document.createElement(t);
  if (c.length) e.className = c.join(' ');
  for (const k in a) { const v = a[k]; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); }
  e.append(...limpa(f)); return e;
}
const DES = {
  ini: 'M6 5v14M18 6l-8 6 8 6z', ant: 'M15 5l-7 7 7 7', pro: 'M9 5l7 7-7 7', fim: 'M18 5v14M6 6l8 6-8 6z', vira: 'M7 4v14l-3-3M17 20V6l3 3', cheia: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', volta: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', erro: 'M12 4v10M12 19v.5'
};
const icone = (n) => { const e = document.createElement('span'); e.className = 'ic'; e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DES[n]}"/></svg>`; return e; };
const selo = (cl) => { const e = el('span.selo.c-' + cl, { 'aria-hidden': 'true' }); e.innerHTML = sinal(cl); return e; };
const num1 = (n) => (n == null ? '–' : n.toFixed(1).replace('.', ','));
let relogioAviso = 0;
function avisa(t, ruim) { const a = $('aviso'); a.textContent = t; a.className = 'on' + (ruim ? ' ruim' : ''); clearTimeout(relogioAviso); relogioAviso = setTimeout(() => { a.className = ''; }, ruim ? 8000 : 4500); }
const aflito = (e) => (e && e.name === 'QuotaExceededError' ? 'Acabou o espaço deste aparelho. Apague partidas antigas e tente de novo.' : (e && e.message) || 'Algo deu errado.');

// ---------- ajustes ----------
const aj = { nomes: '', nivel: 'normal', nucleos: nucleosPadrao(), seta: true, veloc: 350000 };
const muda = (k, v) => { aj[k] = v; banco.ajusta(k, v).catch((e) => avisa(aflito(e), true)); };
const meus = () => aj.nomes.toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
const nomeDe = (g, cor) => { const n = g.tags[cor > 0 ? 'White' : 'Black']; return n && n !== '?' ? n : cor > 0 ? 'Brancas' : 'Pretas'; };
const minhaCor = (g) => { const m = meus(); return g.eu || (m.includes(nomeDe(g, 1).toLowerCase()) ? 1 : m.includes(nomeDe(g, -1).toLowerCase()) ? -1 : 0); };
const nLances = (g) => { const n = Math.ceil(g.uci.length / 2); return n + (n === 1 ? ' lance' : ' lances'); };
const dataDe = (t) => { const [a, m, d] = String(t.Date && t.Date[0] !== '?' ? t.Date : t.UTCDate || '').split('.'); return /^\d{4}$/.test(a) ? (/^\d\d$/.test(d) ? d + '/' : '') + (/^\d\d$/.test(m) ? m + '/' : '') + a : ''; };
const abrevia = (n) => (n < 60 ? Math.max(1, Math.round(n)) + ' s' : Math.floor(n / 60) + ' min' + (Math.round(n % 60) >= 10 ? ' ' + Math.round(n % 60) + ' s' : ''));

// ---------- análise em segundo plano ----------
let trab = null;   // { fila: [[id, nível]], i: qual está rodando, id, g, avs, feitos, total, t0, feitas, ctrl, para }
const naFila = (id) => !!trab && trab.fila.some(([x], k) => x === id && k > trab.i);
const cancela = (tudo) => { if (!trab) return; trab.para = trab.para || tudo; if (trab.ctrl) trab.ctrl.abort(); };
async function manda(ids, nivel = aj.nivel) {   // analisa uma ou várias partidas, uma de cada vez
  const novas = ids.filter((id) => !trab || (trab.id !== id && !naFila(id))).map((id) => [id, nivel]);
  if (trab) { trab.fila.push(...novas); refaz(ids[0]); return; }
  trab = { fila: novas, i: 0, feitas: 0 };
  try {
    for (; trab.i < trab.fila.length && !trab.para; trab.i++) {
      const [id, nv] = trab.fila[trab.i], g = await banco.partida(id); if (!g) continue;   // foi apagada enquanto esperava
      const t0 = performance.now(), nos = NIVEIS[nv].nos, ctrl = new AbortController(), t = trab;
      Object.assign(t, { id, g, avs: [], feitos: 0, total: g.uci.length + 1, t0, ctrl }); refaz(id);
      try {
        const avs = await analisa(g, { nos, nucleos: aj.nucleos, sinal: ctrl.signal, aoVer: (i, av, f) => { t.avs[i] = av; t.feitos = f; pintaTrab(); } });
        const r = classifica(g, avs), feita = Date.now(), lado = (c, x) => ({ nome: nomeDe(g, c), prec: x.prec, cont: x.cont, lances: x.lances });
        await banco.guardaAnalise({ ...g, abertura: r.abertura, prec: [r.b.prec, r.p.prec], nivel: nv, analisada: feita }, { id, motor: 'Stockfish 19 Lite', nivel: nv, nos, feita, avs, ...r },
          { id, feita, data: g.tags.Date || '', resultado: g.resultado, abertura: r.abertura, lances: g.uci.length, b: lado(1, r.b), p: lado(-1, r.p) });
        if (avs.length > 20) muda('veloc', Math.round(avs.length * nos / ((performance.now() - t0) / 1000) / aj.nucleos));
        t.feitas++;
      } catch (e) { if (e.name !== 'AbortError') throw e; }
      t.id = 0; refaz(id);
    }
    if (trab.feitas > 1) avisa(trab.feitas + ' partidas analisadas e guardadas.');
  } catch (e) { avisa(aflito(e), true); }
  const id = trab.id; trab = null; refaz(id);
}
const onde = () => location.hash.slice(1).split('/');
// uma análise começou ou terminou: redesenha a tela que a pessoa está vendo, se tiver a ver com ela
const refaz = (id) => { const [t, a, b] = onde(); if (t === 'partida') { if (!id || +a === id) abrePartida(+a, V && V.g.id === +a ? V.ply : b); } else if (!t || t === 'partidas') telaPartidas(); };
let pintando = 0;
const pintaTrab = () => { if (!pintando) pintando = requestAnimationFrame(() => { pintando = 0; if (!trab || !trab.id) return; document.querySelectorAll('.andando').forEach((c) => c.anda()); if (V && rodando()) andamento(); }); };
const falta = () => { const f = trab.feitos / trab.total, s = (performance.now() - trab.t0) / 1000, r = abrevia(s / f - s); return f > .08 && s > 1.5 ? (/^1 /.test(r) ? 'falta ' : 'faltam uns ') + r : ''; };
function cartaoTrab(curto) {   // montado uma vez e atualizado no lugar: se o botão fosse trocado a cada lance, o clique em Cancelar se perdia
  const i = el('i'), barra = el('div.prog', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Análise' }, i), nome = el('b'), diz = el('span.fraco'), c = el('section.cartao.andando', {}, nome, barra, el('div.linha.entre', {}, diz, el('button.bt', { onclick: () => cancela(true) }, 'Cancelar')));
  c.anda = () => {
    const f = Math.round(trab.feitos / trab.total * 100), n = trab.fila.length, quem = nomeDe(trab.g, 1) + ' x ' + nomeDe(trab.g, -1); i.style.width = f + '%'; barra.setAttribute('aria-valuenow', f);
    nome.textContent = 'Analisando' + (n > 1 ? ` ${trab.i + 1} de ${n}` : '') + (curto ? '' : (n > 1 ? ': ' : ' ') + quem); diz.textContent = [`${Math.max(0, trab.feitos - 1)} de ${trab.total - 1} lances`, falta()].filter(Boolean).join(', ');
  };
  c.anda(); return c;
}

// ---------- importar ----------
async function importa(t, eu) {   // eu: 1 ou -1 se a partida veio da sala e a pessoa jogou de brancas ou de pretas
  const { jogos, erros } = lerPgn(t), agora = Date.now();
  if (eu) { const n = nomeDe(jogos[0], eu); if (!/^(Brancas|Pretas)$/.test(n) && !meus().includes(n.toLowerCase())) muda('nomes', aj.nomes ? aj.nomes + ', ' + n : n); }   // as estatísticas passam a saber quem é ela
  const r = await banco.guarda(jogos.map((j) => ({ chave: banco.chaveDe(j), ...j, ...(eu && { eu }), criada: agora }))), novas = r.filter((x) => !x[1]).length;
  banco.protege();
  const fora = erros.length ? ` ${erros.length === 1 ? 'Uma ficou' : erros.length + ' ficaram'} de fora: ${erros.slice(0, 2).map((e) => `${e.quem || 'partida ' + e.n} (${e.motivo})`).join('; ')}.` : '';
  if (!jogos.length) throw new Error('Não consegui ler essa partida: ' + erros[0].motivo + '.');
  if (jogos.length === 1) {
    const [id, ja] = r[0], g = await banco.partida(id);
    if (!g.analisada) manda([id]); else if (ja) avisa('Essa partida já estava guardada.');
    abreTela('#partida/' + id);
  } else { avisa((novas ? novas + ' partidas guardadas.' : 'Todas já estavam guardadas.') + fora, !!fora); if (onde()[0] && onde()[0] !== 'partidas') abreTela('#partidas'); else telaPartidas(); }
  if (jogos.length === 1 && fora) avisa(fora.trim(), true);
}
async function leArquivo(f) {
  const b = await f.arrayBuffer(); let t;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); }   // PGN antigo costuma vir sem UTF-8
  if (/^\s*\{\s*"formato"\s*:\s*"analise-xadrez"/.test(t)) { const n = await banco.importa(JSON.parse(t)); avisa(n + (n === 1 ? ' partida restaurada.' : ' partidas restauradas.')); Object.assign(aj, await banco.ajustes()); rota(); return; }
  await importa(t);
}
const tenta = (f) => async (...a) => { try { await f(...a); } catch (e) { const er = $('erro'); if (er) { er.textContent = aflito(e); er.hidden = false; } else avisa(aflito(e), true); } };
const EXEMPLO = `[Event "Ópera de Paris"]
[Site "Paris"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duque Karl e Conde Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

// ---------- tela: partidas ----------
const IPHONE = navigator.standalone === false && navigator.maxTouchPoints > 1;   // Safari do iPhone/iPad, com a página ainda não instalada
let telaAtual = '', V = null, busca = '', quem = '', limite = 40, ida = 0;   // ida: a leitura do banco demora um pouco, e só vale a última tela pedida
function troca(t, ...f) {
  const a = document.activeElement, id = telaAtual === t && a && a.id, sel = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  if (telaAtual !== t) scrollTo(0, 0);
  telaAtual = t; fechaPartida(); tela.className = 't-' + t; tela.replaceChildren(...limpa(f));
  document.querySelectorAll('nav a').forEach((x) => { if (x.dataset.t === t || (t === 'partida' && x.dataset.t === 'partidas')) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  if (id && $(id)) { $(id).focus({ preventScroll: true }); if (sel) $(id).setSelectionRange(...sel); }   // redesenhar a mesma tela não tira a pessoa do campo onde ela digita
}

async function telaPartidas() {
  const meu = ++ida, ps = (await banco.partidas()).sort((a, b) => b.criada - a.criada || a.id - b.id), velho = $('pgn') ? $('pgn').value : ''; if (meu !== ida) return;
  const campo = el('textarea', { id: 'pgn', rows: 5, spellcheck: 'false', autocapitalize: 'off', placeholder: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...', 'aria-label': 'PGN da partida' }), arq = el('input', { type: 'file', hidden: true, onchange: tenta(async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await leArquivo(f); }) });
  campo.value = velho;
  const vai = tenta(async () => { $('erro').hidden = true; await importa(campo.value); campo.value = ''; });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) vai(); });
  const semNota = ps.filter((g) => !g.analisada && !naFila(g.id) && !(trab && trab.id === g.id));
  const lista = el('ul.lista');
  const enche = () => {
    const q = ps.length > 8 ? busca.trim().toLowerCase() : '', v = ps.filter((g) => !q || [nomeDe(g, 1), nomeDe(g, -1), g.abertura, g.tags.Event, dataDe(g.tags)].some((x) => String(x || '').toLowerCase().includes(q)));
    lista.replaceChildren(...v.slice(0, limite).map(item)); if (!v.length) lista.append(el('li.fraco', {}, 'Nenhuma partida com esse nome.'));
    if (v.length > limite) lista.append(el('li', {}, el('button.bt', { onclick: () => { limite += 60; enche(); } }, `Mostrar mais ${Math.min(60, v.length - limite)}`)));
  };
  troca('partidas',
    el('section.entrada', {}, el('h1', {}, 'Analise sua partida'), el('p.fraco', {}, 'Cole o PGN ou escolha o arquivo. A análise roda no seu aparelho: nada é enviado para a internet.'), campo, el('p.ruim', { id: 'erro', role: 'alert', hidden: true }),
      el('div.linha', {}, el('button.bt.pri', { onclick: vai }, 'Analisar partida'), el('button.bt', { onclick: () => arq.click() }, 'Escolher arquivo'), arq, !ps.length && el('button.bt.leve', { onclick: () => { campo.value = EXEMPLO; vai(); } }, 'Ver um exemplo')),
      el('details', {}, el('summary', {}, 'Onde encontro o PGN da minha partida?'), el('p.fraco', {}, 'PGN é o texto com todos os lances. No site ou aplicativo onde você jogou, abra a partida terminada e procure a opção de compartilhar ou baixar: o PGN fica ali para copiar. Também dá para digitar os lances na mão, em português ou inglês, como em 1. e4 e5 2. Cf3 Cc6.'))),
    trab && trab.id && cartaoTrab(),
    ps.length ? el('section', {}, el('div.linha.entre', {}, el('h2', {}, 'Suas partidas ', el('span.fraco', {}, String(ps.length))), semNota.length > 1 && el('button.bt', { onclick: () => manda(semNota.map((g) => g.id)) }, `Analisar as ${semNota.length} que faltam`)),
      ps.length > 8 && el('input', { type: 'search', placeholder: 'Procurar por jogador ou abertura', 'aria-label': 'Procurar partida', value: busca, oninput: (e) => { busca = e.target.value; enche(); } }), lista,
      IPHONE && el('p.fraco', {}, 'No iPhone e no iPad, toque em Compartilhar e em Adicionar à Tela de Início. Sem isso, o Safari pode apagar suas partidas depois de uma semana sem uso.')) : '');
  if (ps.length) enche();
}
function item(g) {
  const cor = minhaCor(g), venceu = g.resultado === '1-0' ? 1 : g.resultado === '0-1' ? -1 : 0, r = !cor || g.resultado === '*' ? '' : venceu === cor ? 'ganhou' : venceu ? 'perdeu' : 'empatou';
  const nome = (c) => el('span', {}, el('i.bola' + (c > 0 ? '.br' : ''), { 'aria-hidden': 'true' }), el(venceu === c ? 'b' : 'span', {}, nomeDe(g, c)), g.prec && el('span.nota', { title: 'Precisão' }, num1(g.prec[c > 0 ? 0 : 1])));
  const apagar = el('button.bt.so', { 'aria-label': 'Apagar partida', title: 'Apagar', onclick: (e) => { const b = e.currentTarget; if (!b.dataset.c) { b.dataset.c = 1; b.replaceChildren('Apagar?'); setTimeout(() => { delete b.dataset.c; b.replaceChildren(icone('lixo')); }, 3000); return; } if (trab && trab.id === g.id) cancela(false); banco.apaga(g.id).then(telaPartidas, (x) => avisa(aflito(x), true)); } }, icone('lixo'));
  return el('li', {}, el('a', { href: '#partida/' + g.id }, el('span.res' + (r ? '.' + r : ''), {}, g.resultado === '1/2-1/2' ? '½' : g.resultado === '*' ? '–' : g.resultado), el('span.quem', {}, nome(1), nome(-1)),
    el('span.fraco.det', {}, el('span', {}, trab && trab.id === g.id ? 'Analisando' : naFila(g.id) ? 'Na fila' : g.abertura || 'Sem análise'), el('span', {}, [dataDe(g.tags), nLances(g)].filter(Boolean).join(', ')))), apagar);
}

// ---------- tela: uma partida ----------
const vivo = new AoVivo();
function fechaPartida() { vivo.fecha(); if (V) V.graf.fecha(); V = null; }
const fimDe = (p) => { const ls = legais(p); return !ls.length ? { fim: xeque(p) ? -p.t : 0 } : semMaterial(p) || p.h >= 100 ? { fim: 0 } : null; };

async function abrePartida(id, ply) {
  const meu = ++ida, g = await banco.partida(id), salva = await banco.analise(id), an = !salva || (trab && trab.id === id) ? null : { ...salva, ...classifica(g, salva.avs) }; if (meu !== ida) return;   // refazendo a análise, as notas antigas não aparecem
  if (!g) { location.replace('#partidas'); avisa('Essa partida não está mais guardada.', true); return; }
  const mesma = V && V.g.id === id ? V : null, p = g.fen0 ? deFen(g.fen0) : inicio(), pos = [copia(p)], mov = [], sn = [];
  for (const u of g.uci) { const m = lerUci(p, u); mov.push(m); sn.push(san(p, m)); faz(p, m); p.u.length = 0; pos.push(copia(p)); }
  const novo = { g, an, pos, mov, san: sn, ply: 0, vari: null, virado: mesma ? mesma.virado : minhaCor(g) < 0, aba: an ? (mesma && mesma.an ? mesma.aba : 'resumo') : 'lances', tab: new Tabuleiro(jogou), graf: new GraficoPartida((i) => ir(i)) };
  const bt = (ic, nome, f, id2) => el('button.bt.so', { 'aria-label': nome, title: nome, onclick: f, id: id2 }, icone(ic));
  const e = novo.e = { cima: el('div.jog'), baixo: el('div.jog'), barra: el('div.barra', { 'aria-hidden': 'true' }, el('i'), el('span')), fala: el('div.fala', { 'aria-live': 'polite' }), linhas: el('div.linhas'), meio: el('div.meio'), abas: el('div.abas', { role: 'tablist' }), painel: el('div.painel', { role: 'tabpanel' }) };
  troca('partida', el('div.mesa', {}, e.cima, el('div.quadro', {}, e.barra, novo.tab.el), e.baixo,
    el('div.nav', {}, bt('ini', 'Início', () => ir(0)), bt('ant', 'Lance anterior', () => passo(-1)), bt('pro', 'Próximo lance', () => passo(1)), bt('fim', 'Fim', () => ir(1e9)), el('button.bt.pri', { id: 'momento', onclick: () => momento(1) }, 'Próximo erro'), bt('vira', 'Virar o tabuleiro', () => { V.virado = !V.virado; pinta(); }))),
  el('div.lado', {}, e.meio, e.fala, e.linhas, e.abas, e.painel));
  e.linhas.addEventListener('pointerdown', () => {   // o motor atualiza as linhas toda hora: enquanto o dedo está nelas, espera, senão o toque se perde
    novo.preso = true; const solta = () => setTimeout(() => { if (novo.preso) { novo.preso = false; if (V === novo) linhas(); } }); addEventListener('pointerup', solta, { once: true }); addEventListener('pointercancel', solta, { once: true });
  });
  V = novo; montaMeio(); abas(); ir(ply == null ? 0 : ply);
  if (mesma && mesma.vari && mesma.ply === V.ply) testa(...mesma.vari.uci);   // a análise terminou enquanto a pessoa testava lances: ela continua de onde estava
}
const rodando = () => trab && trab.id === V.g.id, avs = () => (rodando() ? trab.avs : V.an ? V.an.avs : []);
const numero = (i) => { const p = V.pos[i]; return p.n + (p.t > 0 ? '. ' : '... '); };
function ir(i) { if (!V) return; if (V.vari) { vivo.fecha(); V.vari = null; } V.ply = Math.max(0, Math.min(V.mov.length, i | 0)); history.replaceState(null, '', `#partida/${V.g.id}/${V.ply}`); pinta(); }
function passo(d) {
  if (!V.vari) return ir(V.ply + d);
  if (d < 0) { V.vari.uci.pop(); if (V.vari.uci.length) testa(V.vari.uci.pop()); else ir(V.ply); }
}
function momento(d) {   // pula para o próximo erro (ou o anterior); depois do último, volta ao primeiro
  if (!V.an) return; const ruim = (i) => RUINS.includes(V.an.lances[i - 1].cl);
  for (let i = V.ply + d; i > 0 && i <= V.mov.length; i += d) if (ruim(i)) return ir(i);
  if (d > 0) for (let i = 1; i <= V.ply; i++) if (ruim(i)) return ir(i);
}
function pula(k, c) {   // vai direto ao próximo lance com a nota k, do lado c (0: de qualquer um); depois do último, volta ao primeiro
  const is = V.an.lances.flatMap((l, i) => (l.cl === k && (!c || V.pos[i].t === c) ? i + 1 : [])); if (is.length) ir(is.find((i) => i > V.ply) || is[0]);
}
function jogou(m) {   // a pessoa mexeu uma peça: segue a partida ou começa a testar outra ideia
  if (!V.vari && V.ply < V.mov.length && V.mov[V.ply] === m) return ir(V.ply + 1);
  testa(paraUci(m));
}
function testa(...novos) {
  if (!V.vari) V.vari = { uci: [], av: null };
  const v = V.vari; v.uci.push(...novos);
  const p = copia(V.pos[V.ply]); v.san = []; let ult = 0;
  for (const u of v.uci) { const m = lerUci(p, u); v.san.push((p.t > 0 || !v.san.length ? p.n + (p.t > 0 ? '. ' : '... ') : '') + san(p, m)); faz(p, m); p.u.length = 0; ult = m; }
  v.p = p; v.ult = ult; v.av = fimDe(p); v.pronto = !!v.av; pinta();
  if (v.pronto) { vivo.fecha(); return; }
  vivo.ve(V.g, V.g.uci.slice(0, V.ply).concat(v.uci), (av, pronto) => { if (V && V.vari === v) { v.av = av; v.pronto = pronto; medidor(); linhas(); seta(); } }).catch((e) => avisa(aflito(e), true));
}

const agora = () => (V.vari ? { p: V.vari.p, av: V.vari.av, ult: V.vari.ult } : { p: V.pos[V.ply], av: avs()[V.ply], ult: V.ply ? V.mov[V.ply - 1] : 0 });
function pinta() {
  const { p, ult } = agora(), l = !V.vari && V.ply && V.an ? V.an.lances[V.ply - 1] : null;
  V.tab.mostra(p, { ult, cl: l && { id: l.cl, sinal: sinal(l.cl) }, virado: V.virado, seta: melhorAgora() });
  V.e.painel.querySelectorAll('tr[data-k]').forEach((x) => x.classList.toggle('on', !!l && x.dataset.k === l.cl));
  jogadores(); medidor(); fala(); linhas(); V.graf.em(V.ply);
  V.e.painel.querySelectorAll('.lance.on').forEach((x) => { x.classList.remove('on'); x.removeAttribute('aria-current'); });
  const b = V.e.painel.querySelector(`[data-i="${V.ply}"]`), c = V.e.painel; if (b) { b.classList.add('on'); b.setAttribute('aria-current', 'step'); }
  if (c.scrollHeight > c.clientHeight + 4) { if (!V.ply) c.scrollTop = 0; else if (b) { const y = b.offsetTop - c.offsetTop; if (y < c.scrollTop + 30 || y > c.scrollTop + c.clientHeight - 60) c.scrollTop = y - c.clientHeight / 2; } }
}
const melhorAgora = () => { const { p, av } = agora(); return aj.seta && av && av.l ? lerUci(p, av.l[0].pv[0]) : 0; };
const seta = () => { const m = melhorAgora(); V.tab.setas.innerHTML = m ? V.tab.flecha(m) : ''; };
function jogadores() {
  for (const [e, c] of [[V.e.cima, V.virado ? 1 : -1], [V.e.baixo, V.virado ? -1 : 1]]) {
    const elo = V.g.tags[c > 0 ? 'WhiteElo' : 'BlackElo'], clk = V.g.clk; let r = null;
    if (clk) for (let i = V.ply - 1; i >= 0; i--) if (V.pos[i].t === c && clk[i] != null) { r = clk[i]; break; }
    const rei = el('span.fig' + (c > 0 ? '' : '.pt'), { 'aria-hidden': 'true' }); rei.innerHTML = visual.peca(6 * c);
    e.classList.toggle('vez', agora().p.t === c); e.replaceChildren(...limpa([rei, el('b', {}, nomeDe(V.g, c)), /^\d+$/.test(elo || '') ? el('span.fraco', {}, elo) : '', el('span.vao'), r != null ? el('span.rel', { title: 'Tempo no relógio' }, Math.floor(r / 60) + ':' + String(Math.floor(r % 60)).padStart(2, '0')) : '', V.an ? [el('span.fraco', {}, 'Precisão'), el('span.prec' + (c > 0 ? '.br' : ''), {}, num1(V.an[c > 0 ? 'b' : 'p'].prec))] : '']));
  }
}
function medidor() {
  const { av } = agora(), b = V.e.barra; b.classList.toggle('virada', V.virado); b.classList.toggle('vazia', !av);
  if (!av) { b.lastChild.textContent = ''; return; }
  const c = chance(av); b.style.setProperty('--c', c + '%'); b.lastChild.textContent = texto(av).replace(/^[+−]/, ''); b.classList.toggle('pt', c < 50);
}
const RES = { '1-0': 'Brancas venceram', '0-1': 'Pretas venceram', '1/2-1/2': 'Empate', '*': 'Sem resultado' };
function fala() {
  const f = V.e.fala, i = V.ply;
  if (V.vari) { f.className = 'fala teste'; f.replaceChildren(el('div.tit', {}, el('b', {}, 'Testando lances'), el('span.vao'), el('button.bt', { onclick: () => ir(V.ply) }, 'Voltar à partida')), el('p', {}, V.vari.san.join(' '))); return; }
  f.className = 'fala';
  if (!i) { f.replaceChildren(el('div.tit', {}, el('b', {}, V.an ? V.an.abertura : nomeDe(V.g, 1) + ' x ' + nomeDe(V.g, -1))), el('p', {}, [RES[V.g.resultado], nLances(V.g), dataDe(V.g.tags)].filter(Boolean).join(', ') + '. Passe os lances com as setas ou mexa uma peça para testar outra ideia.')); return; }
  const l = V.an && V.an.lances[i - 1], n = numero(i - 1) + V.san[i - 1];
  if (!l) { f.replaceChildren(el('div.tit', {}, el('b', {}, n)), el('p.fraco', {}, rodando() ? 'A nota deste lance sai quando a análise terminar.' : 'Analise a partida para ver a nota deste lance.')); return; }
  const antes = V.an.avs[i - 1], pv = antes.l && antes.l[0].pv, bom = pv && emSan(V.pos[i - 1], pv, 1)[0].san, frase = explica(copia(V.pos[i - 1]), V.mov[i - 1], l, antes, V.an.avs[i]), k = pv && pv[0] !== V.g.uci[i - 1] ? frase.lastIndexOf(bom) : -1;
  f.replaceChildren(el('div.tit', {}, selo(l.cl), el('b', {}, n), el('span.cl.c-' + l.cl, {}, CLASSES[l.cl].nome), el('span.vao'), el('span.av', { title: 'Avaliação: positivo é bom para as brancas' }, texto(V.an.avs[i]))), el('p', {}, k < 0 ? frase : [frase.slice(0, k), el('button.lnk', { title: 'Ver no tabuleiro', onclick: () => { ir(i - 1); testa(pv[0]); } }, bom), frase.slice(k + bom.length)]));
}
function linhas() {
  if (V.preso) return; const { p, av } = agora(), e = V.e.linhas;
  if (!av || !av.l) { e.replaceChildren(el('p.fraco', {}, av ? (av.fim ? 'Xeque-mate. ' + (av.fim > 0 ? 'Brancas' : 'Pretas') + ' venceram.' : 'Empate.') : V.vari || rodando() ? 'Calculando...' : '')); e.hidden = !av && !V.vari && !rodando(); return; }
  e.hidden = false;
  e.replaceChildren(el('div.fraco.cab', {}, el('span', {}, p.t > 0 ? 'Melhores lances para as brancas' : 'Melhores lances para as pretas'), av.pr && av.pr < 100 ? el('span', { title: 'Quantos lances à frente o Stockfish olhou' }, 'Profundidade ' + av.pr) : ''), ...av.l.map((x) => el('div.pv', {}, el('span.av', {}, texto(x)), el('span.seq', {}, emSan(p, x.pv).map((s, k, todos) => el('button', { onclick: () => testa(...todos.slice(0, k + 1).map((y) => y.uci)) }, s.t > 0 ? el('span.fraco', {}, s.n + '.') : k ? '' : el('span.fraco', {}, s.n + '...'), s.san))))));
}
function montaMeio() {
  const m = V.e.meio;
  if (rodando()) { andamento(true); return; }
  if (V.an) { grafico(); m.replaceChildren(V.graf.el); return; }
  if (naFila(V.g.id)) { m.replaceChildren(el('div.cartao', {}, el('b', {}, 'Na fila'), el('p.fraco', {}, 'A análise desta partida começa quando a anterior terminar.'))); return; }
  m.replaceChildren(el('div.cartao', {}, el('b', {}, 'Esta partida ainda não foi analisada'), niveis((n) => { muda('nivel', n); montaMeio(); }, V.mov.length + 1), el('button.bt.pri', { onclick: () => manda([V.g.id]) }, 'Analisar partida')));
}
const tempo = (n, posicoes) => abrevia(posicoes * NIVEIS[n].nos / aj.veloc / aj.nucleos + 1);
const niveis = (f, posicoes) => el('div.chips', { role: 'radiogroup', 'aria-label': 'Nível da análise' }, Object.keys(NIVEIS).map((n) => el('button.chip', { role: 'radio', 'aria-checked': String(aj.nivel === n), onclick: () => f(n) }, NIVEIS[n].nome, posicoes ? el('span.fraco', {}, 'uns ' + tempo(n, posicoes)) : '')));
function andamento(monta) {   // a análise está rodando: barra, gráfico se formando e lista com as avaliações
  if (monta) V.e.meio.replaceChildren(cartaoTrab(true), V.graf.el);
  grafico(); const av = trab.avs[V.ply]; if (av && !V.vari && av !== V.visto) { V.visto = av; medidor(); linhas(); seta(); }
  if (V.aba === 'lances') V.e.painel.querySelectorAll('.lance').forEach((b) => { const av = trab.avs[b.dataset.i]; if (av && !b.lastChild.textContent) b.lastChild.textContent = texto(av); });
}
function grafico() {
  const a = avs(), ch = V.pos.map((_, i) => (a[i] ? chance(a[i]) : null));
  const marcas = V.an && !rodando() ? V.an.lances.map((l, i) => ({ i: i + 1, id: l.cl, sinal: CLASSES[l.cl].sinal })).filter((m) => peso(m.id) >= 0).sort((x, y) => peso(x.id) - peso(y.id)) : [];
  V.graf.dados({ ch, marcas, atual: V.ply, dica1: (i) => (i ? [texto(a[i]), numero(i - 1) + V.san[i - 1] + (V.an && !rodando() ? ', ' + CLASSES[V.an.lances[i - 1].cl].nome.toLowerCase() : '')] : [texto(a[0]), 'Início da partida']) });
}
const peso = (id) => ['otimo', 'erro', 'perdida', 'brilhante', 'capivarada'].indexOf(id);
function abas() {
  const a = V.an && !rodando(); if (!a) V.aba = 'lances';
  V.e.abas.hidden = !a; $('momento').hidden = !a || !V.an.lances.some((l) => RUINS.includes(l.cl));
  V.e.abas.replaceChildren(...[['resumo', 'Resumo'], ['lances', 'Lances']].map(([k, n]) => el('button', { role: 'tab', 'aria-selected': String(V.aba === k), onclick: () => { V.aba = k; abas(); pinta(); } }, n)));
  V.e.painel.replaceChildren(V.aba === 'lances' ? listaLances(a) : resumo());
}
function listaLances(a) {
  const l = el('div.lances'), av = avs(), bot = (i) => el('button.lance' + (a && (peso(V.an.lances[i].cl) >= 0 || V.an.lances[i].cl === 'imprecisao') ? '.cor.c-' + V.an.lances[i].cl : ''), { 'data-i': i + 1, onclick: () => ir(i + 1), 'aria-label': a ? V.san[i] + ', ' + CLASSES[V.an.lances[i].cl].nome : V.san[i] }, el('span', {}, V.san[i]), a ? selo(V.an.lances[i].cl) : '', el('span.fraco', {}, av[i + 1] ? texto(av[i + 1]) : ''));
  V.mov.forEach((_, i) => { const p = V.pos[i]; if (p.t > 0 || !i) l.append(el('span.n', {}, p.n + '.')); if (p.t < 0 && !i) l.append(el('span.lance.fraco', {}, '...')); l.append(bot(i)); });
  return l;
}
function resumo() {
  const { an, g } = V, linha = (k) => {   // cada número leva ao próximo lance com aquela nota; o nome, ao próximo de qualquer um dos dois
    const q = (l) => l.cont[k] || 0, { nome, varios } = CLASSES[k], vai = (n, c, t, ...f) => el('button', { disabled: !n, onclick: () => pula(k, c), title: n ? 'Ir para o lance' : null, 'aria-label': t }, ...f);
    return el('tr.c-' + k + (q(an.b) || q(an.p) ? '' : '.zero'), { 'data-k': k }, el('td', {}, vai(q(an.b), 1, `${varios} das brancas: ${q(an.b)}`, String(q(an.b)))), el('th', { scope: 'row' }, vai(q(an.b) + q(an.p), 0, varios, selo(k), nome)), el('td', {}, vai(q(an.p), -1, `${varios} das pretas: ${q(an.p)}`, String(q(an.p)))));
  };
  return el('div.resumo', {}, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, nomeDe(g, 1)), el('td'), el('th', { scope: 'col' }, nomeDe(g, -1))), el('tr.prec-l', {}, el('td', {}, el('span.prec.br', {}, num1(an.b.prec))), el('th', { scope: 'row' }, 'Precisão'), el('td', {}, el('span.prec', {}, num1(an.p.prec))))), el('tbody', {}, Object.keys(CLASSES).map(linha))),
    el('p.fraco', {}, `Analisada em ${new Date(an.feita).toLocaleDateString('pt-BR')} pelo ${an.motor}, nível ${NIVEIS[an.nivel].nome.toLowerCase()}. Guardada neste aparelho.`),
    el('div.linha', {}, el('button.bt', { onclick: () => { V.an = null; V.graf.el.remove(); abas(); montaMeio(); pinta(); } }, 'Analisar de novo'), el('button.bt', { onclick: baixaPgn }, 'Baixar PGN com as notas')));
}
function baixa(nome, tipo, t) { const u = URL.createObjectURL(new Blob([t], { type: tipo })), a = el('a', { href: u, download: nome }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
function baixaPgn() {
  const { g, an } = V, ev = (av) => (av.fim !== undefined ? '' : ` {[%eval ${av.l[0].mt ? '#' + av.l[0].mt : (av.l[0].cp / 100).toFixed(2)}]}`);
  baixa([nomeDe(g, 1), nomeDe(g, -1)].join(' x ').replace(/[^\p{L}\p{N} .-]/gu, '').slice(0, 80) + '.pgn', 'application/x-chess-pgn', escrevePgn({ ...g, tags: { ...g.tags, Annotator: an.motor } }, (i) => (CLASSES[an.lances[i].cl].nag + ev(an.avs[i + 1])).trim()));
}

// ---------- tela: estatísticas ----------
async function telaEstatisticas() {
  const meu = ++ida, es = await banco.estatisticas(), vezes = {}, chaveN = (n) => n.toLowerCase(); if (meu !== ida) return;
  es.forEach((e) => [e.b.nome, e.p.nome].forEach((n) => { if (n !== 'Brancas' && n !== 'Pretas') (vezes[chaveN(n)] = vezes[chaveN(n)] || { n, q: 0 }).q++; }));
  if (!es.length) { troca('estatisticas', el('section.vazio', {}, el('h1', {}, 'Estatísticas'), el('p.fraco', {}, 'Analise uma partida e seus números aparecem aqui: precisão, erros e aberturas.'), el('a.bt.pri', { href: '#partidas' }, 'Analisar partida'))); return; }
  const m = meus(), nomes = Object.values(vezes).sort((a, b) => b.q - a.q); if (!nomes.some((x) => x.n === quem)) quem = '';
  const eu = quem ? [chaveN(quem)] : m.length ? m : nomes.length ? [chaveN(nomes[0].n)] : [];   // sem nome nos ajustes, é quem mais aparece
  const js = es.map((e) => { const c = eu.includes(chaveN(e.b.nome)) ? 1 : eu.includes(chaveN(e.p.nome)) ? -1 : 0; if (!c) return null; const v = e.resultado === '1-0' ? 1 : e.resultado === '0-1' ? -1 : 0; return { e, c, x: c > 0 ? e.b : e.p, r: e.resultado === '*' ? null : v === c ? 1 : v ? 0 : .5, rival: c > 0 ? e.p.nome : e.b.nome }; }).filter(Boolean).sort((a, b) => (a.e.data + a.e.id / 1e9 < b.e.data + b.e.id / 1e9 ? -1 : 1));
  const soma = {}, media = (l) => l.reduce((a, b) => a + b, 0) / l.length; let lances = 0; js.forEach((j) => { lances += j.x.lances; for (const k in j.x.cont) soma[k] = (soma[k] || 0) + j.x.cont[k]; });
  const comNota = js.filter((j) => j.x.prec != null), conta = (r) => js.filter((j) => j.r === r).length, maior = Math.max(1, ...Object.values(soma)), ab = {};
  js.forEach((j) => { const a = ab[j.e.abertura] = ab[j.e.abertura] || { q: 0, r: [], p: [] }; a.q++; if (j.r != null) a.r.push(j.r); if (j.x.prec != null) a.p.push(j.x.prec); });
  const sel = el('select', { id: 'quem', onchange: (e) => { quem = e.target.value; telaEstatisticas(); } }, m.length ? el('option', { value: '', selected: !quem }, `Você (${aj.nomes})`) : '', nomes.slice(0, 60).map((x, i) => el('option', { value: x.n, selected: quem ? x.n === quem : !m.length && !i }, `${x.n} (${x.q})`)));
  const bloco = (n, v, d) => el('div.num', {}, el('span.fraco', {}, n), el('b', {}, v), d && el('span.fraco', {}, d)), g = new GraficoPrecisao((i) => { abreTela('#partida/' + comNota[i].e.id); });
  troca('estatisticas', el('div.linha.entre', {}, el('h1', {}, 'Estatísticas'), nomes.length ? el('label.linha', {}, el('span.fraco', {}, 'Jogador'), sel) : ''),
    !js.length ? el('p.fraco', {}, nomes.length ? 'Nenhuma partida analisada com esse jogador.' : 'As partidas analisadas até agora não dizem quem jogou, então não dá para separar os seus números. Partidas copiadas de um site ou aplicativo já vêm com os nomes.') : [
      el('div.nums', {}, bloco('Partidas analisadas', String(js.length)), bloco('Precisão média', comNota.length ? num1(media(comNota.map((j) => j.x.prec))) : '–'), bloco('Vitórias, empates e derrotas', [1, .5, 0].map(conta).join(' / ')), bloco('Capivaradas por partida', num1((soma.capivarada || 0) / js.length))),
      comNota.length > 1 && el('section.cartao', {}, el('h2', {}, 'Precisão por partida'), g.el, el('details', {}, el('summary', {}, 'Ver em tabela'), el('div.rola', {}, el('table.dados', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Data'), el('th', {}, 'Contra'), el('th.dir', {}, 'Precisão'))), el('tbody', {}, comNota.map((j) => el('tr', {}, el('td', {}, dataDe({ Date: j.e.data }) || '–'), el('td', {}, el('a', { href: '#partida/' + j.e.id }, j.rival)), el('td.dir', {}, num1(j.x.prec))))))))),
      el('section.cartao', {}, el('h2', {}, 'Como você joga'), el('p.fraco', {}, `Notas dos ${lances} lances analisados`), el('div.barras', {}, Object.keys(CLASSES).map((k) => { const n = soma[k] || 0, b = el('i.c-' + k); b.style.width = n / maior * 100 + '%'; return el('div', { title: `${CLASSES[k].varios}: ${n} de ${lances}` }, selo(k), el('span', {}, CLASSES[k].varios), el('span.trilho', {}, b), el('span.dir', {}, num1(n / lances * 100) + '%')); }))),
      el('section.cartao', {}, el('h2', {}, 'Aberturas'), el('table.dados', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Abertura'), el('th.dir', {}, 'Partidas'), el('th.dir', {}, 'Pontos'), el('th.dir', {}, 'Precisão'))), el('tbody', {}, Object.entries(ab).sort((a, b) => b[1].q - a[1].q).slice(0, 12).map(([n, a]) => el('tr', {}, el('td', {}, n), el('td.dir', {}, String(a.q)), el('td.dir', {}, a.r.length ? Math.round(media(a.r) * 100) + '%' : '–'), el('td.dir', {}, a.p.length ? num1(media(a.p)) : '–'))))))]);
  if (comNota.length > 1) g.dados(comNota.map((j) => ({ v: j.x.prec, quando: dataDe({ Date: j.e.data }), dica: [num1(j.x.prec), ['contra ' + j.rival, dataDe({ Date: j.e.data })].filter(Boolean).join(', ')] })));
}

// ---------- tela: ajustes ----------
let instalar = null, estado = 'Preparando para funcionar sem internet...';
async function telaAjustes() {
  const meu = ++ida, nomes = new Set((await banco.partidas()).flatMap((g) => [nomeDe(g, 1), nomeDe(g, -1)]).filter((n) => n !== 'Brancas' && n !== 'Pretas')), arq = el('input', { type: 'file', hidden: true, onchange: tenta(async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) await leArquivo(f); }) });
  if (meu !== ida) return;
  const campo = (t, d, ...f) => el('div.campo', {}, el('div', {}, el('b', {}, t), d && el('p.fraco', {}, d)), ...f), apagar = el('button.bt.perigo', { onclick: () => { if (!apagar.dataset.c) { apagar.dataset.c = 1; apagar.textContent = 'Apagar tudo mesmo?'; setTimeout(() => { delete apagar.dataset.c; apagar.textContent = 'Apagar tudo'; }, 4000); return; } cancela(true); banco.apagaTudo().then(() => { visual.esquece(raiz); avisa('Tudo apagado deste aparelho.'); telaAjustes(); }, (e) => avisa(aflito(e), true)); } }, 'Apagar tudo');
  troca('ajustes', el('h1', {}, 'Ajustes'),
    el('section.cartao', {},
      campo('Seu nome nas partidas', 'Vira o tabuleiro para o seu lado e separa as suas estatísticas. Se tiver mais de um, ponha vírgula entre eles.', el('input', { type: 'text', value: aj.nomes, list: 'nomes', placeholder: 'Seu usuário', autocomplete: 'off', autocapitalize: 'none', 'aria-label': 'Seu nome nas partidas', onchange: (e) => muda('nomes', e.target.value.trim()) }), el('datalist', { id: 'nomes' }, [...nomes].slice(0, 200).map((n) => el('option', { value: n })))),
      campo('Nível da análise', 'Mais fundo acha mais coisa, e demora mais. O tempo é para uma partida de 40 lances.', niveis((n) => { muda('nivel', n); telaAjustes(); }, 81)),
      campo('Núcleos do processador', `Mais núcleos deixam a análise mais rápida. Cada um ocupa uns 65 MB de memória, só enquanto analisa. Seu aparelho tem ${NUCLEOS === 8 ? '8 ou mais' : NUCLEOS}.`, el('select', { 'aria-label': 'Núcleos do processador', onchange: (e) => { muda('nucleos', +e.target.value); telaAjustes(); } }, Array.from({ length: NUCLEOS }, (_, i) => el('option', { value: i + 1, selected: aj.nucleos === i + 1 }, String(i + 1))))),
      campo('Seta do melhor lance', 'Mostra no tabuleiro o que o Stockfish jogaria.' + (matchMedia('(hover: hover)').matches ? ' Para desenhar as suas, arraste com o botão direito de qualquer casa a qualquer casa.' : ''), el('input', { type: 'checkbox', role: 'switch', checked: aj.seta, 'aria-label': 'Seta do melhor lance', onchange: (e) => muda('seta', e.target.checked) }))),
    el('section.cartao.visual', {}, el('h2', {}, 'Tabuleiro e peças'), el('p.fraco', {}, 'Vale aqui e no xadrez da sala do CallZinha, só neste aparelho.'), visual.painel(raiz, () => muda('visual', { ...visual.atual }))),
    el('section.cartao', {},
      campo('Cópia de segurança', 'As partidas ficam só neste aparelho. Baixe um arquivo com tudo para guardar ou levar para outro.', el('div.linha', {}, el('button.bt', { onclick: tenta(async () => baixa('analise-xadrez-' + new Date().toLocaleDateString('sv') + '.json', 'application/json', JSON.stringify(await banco.exporta()))) }, 'Baixar cópia'), el('button.bt', { onclick: () => arq.click() }, 'Restaurar'), arq)),
      campo('Apagar tudo', 'Remove partidas, análises e ajustes deste aparelho. Não dá para desfazer.', apagar),
      campo('Sem internet', estado, instalar ? el('button.bt', { onclick: async () => { instalar.prompt(); await instalar.userChoice; instalar = null; telaAjustes(); } }, 'Instalar no aparelho') : '')),
    el('section.cartao.licencas', {}, el('h2', {}, 'Programas e licenças'),
      el('p', {}, 'As análises são feitas pelo ', el('b', {}, 'Stockfish 19'), ', um programa livre e gratuito, na versão leve para navegador do projeto Stockfish.js 19.0.2 (Nathan Rugg e Chess.com, com a rede neural nn-61e7af4bb97d de Chris Bao). Ele é distribuído sem modificações sob a licença GNU GPL versão 3 e sem nenhuma garantia: você pode usar, copiar, modificar e repassar.'),
      el('p', {}, 'Código-fonte desta versão: ', el('a', { href: 'https://github.com/nmrugg/stockfish.js/tree/v19.0.2', target: '_blank', rel: 'noopener noreferrer' }, 'github.com/nmrugg/stockfish.js'), '. Projeto original: ', el('a', { href: 'https://github.com/official-stockfish/Stockfish', target: '_blank', rel: 'noopener noreferrer' }, 'github.com/official-stockfish/Stockfish'), '.'),
      el('details', { ontoggle: tenta(async (e) => { const d = e.currentTarget; if (d.open && !d.dataset.ok) { d.dataset.ok = 1; d.append(el('pre.rola', { tabindex: 0 }, await (await fetch('motor/Copying.txt')).text())); } }) }, el('summary', {}, 'Ler a licença GPL v3 completa (em inglês)')),
      el('p.fraco', {}, 'O resto (regras, leitor de PGN, notas dos lances, gráficos, peças e lista de aberturas) foi escrito para o CallZinha, sem nenhuma biblioteca de fora. A curva que transforma vantagem em chance de vitória é a publicada pelo Lichess.')));
}

// ---------- geral ----------
function rota() {
  const vinda = DENTRO && /^#importa=([^&]+)&eu=(-?[01])$/.exec(location.hash);
  if (vinda) {
    history.replaceState(null, '', '#partidas');
    return Promise.resolve(importa(decodeURIComponent(vinda[1]), +vinda[2])).catch(async (e) => { await telaPartidas(); avisa(aflito(e), true); });
  }
  const [t, a, b] = onde();
  if (t === 'partida' && +a) return abrePartida(+a, b === undefined ? null : +b);
  return t === 'estatisticas' ? telaEstatisticas() : t === 'ajustes' ? telaAjustes() : telaPartidas();
}
const segura = () => Promise.resolve(rota()).catch((e) => { troca('partidas', el('section.vazio', {}, el('h1', {}, 'Não consegui abrir seus dados'), el('p.fraco', {}, 'O navegador bloqueou o armazenamento deste site, ou ele está no modo anônimo. ' + aflito(e)))); });
addEventListener('hashchange', segura);
if (DENTRO) addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); abreTela(a.getAttribute('href')); } });
addEventListener('keydown', (e) => {
  if (!V || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const f = { ArrowLeft: () => passo(-1), ArrowRight: () => passo(1), Home: () => ir(0), End: () => ir(1e9), ArrowDown: () => momento(1), ArrowUp: () => momento(-1), Escape: () => V.vari && ir(V.ply), f: () => { V.virado = !V.virado; pinta(); } }[e.key];
  if (f) { e.preventDefault(); f(); }
});
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('solta'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('solta'); });
addEventListener('drop', tenta(async (e) => { e.preventDefault(); document.body.classList.remove('solta'); const f = e.dataTransfer.files[0], t = e.dataTransfer.getData('text/plain'); if (f) await leArquivo(f); else if (t) await importa(t); }));
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; if (telaAtual === 'ajustes') telaAjustes(); });

if (!DENTRO && raiz.requestFullscreen) {   // dentro da sala, o botão de tela cheia é o dela
  const b = el('button.bt.so', { onclick: () => (document.fullscreenElement ? document.exitFullscreen() : raiz.requestFullscreen()).catch(() => {}) }), olha = () => { const on = !!document.fullscreenElement; b.title = on ? 'Sair da tela cheia' : 'Tela cheia'; b.setAttribute('aria-label', b.title); b.replaceChildren(icone(on ? 'volta' : 'cheia')); };
  document.addEventListener('fullscreenchange', olha); olha(); document.querySelector('.topo').append(b);
}
document.querySelector('.cavalo').innerHTML = visual.peca(N, 'padrao').replace(/ class="pz[^"]*"/, '');   // a marca do topo não muda com a skin
(async () => {
  try { Object.assign(aj, await banco.ajustes()); aj.nucleos = Math.max(1, Math.min(NUCLEOS, aj.nucleos | 0)); if (!NIVEIS[aj.nivel]) aj.nivel = 'normal'; visual.le(aj.visual); visual.veste(raiz); } catch (e) {}
  segura();
  // guarda o programa inteiro (com o Stockfish) no aparelho, para abrir sem internet. Dentro do app do CallZinha os arquivos já são locais
  let noApp = !/^https?:$/.test(location.protocol); try { noApp = noApp || !!(window.Capacitor || parent.Capacitor); } catch (e) {}
  if (noApp) estado = 'Pronto: o analisador inteiro já está neste aparelho.';
  else if (!('serviceWorker' in navigator)) estado = 'Este navegador não consegue guardar o programa. A análise funciona, mas para abrir a página é preciso internet.';
  else {
    try { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; estado = 'Pronto: o analisador inteiro está guardado neste aparelho e abre sem internet.'; }
    catch (e) { estado = 'Não consegui guardar o programa neste aparelho agora. Abra de novo com internet para tentar outra vez.'; }
  }
  document.documentElement.dataset.offline = /^Pronto/.test(estado) ? 'sim' : 'nao';
  if (telaAtual === 'ajustes') telaAjustes();
})();
