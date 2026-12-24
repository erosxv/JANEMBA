// Jogo "Stop" (adedonha): sai uma letra, todo mundo preenche as categorias e quem terminar grita STOP.
// Depois a turma marca as respostas furadas. Resposta que só você deu vale 10, repetida 5, furada ou vazia 0.
//
// Quem abriu é o mestre: sorteia, cronometra, junta as respostas e conta os pontos.
// Mensagens do mestre: mesa (escolhas da entrada), conta (a letra, para a roleta), round, halt, review, votes, score e final.
// Dos outros: oi (cheguei, ou perdi alguma mensagem), prog (quantas já preenchi), stop, ans e vote.
(function () {
  'use strict';

  const CATS = ['Nome', 'Cidade/Estado/País', 'Animal', 'Fruta/Legume', 'Cor', 'Objeto', 'Marca', 'Profissão',
    'Comida', 'Filme/Série', 'Parte do corpo', 'Música/Cantor', 'Time de futebol', 'Minha sogra é…'];
  const LETRAS = 'ABCDEFGIJLMNOPRSTUV';

  function start(ctx) {
    const { el, api, body } = ctx, C = window.CZKit(ctx), { pixel, icone, limpos } = window.CZKit;
    const cfg = { cats: CATS.slice(0, 8), total: 5, limit: 90 };
    const S = { fase: 'entrada', pts: {} }, M = { n: 0 };   // S: o que está na minha tela; M: o que só o mestre sabe
    const { manda, chega, todos, mestre } = C.fila(trata, false, (u, a, d) => u[0] === a && /^(prog|mesa)$/.test(a) && ((u[1] = d), true));
    const espero = C.pede(() => { if (S.fase === 'parado') respondo(); else manda('oi', {}); });
    const limpo = (t, n) => api.cleanText(t == null ? '' : t).slice(0, n);
    const grande = innerWidth < 520 ? 2 : 3;

    // ---------------- regras ----------------
    const serve = (t, letra) => { const n = ctx.norm(t); return n.length > 1 && n[0] === ctx.norm(letra); };
    const igual = (t) => ctx.norm(t).replace(/(oes|aes)\b/g, 'ao').replace(/([rz])es\b/g, '$1').replace(/(\w{3})s\b/g, '$1');   // "gatos" repete "gato"
    const furadas = (rows, letra) => Object.keys(rows).flatMap((p) => rows[p].map((a, i) => [p, i]).filter(([, i]) => !serve(rows[p][i], letra)));   // vazia, ou com a letra errada
    const precisa = (rows) => Math.max(1, Math.ceil((Object.keys(rows).length - 1) / 2));   // votos para derrubar uma resposta: metade dos outros
    function soma(rows, n, fora) {   // fora: respostas que não valem, como 'pessoa|categoria'
      const cell = {}, pts = {}, ids = Object.keys(rows); ids.forEach((p) => { pts[p] = 0; });
      for (let c = 0; c < n; c++) {
        const q = {}, val = ids.filter((p) => rows[p][c] && !fora.has(p + '|' + c)); val.forEach((p) => { const k = igual(rows[p][c]); q[k] = (q[k] || 0) + 1; });
        val.forEach((p) => { pts[p] += cell[p + '|' + c] = q[igual(rows[p][c])] > 1 ? 5 : 10; });
      }
      return { cell, pts };
    }

    // ---------------- mestre ----------------
    function comeca() { if (M.fase === 'conta') return; M.n = 0; M.usadas = ''; M.jogam = new Set(); M.pts = {}; ctx.people().forEach((id) => { M.pts[id] = 0; }); sorteia(); }
    function sorteia() {
      if (M.fase === 'conta') return;   // já está sorteando: segurar o Enter não pula a rodada
      const l = [...LETRAS].filter((x) => !M.usadas.includes(x)), letter = l[ctx.rnd(l.length)];
      M.usadas += letter; M.n++; M.ans = {}; M.votos = {}; M.fase = 'conta'; M.r = { n: M.n, total: cfg.total, letter, cats: cfg.cats.slice(), limit: cfg.limit };
      todos('conta', { n: M.n, total: cfg.total, letter });
      C.depois(() => { M.fase = 'round'; M.t0 = Date.now(); todos('round', Object.assign({ scores: M.pts }, M.r)); M.rel = C.depois(() => para(null), cfg.limit * 1000); }, 2500);
    }
    function para(by) { if (M.fase !== 'round') return; M.fase = 'parou'; M.t1 = Date.now(); clearTimeout(M.rel); todos('halt', { n: M.n, by }); M.junta = C.depois(confere, 4200); }
    function confere() {
      if (M.fase !== 'parou') return; const falta = ctx.people().find((id) => M.jogam.has(id) && !M.ans[id]), t = Date.now() - M.t1;
      if (falta && t < 10000) { todos('falta', { n: M.n, p: falta }); M.junta = C.depois(confere, 10000 - t); return; }   // quem estava jogando ficou sem internet: mais um tempo, para não perder a rodada dele
      M.fase = 'review'; clearTimeout(M.junta); const r = M.r, rows = M.rows = {}, ids = Object.keys(M.ans), max = Math.min(40, Math.floor(5000 / (ids.length * r.cats.length)) - 3);
      ids.forEach((p) => { rows[p] = r.cats.map((_, i) => limpo(M.ans[p][i], max)); if (!(p in M.pts)) M.pts[p] = 0; });
      M.auto = furadas(rows, r.letter); todos('review', M.rv = cabe({ n: r.n, total: r.total, letter: r.letter, cats: r.cats, rows, auto: M.auto }));
    }
    // A sala joga fora mensagem de jogo com mais de 8000 letras. Com muita gente e muitas categorias não vai o que cada um consegue refazer com as respostas (veja "linhas")
    const cabe = (d) => (JSON.stringify(d).length < 7600 ? d : Object.assign({}, d, { auto: undefined, cell: undefined, pts: undefined, inv: d.inv && d.inv.filter((x) => !M.auto.includes(x)) }));
    const votos = () => { const q = {}; Object.keys(M.votos).forEach((k) => { const n = Object.keys(M.votos[k]).length; if (n) q[k] = n; }); return q; };
    function voto(de, d) {
      if (M.fase !== 'review' || !Number.isInteger(d.c) || !(M.rows[d.p] || '')[d.c] || d.p === de) return;
      const k = d.p + '|' + d.c, v = M.votos[k] = M.votos[k] || {}; if (d.v) v[de] = 1; else delete v[de];
      clearTimeout(M.avisa); M.avisa = C.depois(() => { if (M.fase === 'review') todos('votes', { n: M.n, counts: votos() }); }, 120);
    }
    function conta() {
      if (M.fase !== 'review') return;
      M.fase = 'score'; const r = M.r, q = votos(), inv = M.auto.slice(), nec = precisa(M.rows);
      Object.keys(q).forEach((k) => { const i = k.lastIndexOf('|'), p = k.slice(0, i), c = Number(k.slice(i + 1)); if (q[k] >= nec && !inv.some((x) => x[0] === p && x[1] === c)) inv.push([p, c]); });
      const { cell, pts } = soma(M.rows, r.cats.length, new Set(inv.map((x) => x.join('|')))); Object.keys(pts).forEach((p) => { M.pts[p] += pts[p]; });
      todos('score', M.ult = cabe({ n: r.n, total: r.total, letter: r.letter, cats: r.cats, rows: M.rows, inv, cell, pts, scores: M.pts }));
    }
    function acaba() { M.fase = 'final'; todos('final', { scores: M.pts }); }
    function reenvia() {   // para quem chegou no meio ou perdeu alguma coisa
      if (C.avisa()) return;
      if (M.fase === 'round') manda('round', Object.assign({ scores: M.pts }, M.r, { rest: Math.max(5, M.r.limit - (Date.now() - M.t0) / 1000) }));
      else if (M.fase === 'review') { manda('review', M.rv); manda('votes', { n: M.n, counts: votos() }); }
      else if (M.fase === 'score') manda('score', M.ult); else if (M.fase === 'final') manda('final', { scores: M.pts });
    }

    // ---------------- telas ----------------
    function entrada() {
      S.fase = 'entrada';
      C.entrada({ id: 'stop', nome: 'Stop', logo: C.logo('Stop', 11), cor: '#ff5a5f', sombra: '#8f2328', cfg, larg: 600, avisa: (c) => manda('mesa', c), comeca,
        ops: [{ k: 'cats', n: 'Categorias', v: CATS.map((c) => [c, c]), varios: true }, { k: 'total', n: 'Rodadas', v: [[3, '3'], [5, '5'], [7, '7']] }, { k: 'limit', n: 'Tempo', v: [[60, '1 min'], [90, '1:30'], [120, '2 min']] }],
        falta: () => (cfg.cats.length < 3 ? 'Escolha 3 categorias' : ''), dica: 'Sai uma letra e todo mundo preenche as categorias com ela. Terminou tudo? Aperte STOP e pare os outros.' });
    }
    function placaLetra(letra, k) { const e = el('div', 'st-letra'); e.append(pixel(letra, k)); e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'Letra ' + letra); return e; }

    function roleta(d) {   // as letras passam correndo e param na sorteada
      const cx = el('div', 'st-rolo'), f = el('div'), l = []; while (l.length < 23) { const x = LETRAS[Math.floor(Math.random() * LETRAS.length)]; if (x !== l[l.length - 1] && !(l.length === 22 && x === d.letter)) l.push(x); } l.push(d.letter);
      f.append(...l.map((x) => pixel(x, 14))); cx.append(f); const c = C.cobre(pixel('Rodada ' + d.n + ' de ' + d.total, 3), cx, el('b', '', 'Sorteando a letra…'));
      const t0 = performance.now(), dura = C.calmo ? 1 : 1700; let ant = -1;
      const quadro = (t) => {
        if (!c.isConnected) return;
        const p = Math.min(1, Math.max(0, (t - t0) / dura)), y = (1 - (1 - p) ** 3) * (l.length - 1), i = Math.round(y); f.style.transform = 'translateY(' + (-y * 100 / l.length).toFixed(3) + '%)';
        if (i !== ant) { ant = i; if (p < 1) C.som('tique'); }
        if (p < 1) requestAnimationFrame(quadro); else { cx.classList.add('saiu'); c.lastChild.textContent = 'Valendo!'; C.som('vai'); }
      };
      requestAnimationFrame(quadro);
    }

    function rodada() {
      const r = S.r, h = C.placa(), g = el('div', 'st-campos'), gente = el('div', 'st-gente'), topo = el('div', 'st-topo'); let feitos = -1;
      C.janela(660); ctx.setStatus('rodada ' + r.n + '/' + r.total + ' · letra ' + r.letter, true); S.meu = r.cats.map(() => ''); S.outros = {};
      topo.append(placaLetra(r.letter, 6), pixel('Rodada ' + r.n + '/' + r.total, 2)); h.onde(topo);
      const stop = C.bt('Stop!', 'ruim st-stop', () => { stop.disabled = true; mestre('stop', { n: r.n }); C.depois(confereTudo, 1200); }, 4);   // não parou? a mensagem se perdeu: dá para apertar de novo
      const campos = r.cats.map((c, i) => {
        const l = el('label', 'st-c'), n = el('span'), t = el('input'), a = el('em'); n.append(el('b', '', c), a); t.maxLength = 40; t.autocomplete = 'off'; t.spellcheck = false; t.enterKeyHint = 'next'; t.placeholder = r.letter + '…';
        t.oninput = () => { S.meu[i] = t.value; confereTudo(); };
        t.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const o = campos.map((x) => x.t), p = o.slice(i + 1).concat(o.slice(0, i)).find((x) => !serve(x.value, r.letter)); (p || stop).focus(); };
        l.append(n, t); g.append(l); return { l, t, a };
      });
      function confereTudo() {
        if (S.fase !== 'round') return;
        let n = 0; campos.forEach(({ l, t, a }) => { const v = ctx.norm(t.value), ok = serve(t.value, r.letter), ruim = !!v && v[0] !== ctx.norm(r.letter); if (ok) n++; l.classList.toggle('ok', ok); l.classList.toggle('ruim', ruim); a.textContent = ruim ? 'não é com ' + r.letter : ''; });
        const falta = campos.length - n; stop.disabled = falta > 0; C.escreve(stop, falta ? (falta > 1 ? 'Faltam ' : 'Falta ') + falta : 'Stop!', falta ? 2 : 4);
        if (n !== feitos) { feitos = n; manda('prog', { n: r.n, c: n }); }
      }
      S.gente = () => {   // quanto cada um já preencheu
        gente.replaceChildren(...Object.keys(S.outros).map((id) => { const e = el('div'), q = el('span'), n = S.outros[id]; r.cats.forEach((_, i) => q.append(el('i', i < n ? 'on' : ''))); e.append(el('b', '', ctx.nameOf(id) || 'Saiu'), q); e.setAttribute('aria-label', (ctx.nameOf(id) || 'Saiu') + ' preencheu ' + n + ' de ' + r.cats.length); if (n >= r.cats.length) e.className = 'tudo'; return e; }));
      };
      S.rel = () => h.tempo(Math.max(0, (r.ate - Date.now()) / 1000), r.full, true);
      S.para = () => { campos.forEach(({ t }) => { t.disabled = true; }); stop.disabled = true; };
      body.replaceChildren(h.el, g, gente, stop); body.scrollTop = 0; confereTudo(); S.rel(); if (!C.minimizado()) campos[0].t.focus({ preventScroll: true });
    }
    C.cada(() => { if (S.fase === 'round') S.rel(); }, 200);
    function respondo() { mestre('ans', { n: S.r.n, a: S.r.cats.map((_, i) => limpo(S.meu[i], 40)) }); espero(1300); }

    // Conferindo e pontos são a mesma tela: as respostas ficam no lugar, e no fim entra o placar
    function mostra(fim) {
      const r = S.rv, vez = [ctx.me].concat(ctx.people()), ids = Object.keys(r.rows).sort((a, b) => vez.indexOf(a) - vez.indexOf(b)), nec = precisa(r.rows), g = el('div', 'st-cats'), cel = [], topo = el('div', 'st-topo conf'), tx = el('div'), quem = ctx.nameOf(ctx.master) || 'quem abriu';
      C.janela(920); ctx.setStatus('rodada ' + r.n + '/' + r.total + (fim ? ' · pontos' : ' · conferindo'), !fim); if (!fim) S.meus = {};
      r.cats.forEach((c, ci) => {
        const cx = el('section', 'st-cat'); cx.append(el('h3', '', c));
        ids.forEach((p) => {
          const k = p + '|' + ci, a = r.rows[p][ci], x = el('button', 'st-r' + (p === ctx.me ? ' eu' : '')), tx = el('span', 'st-tx'), n = el('small', '', ctx.nameOf(p) || 'Saiu'), v = el('span'), q = el('b'); x.type = 'button'; tx.append(n, el('span', 'r', a || '—')); x.append(tx, v, q); cx.append(x);
          const da = !fim && a && p !== ctx.me && !r.auto.has(k); x.disabled = !da; if (da) x.onclick = () => { S.meus[k] = !S.meus[k]; C.som('anda'); mestre('vote', { p, c: ci, v: S.meus[k] }); pinta(); };
          cel.push({ k, a, x, v, q });
        });
        g.append(cx);
      });
      function pinta() {
        const vt = S.votos, fora = fim ? r.inv : new Set(r.auto), cell = fim ? r.cell : (Object.keys(vt).forEach((k) => { if (vt[k] >= nec) fora.add(k); }), soma(r.rows, r.cats.length, fora).cell);
        cel.forEach(({ k, a, x, v, q }) => {
          const p = Number(cell[k]) || 0, n = fim ? 0 : Math.min(nec, Number(vt[k]) || 0); x.dataset.p = a && fora.has(k) ? 'furada' : p; x.classList.toggle('voto', !fim && !!S.meus[k]); C.escreve(q, String(p));
          if (v.dataset.n !== String(n)) { v.dataset.n = n; v.replaceChildren(...(n ? [icone('errado', 1.5), pixel(n + '/' + nec, 2)] : [])); v.title = n ? n + ' de ' + nec + ' votos para não valer' : ''; }
          if (!x.disabled) { x.setAttribute('aria-pressed', String(!!S.meus[k])); x.title = S.meus[k] ? 'Desfazer' : 'Marcar como furada'; }
        });
      }
      S.pinta = pinta; pinta();
      tx.append(pixel(fim ? 'Pontos da rodada ' + r.n : 'Confira as respostas', grande)); if (!fim) tx.append(el('p', '', ids.length > 1 ? 'Achou uma furada? Toque nela. Com ' + nec + (nec > 1 ? ' votos' : ' voto') + ' ela vale 0.' : 'Só você respondeu nesta rodada.'));
      topo.append(placaLetra(r.letter, 4), tx);
      const ult = r.n >= r.total, pe = el('div', 'st-pe'); pe.append(!ctx.isMaster ? el('p', 'kz-esp', 'Esperando ' + quem + (fim ? ' seguir' : ' contar os pontos')) : !fim ? C.bt('Contar pontos', '', conta, 3) : C.bt(ult ? 'Ver resultado' : 'Próxima rodada', '', ult ? acaba : sorteia, 3));
      body.replaceChildren(topo, ...(fim ? [C.placar(S.pts, r.pts)] : []), g, pe); body.scrollTop = 0;
    }

    // ---------------- mensagens ----------------
    function linhas(d) {   // confere o que veio da sala antes de mostrar
      if (!Number.isInteger(d.n) || !Array.isArray(d.cats) || !d.rows || typeof d.rows !== 'object') return null;
      const cats = d.cats.slice(0, CATS.length).map((x) => limpo(x, 30)), rows = {}, par = (l) => new Set((Array.isArray(l) ? l : []).filter(Array.isArray).map((x) => x[0] + '|' + Number(x[1])));
      Object.keys(d.rows).slice(0, 30).forEach((p) => { if (Array.isArray(d.rows[p])) rows[p] = cats.map((_, i) => limpo(d.rows[p][i], 40)); });
      const letter = limpo(d.letter, 1), auto = par(d.auto || furadas(rows, letter)), r = { n: d.n, total: Number(d.total) || 5, letter, cats, rows, auto, inv: par(d.inv), cell: limposN(d.cell), pts: limpos(d.pts) };
      if (!d.cell) { r.inv = new Set([...auto, ...r.inv]); Object.assign(r, soma(rows, cats.length, r.inv)); } return r;
    }
    const limposN = (o) => { const r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, 600).forEach((k) => { r[k] = Number(o[k]) || 0; }); return r; };

    function trata(de, a, d, velha = 0) {   // velha: há quantos ms a mensagem saiu, se chegou atrasada
      if (ctx.isMaster) {
        if (a === 'oi') { reenvia(); return; }
        if (a === 'prog' || a === 'ans') M.jogam.add(de);
        if (a === 'stop') { if (d.n === M.n) C.depois(() => para(de), 50); return; }   // um respiro: na 1.37 as respostas saem na hora em que o aviso volta, e coladas no STOP a sala as jogaria fora
        if (a === 'ans') {
          if (d.n !== M.n || M.fase !== 'parou' || !Array.isArray(d.a)) return;
          M.ans[de] = d.a.slice(0, M.r.cats.length); if (Date.now() > M.t1 + 4200 || ctx.people().every((id) => M.ans[id])) { clearTimeout(M.junta); M.junta = C.depois(confere, Math.max(200, M.t1 + 1500 - Date.now())); } return;   // o STOP fica na tela pelo menos 1,5 s
        }
        if (a === 'vote') { voto(de, d); return; }
      }
      if (a === 'prog') { if (de !== ctx.me && S.fase === 'round' && d.n === S.r.n) { S.outros[de] = Math.max(0, Math.min(S.r.cats.length, Number(d.c) || 0)); S.gente(); } return; }
      if (de !== ctx.master) return;
      if (a === 'mesa') { espero(0); if (S.fase !== 'entrada') entrada(); C.recebe(d); }
      else if (a === 'conta') {
        if (!Number.isInteger(d.n) || !LETRAS.includes(d.letter)) return;
        S.fase = 'conta'; espero(4000); ctx.setStatus('rodada ' + d.n + ' vai começar', true); roleta({ n: d.n, total: Number(d.total) || 5, letter: d.letter });
      } else if (a === 'round') {
        if (!Number.isInteger(d.n) || !Array.isArray(d.cats) || typeof d.letter !== 'string' || (S.r && S.r.n === d.n && /^(round|parado|review|score)$/.test(S.fase))) return;   // repetida: era para quem chegou agora
        const full = Math.max(10, Math.min(300, Number(d.limit) || 90)), resta = Math.max(1, Math.min(full, Number(d.rest) || full) - velha / 1000);
        S.r = { n: d.n, total: Number(d.total) || 5, letter: limpo(d.letter, 1).toUpperCase(), cats: d.cats.slice(0, CATS.length).map((x) => limpo(x, 30)), full, ate: Date.now() + resta * 1000 };
        S.pts = limpos(d.scores); S.fase = 'round'; espero(resta * 1000 + 3000); rodada();
      } else if (a === 'halt') {
        if (S.fase !== 'round' || d.n !== S.r.n) return;
        S.fase = 'parado'; S.para(); C.som('para'); const q = typeof d.by === 'string' && ctx.nameOf(d.by); (S.capa = C.cobre(pixel(q ? 'Stop!' : 'Tempo!', innerWidth < 520 ? 9 : 14), el('b', '', q ? q + ' terminou primeiro' : 'Acabou o tempo'))).classList.add('st-parou'); respondo();
      } else if (a === 'falta') { if (S.fase === 'parado' && d.n === S.r.n) S.capa.lastChild.textContent = 'Esperando as respostas de ' + (ctx.nameOf(d.p) || 'alguém');
      } else if (a === 'review') { const r = linhas(d); if (!r || (S.fase === 'review' && S.rv.n === r.n)) return; S.fase = 'review'; S.rv = r; S.votos = {}; espero(0); mostra(false); }
      else if (a === 'votes') { if (S.fase !== 'review' || d.n !== S.rv.n) return; S.votos = limposN(d.counts); S.pinta(); }
      else if (a === 'score') { const r = linhas(d); if (!r || (S.fase === 'score' && S.rv.n === r.n)) return; S.fase = 'score'; S.rv = r; S.pts = limpos(d.scores); espero(0); mostra(true); C.som('certo'); }
      else if (a === 'final') { if (S.fase === 'final') return; S.fase = 'final'; if (d.scores) S.pts = limpos(d.scores); espero(0); C.podio(S.pts, { nome: '🛑 Stop', denovo: entrada }); }
    }

    ctx.state = { chega, reenvia, fim: C.desliga };
    entrada(); if (!ctx.isMaster) { mestre('oi', {}); espero(1500); }
  }

  window.CZJogoStop = { start, onMsg: (ctx, de, a, d) => ctx.state.chega(de, a, d), resync: (ctx) => ctx.state.reenvia(), destroy: (ctx) => ctx.state.fim() };
})();
