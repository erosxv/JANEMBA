// Central de jogos do CallZinha (botão 🎮 Jogos).
// Este arquivo só é baixado quando alguém abre os jogos ou recebe uma mensagem de jogo; cada jogo mora no seu próprio arquivo
// (extras/jogo-*.js), baixado só quando aquele jogo começa.
//
// Quem abre o jogo é o "mestre": o navegador dele sorteia, cronometra e conta os pontos, e manda o resultado para todos.
// Mensagens: { type: 'fx', k: 'g', g: <jogo>, s: <sessão>, a: <ação>, d: <dados> }
(function () {
  'use strict';

  const GAMES = [
    { id: 'musica', file: 'jogo-musica', global: 'CZJogoMusica', em: '🎵', name: 'Adivinhe a música', sub: 'quem acerta primeiro', ready: true },
    { id: 'stop', file: 'jogo-stop', global: 'CZJogoStop', em: '🛑', name: 'Stop', sub: 'adedonha clássica', ready: true },
    { id: 'bomba', em: '💣', name: 'Bomba de sílabas', sub: 'em breve' },
    { id: 'desenho', file: 'jogo-desenho', global: 'CZJogoDesenho', em: '✏️', name: 'Desenha e adivinha', sub: 'estilo Gartic', ready: true },
    { id: 'uno', file: 'jogo-uno', global: 'CZJogoUno', em: '🃏', name: 'UNO', sub: 'cada um com sua mão', ready: true },
    // solta: joga fora o código quando a partida fecha; analisa: tem ao lado o botão do analisador de partidas
    // junto: outros arquivos de que o jogo precisa, e o nome que cada um deixa na janela
    { id: 'xadrez', file: 'jogo-xadrez', global: 'CZJogoXadrez', em: '♞', name: 'Xadrez', sub: 'contra um amigo ou o computador', ready: true, solta: true, analisa: true, junto: { 'analise/visual.js': 'CZVisual', 'analise/visual.css': '' } },
    // solo: cada um abre e fecha o seu, sem abrir para os outros; só as pontuações passam pela sala
    { id: 'mira', file: 'jogo-mira', global: 'CZJogoMira', em: '🎯', name: 'Mira', sub: 'treino de mira com a sensi do CS', ready: true, solo: true },
  ];

  const CSS = `
  .jg-panel { position: fixed; top: 60px; right: 12px; width: min(360px, calc(100vw - 24px)); max-height: calc(100dvh - 84px); overflow-y: auto; overscroll-behavior: contain; padding: 10px; border-radius: 14px; border: 1px solid #2a2e37; background: #1a1d24; box-shadow: 0 12px 32px rgba(0,0,0,.45); color: #eaeaea; font-size: 13px; animation: jgIn .14s ease-out; }
  .jg-panel[hidden] { display: none; }
  @keyframes jgIn { from { opacity: 0; transform: translateY(-6px); } }
  .jg-head { display: flex; align-items: center; gap: 6px; padding: 0 2px 8px; color: #9aa0a6; }
  .jg-head b { flex: 1; color: #eaeaea; font-size: 14px; font-weight: 600; }
  .jg-head button { background: none; color: #9aa0a6; padding: 2px 6px; font-size: 16px; line-height: 1; }
  .jg-list { display: flex; flex-direction: column; gap: 6px; }
  .jg-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; border-radius: 11px; border: 1px solid #2a2e37; background: #22252d; color: #eaeaea; text-align: left; font-weight: 500; }
  .jg-item:hover:not(:disabled), .jg-item:focus-visible { background: #2a2e38; border-color: #3a4050; outline: none; opacity: 1; }
  .jg-item:disabled { opacity: .45; cursor: default; }
  .jg-item .em { font-size: 24px; width: 30px; text-align: center; }
  .jg-item span { display: flex; flex-direction: column; gap: 1px; }
  .jg-item small { color: #7b818a; font-size: 11px; font-weight: 400; }
  .jg-item.live { border-color: #3ddc97; }
  .jg-lin { display: flex; gap: 6px; } .jg-lin .jg-item { flex: 1; min-width: 0; } .jg-lin .jg-btn { flex: none; padding: 0 12px; border-radius: 11px; font-size: 13px; }
  .jg-an { position: fixed; inset: 0; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); background: #080A0B; animation: jgIn .18s ease-out; }
  .jg-an iframe { display: block; width: 100%; height: 100%; border: 0; }
  .jg-an > div { position: absolute; top: calc(4px + env(safe-area-inset-top)); right: calc(6px + env(safe-area-inset-right)); display: flex; gap: 2px; }
  .jg-an button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border-radius: 50%; background: none; color: #d9e2e5; }
  .jg-an button:hover, .jg-an button:focus-visible { background: #22282b; outline: none; opacity: 1; } .jg-an button.off { color: #ff6b6b; }
  .jg-an svg { width: 21px; height: 21px; stroke-width: 2.2; }
  .jg-win { position: fixed; left: 50%; top: 64px; transform: translateX(-50%); width: min(640px, calc(100vw - 20px)); max-height: calc(100dvh - 160px); display: flex; flex-direction: column; border-radius: 16px; border: 1px solid #2f3540; background: #15181e; box-shadow: 0 18px 48px rgba(0,0,0,.55); color: #eaeaea; font-size: 14px; animation: jgIn .18s ease-out; }
  .jg-win.min { display: none; }
  .jg-win.wide { width: min(980px, calc(100vw - 20px)); max-height: calc(100dvh - 84px); }
  .jg-wh { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #262b34; }
  .jg-wh b { flex: 1; font-size: 15px; }
  .jg-wh small { color: #7b818a; font-weight: 400; font-size: 12px; margin-left: 6px; }
  .jg-wh button { background: none; color: #9aa0a6; padding: 2px 8px; font-size: 18px; line-height: 1; }
  .jg-body { padding: 14px; overflow-y: auto; }
  .jg-pill { position: fixed; top: 64px; left: 50%; transform: translateX(-50%); padding: 7px 14px; border-radius: 999px; border: 1px solid #3ddc97; background: rgba(21,24,30,.96); color: #eaeaea; font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
  .jg-pill[hidden] { display: none; }
  .jg-btn { padding: 9px 14px; border-radius: 10px; background: #3ddc97; color: #06140d; font-size: 14px; font-weight: 700; }
  .jg-btn:disabled { opacity: .4; cursor: default; }
  .jg-btn.ghost { background: #22252d; color: #c9cdd3; border: 1px solid #2a2e37; font-weight: 500; }
  .jg-btn.blue { background: #00BDBD; color: #05080A; }
  .jg-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .jg-muted { color: #8a919b; font-size: 12.5px; }
  .jg-center { text-align: center; }
  .jg-big { font-size: 40px; font-weight: 800; line-height: 1.1; }
  .jg-input { flex: 1; min-width: 0; padding: 10px 12px; border-radius: 10px; border: 1px solid #2a2e37; background: #0f1115; color: #eaeaea; font-size: 15px; }
  .jg-input:focus { outline: none; border-color: #00BDBD; }
  .jg-select { padding: 8px 10px; border-radius: 9px; border: 1px solid #2a2e37; background: #0f1115; color: #eaeaea; font-size: 13px; }
  .jg-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .jg-chip { padding: 6px 10px; border-radius: 999px; border: 1px solid #2a2e37; background: #1d2027; color: #c9cdd3; font-size: 12.5px; font-weight: 500; }
  .jg-chip.on { border-color: #3ddc97; background: rgba(61,220,151,.14); color: #eaeaea; }
  .jg-bar { height: 6px; border-radius: 3px; background: #262b34; overflow: hidden; }
  .jg-bar i { display: block; height: 100%; background: linear-gradient(90deg, #3ddc97, #f5c000); transition: width .25s linear; }
  .jg-score { display: flex; flex-direction: column; gap: 4px; }
  .jg-score div { display: flex; justify-content: space-between; gap: 8px; padding: 6px 10px; border-radius: 9px; background: #1b1f26; }
  .jg-score div.me { outline: 1px solid #00BDBD; }
  .jg-score b { color: #f5c000; }
  .jg-podium { display: flex; justify-content: center; align-items: flex-end; gap: 10px; margin: 8px 0 14px; }
  .jg-podium > div { width: 30%; max-width: 140px; border-radius: 12px 12px 4px 4px; background: #1d2128; padding: 10px 6px; text-align: center; overflow-wrap: anywhere; }
  .jg-podium .p1 { min-height: 120px; border: 1px solid #f5c000; }
  .jg-podium .p2 { min-height: 90px; }
  .jg-podium .p3 { min-height: 70px; }
  .jg-podium .em { font-size: 26px; }
  .jg-feed { display: flex; flex-direction: column; gap: 3px; max-height: 120px; overflow-y: auto; font-size: 13px; }
  @media (max-width: 520px) { .jg-win { top: 56px; max-height: calc(100dvh - 140px); } .jg-big { font-size: 32px; } }
  `;

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function rnd(n) {
    try { const a = new Uint32Array(1); const lim = Math.floor(0x100000000 / n) * n; do { crypto.getRandomValues(a); } while (a[0] >= lim); return a[0] % n; }
    catch (e) { return Math.floor(Math.random() * n); }
  }
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // "Não é?" -> "nao e" (para comparar respostas sem acento, maiúscula ou pontuação)
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  function init(api) {
    const style = el('style'); style.textContent = CSS; document.head.appendChild(style);
    const modules = {};   // jogo -> Promise(módulo)
    let watch = 0, waiting = null;   // waiting: jogo da sala que começou enquanto a pessoa estava na Mira
    let session = null;   // { g, s, master, mod, ctx, win, body, pill, title }
    let analise = null;   // analisador de xadrez aberto por cima da sala: { el, olho, volta }
    const limpa = () => { if (window.czLimpa) setTimeout(window.czLimpa, 400); };   // app de PC: devolve logo a memória do que fechou

    // ---------------- painel (lista de jogos) ----------------
    const panel = el('div', 'jg-panel'); panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Jogos');
    api.layer().appendChild(panel);
    function renderPanel() {
      const h = el('div', 'jg-head'); h.append(el('b', '', '🎮 Jogos'));
      const x = el('button', '', '×'); x.title = 'Fechar'; x.onclick = () => toggle(false); h.append(x);
      const list = el('div', 'jg-list');
      GAMES.forEach((g) => {
        const live = session && session.g === g.id;
        const b = el('button', 'jg-item' + (live ? ' live' : ''));
        const tx = el('span'); tx.append(el('b', '', g.name), el('small', '', live ? 'em andamento · toque para voltar' : g.sub));
        b.append(el('span', 'em', g.em), tx);
        b.disabled = !g.ready;
        b.onclick = () => { toggle(false); if (live) showWin(); else start(g); };
        if (g.analisa) {
          const li = el('div', 'jg-lin'), an = el('button', 'jg-btn ghost', 'Analisar'); an.title = 'Analisar partidas de xadrez, suas ou de outro lugar';
          an.onclick = () => abreAnalise(); li.append(b, an); list.append(li);
        } else list.append(b);
      });
      const hint = el('div', 'jg-muted'); hint.style.marginTop = '8px'; hint.textContent = 'Quem abre o jogo comanda as rodadas. Todo mundo da sala joga junto. No Xadrez, dois jogam e o resto assiste. Na Mira, cada um abre a sua quando quiser.';
      panel.replaceChildren(h, list, hint);
    }
    function place() {
      const r = api.gamesButton().getBoundingClientRect();
      if (!r.width) { panel.style.left = ''; panel.style.right = '12px'; panel.style.top = '60px'; return; }
      const w = panel.offsetWidth;
      panel.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right - w)) + 'px'; panel.style.right = 'auto';
      panel.style.top = Math.round(r.bottom + 8) + 'px';
    }
    function toggle(force) {
      const open = typeof force === 'boolean' ? force : panel.hidden;
      if (open) { api.closeOthers(); renderPanel(); }
      panel.hidden = !open;
      if (open) place();
      const b = api.gamesButton(); b.classList.toggle('active', open); b.setAttribute('aria-expanded', String(open));
    }
    document.addEventListener('pointerdown', (e) => {
      if (!panel.hidden && !panel.contains(e.target) && !api.gamesButton().contains(e.target)) toggle(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });

    // ---------------- janela do jogo ----------------
    function buildWin(title, solo) {
      const win = el('div', 'jg-win' + (solo ? ' wide' : '')); win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', title);
      const head = el('div', 'jg-wh');
      const t = el('b', '', title); const sub = el('small'); t.append(sub);
      const mini = el('button', '', '–'); mini.title = solo ? 'Minimizar (pausa)' : 'Minimizar (o jogo continua)'; mini.onclick = () => minWin();
      const close = el('button', '', '×'); close.title = 'Sair do jogo';
      close.onclick = () => leave();
      head.append(t, mini, close);
      const body = el('div', 'jg-body');
      win.append(head, body);
      const pill = el('button', 'jg-pill'); pill.hidden = true; pill.onclick = () => showWin();
      const antes = analise ? analise.el : null;   // com a análise aberta, o jogo novo espera embaixo dela
      api.layer().insertBefore(win, antes); api.layer().insertBefore(pill, antes);
      return { win, body, sub, pill };
    }
    function minWin() { if (!session) return; if (session.mod.pause) session.mod.pause(session.ctx); session.win.classList.add('min'); session.pill.hidden = false; renderPill(); }
    function showWin() { if (!session) return; session.win.classList.remove('min'); session.pill.hidden = true; }
    function renderPill() { if (session) session.pill.textContent = '🎮 ' + session.title + (session.status ? ' · ' + session.status : '') + ' — abrir'; }
    function closeSession(msg) {
      if (!session) return;
      const s = session; session = null;
      clearInterval(watch);
      try { if (s.mod && s.mod.destroy) s.mod.destroy(s.ctx); } catch (e) {}
      s.win.remove(); s.pill.remove();
      const g = GAMES.find((x) => x.id === s.g); if (g.solo || g.solta) unload(g);
      limpa();
      api.duckMusic(false);
      if (msg) api.toast(msg);
    }
    function leave() {
      if (!session) return;
      if (session.solo) { closeSession(); if (waiting) { api.send({ k: 'g', g: waiting.g, s: waiting.s, a: 'need', d: {} }); waiting = null; } return; }
      if (session.master === api.myId()) {
        if (!confirm('Encerrar o jogo para todo mundo?')) return;
        send(session, 'end', {});
        closeSession('Jogo encerrado');
      } else {
        // convidado: só esconde; dá para voltar pelo botão Jogos enquanto o jogo existir
        minWin();
        api.toast('O jogo continua. Volte pelo botão 🎮 Jogos.');
      }
    }

    // ---------------- analisador de xadrez ----------------
    // É uma página à parte (pasta analise/), aberta por cima da sala só neste aparelho. Fechou, ela e o Stockfish saem da memória.
    // p: { pgn, eu } da partida que acabou de terminar (eu: 1 brancas, -1 pretas, 0 assistindo); sem p, abre nas partidas guardadas
    function abreAnalise(p) {
      if (analise) return;
      if (session && session.mod.jogando && session.mod.jogando(session.ctx)) { api.toast('Termine a sua partida de xadrez primeiro.'); return; }
      if (window.czLimpa) window.czLimpa();   // abre espaço: analisando, o Stockfish usa uns 65 MB
      const volta = document.activeElement; toggle(false); api.closeOthers();
      const cx = el('div', 'jg-an'), pg = el('iframe'), bts = el('div'), mic = el('button'), x = el('button'), dono = document.getElementById('micBtn');
      cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-label', 'Análise de xadrez'); mic.type = x.type = 'button';
      pg.setAttribute('aria-label', 'Análise de xadrez'); pg.src = 'analise/index.html' + (p ? '#importa=' + encodeURIComponent(p.pgn) + '&eu=' + (p.eu || 0) : '');
      pg.onload = () => {
        try {
          const w = pg.contentWindow; w.focus();
          w.addEventListener('keydown', (e) => {   // o que o analisador não usa volta para a sala: mutar e os sons continuam no teclado
            if (e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || /^(Arrow|Page|Home|End|Tab|Enter|Escape| )/.test(e.key)) return;
            document.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, code: e.code, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, metaKey: e.metaKey, repeat: e.repeat }));
          });
        } catch (e) {}
      };
      const copia = () => { mic.innerHTML = dono.querySelector('svg').outerHTML; mic.title = dono.title; mic.className = dono.classList.contains('off') ? 'off' : ''; mic.setAttribute('aria-label', mic.className ? 'Ligar o microfone' : 'Mutar o microfone'); };
      const olho = new MutationObserver(copia); olho.observe(dono, { attributes: true, childList: true, subtree: true }); copia(); mic.onclick = () => dono.click();
      x.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>'; x.title = 'Fechar a análise'; x.setAttribute('aria-label', x.title); x.onclick = fechaAnalise;
      bts.append(mic, x); cx.append(pg, bts); analise = { el: cx, olho, volta }; api.layer().append(cx);
    }
    function fechaAnalise() {
      if (!analise) return;
      const a = analise; analise = null; a.olho.disconnect(); a.el.remove();
      if (a.volta && a.volta.isConnected) a.volta.focus({ preventScroll: true });
      if (session && session.mod.volta) session.mod.volta(session.ctx);   // a skin pode ter mudado lá dentro
      limpa();
    }

    // ---------------- mensagens ----------------
    function send(ss, a, d) { api.send({ k: 'g', g: ss.g, s: ss.s, a, d: d || {} }); }

    function loadGame(g) {
      if (!modules[g.id]) {
        g.tags = [];
        const traz = (u) => new Promise((ok, fail) => {
          const css = u.endsWith('.css'), t = document.createElement(css ? 'link' : 'script');
          if (css) { t.rel = 'stylesheet'; t.href = u + '?v=' + api.ver; } else t.src = u + '?v=' + api.ver;
          t.onload = ok; t.onerror = fail; g.tags.push(t); document.head.appendChild(t);
        });
        modules[g.id] = Promise.all(Object.keys(g.junto || {}).concat('extras/' + g.file + '.js').map(traz))
          .then(() => window[g.global] || Promise.reject(new Error(g.file))).catch((e) => { unload(g); throw e; });
      }
      return modules[g.id];
    }

    // joga fora o código do jogo: depois de fechar não sobra nada dele na memória
    function unload(g) { delete modules[g.id]; Object.values(g.junto || {}).concat(g.global).forEach((n) => { delete window[n]; }); (g.tags || []).forEach((t) => t.remove()); g.tags = []; }

    async function openSession(g, sid, master) {
      let mod;
      for (;;) {
        mod = await loadGame(g);
        if (!session) break;
        if (session.s === sid) return session;
        closeSession();   // fechar pode ter jogado fora o código deste mesmo jogo: carrega de novo
      }
      const w = buildWin(g.em + ' ' + g.name, g.solo);
      const me = api.myId();
      const ss = { g: g.id, s: sid, master, mod, win: w.win, body: w.body, pill: w.pill, title: g.name, status: '', solo: !!g.solo };
      const ctx = {
        api, el, rnd, shuffle, norm,
        body: w.body,
        me, master, isMaster: master === me,
        nameOf: (id) => (id === me ? 'Você' : api.nameOf(id)),
        rawName: (id) => (id === me ? api.myName() : api.nameOf(id)),
        people: () => api.people().map((p) => p.id),
        // ação para o mestre (o mestre trata a própria ação na hora)
        toMaster: (a, d) => { if (ss.master === me) ss.mod.onMsg(ctx, me, a, d || {}); else send(ss, a, d); },
        // aviso do mestre para todos (inclusive ele mesmo)
        broadcast: (a, d) => { send(ss, a, d); ss.mod.onMsg(ctx, me, a, d || {}); },
        broadcastOnly: (a, d) => send(ss, a, d),
        analisa: abreAnalise,
        chama: (t) => { if (analise) api.toast(t); },   // só para quem está com a análise por cima do jogo
        setStatus: (t) => { ss.status = t || ''; w.sub.textContent = t ? '· ' + t : ''; renderPill(); },
        end: (msg) => { if (ss.master === me) send(ss, 'end', {}); closeSession(msg); },
      };
      ss.ctx = ctx;
      session = ss;
      mod.start(ctx);
      watch = setInterval(checkMaster, 3000);
      return ss;
    }

    function start(g) {
      if (session && session.solo && session.g !== g.id) closeSession();
      if (session) { api.toast('Já tem um jogo rolando. Termine ele primeiro.'); showWin(); return; }
      const sid = Date.now().toString(36) + rnd(1e6).toString(36);
      if (!g.solo) send({ g: g.id, s: sid }, 'open', {});
      openSession(g, g.solo ? 'solo' : sid, api.myId()).catch(() => api.toast('Não deu para carregar o jogo. Confira a internet.'));
    }

    const asking = {};
    function receive(from, m) {
      if (typeof m.g !== 'string' || typeof m.s !== 'string' || typeof m.a !== 'string') return;
      const g = GAMES.find((x) => x.id === m.g && x.ready);
      if (!g) return;
      const d = (m.d && typeof m.d === 'object') ? m.d : {};
      if (g.solo) { if (session && session.g === g.id) session.mod.onMsg(session.ctx, from, m.a, d); return; }
      if (m.a === 'open') {
        if (session && session.s === m.s) return;
        if (session && session.solo) { if (!waiting || waiting.s !== m.s) api.toast('🎮 ' + api.nameOf(from) + ' abriu ' + g.name + '. Feche a Mira para entrar.'); waiting = { g: m.g, s: m.s }; return; }
        if (session && session.master === api.myId()) return;   // eu já comando outro jogo
        openSession(g, m.s, from).then(() => { api.toast('🎮 ' + api.nameOf(from) + ' abriu ' + g.name); }).catch(() => {});
        return;
      }
      if (waiting && waiting.s === m.s && m.a === 'end') waiting = null;
      if (session && session.solo) return;
      if (!session || session.s !== m.s) {
        // cheguei no meio de um jogo: peço para o mestre me mandar o estado
        if (m.a !== 'need' && m.a !== 'end' && !asking[m.s]) { asking[m.s] = 1; api.send({ k: 'g', g: m.g, s: m.s, a: 'need', d: {} }); }
        return;
      }
      if (m.a === 'end') { if (from === session.master) closeSession('O jogo terminou'); return; }
      if (m.a === 'need') {
        if (session.master === api.myId()) { send(session, 'open', {}); setTimeout(() => { if (session && session.mod.resync) session.mod.resync(session.ctx); }, 600); }
        return;
      }
      session.mod.onMsg(session.ctx, from, m.a, d);
    }

    // mestre saiu da sala: o jogo acaba
    function checkMaster() {
      if (session && session.master !== api.myId() && !api.people().some((p) => p.id === session.master)) closeSession('Quem comandava o jogo saiu da sala');
    }

    return { toggle, receive };
  }

  window.CZJogos = { init };
})();
