// Importar playlist (Spotify, links do YouTube ou "Artista - Música") para a fila da música da sala.
// Só é baixado quando alguém clica em "Importar" no painel da música (fim do app/6-musica.js). Usa as funções globais de lá.
(function () {
  'use strict';

  // O Spotify não deixa ler playlist de outra pessoa pela API, então lemos a página pública de "incorporar" (embed).
  const CORS_PROXIES = [
    (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
    (u) => 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(u),
  ];
  async function fetchText(url, valid, ms) {
    ms = ms || 9000;
    const ok = (t) => typeof t === 'string' && t.length > 200 && valid(t);
    const tries = [];
    const Http = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
    if (Http) tries.push(async () => { const r = await Http.get({ url, readTimeout: ms, connectTimeout: ms }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return typeof r.data === 'string' ? r.data : JSON.stringify(r.data); });
    const plain = async (u) => { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms); try { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(t); } };
    tries.push(() => plain(url));
    CORS_PROXIES.forEach((mk) => tries.push(() => plain(mk(url))));
    for (const t of tries) { try { const x = await t(); if (ok(x)) return x; } catch (e) {} }
    return null;
  }
  // procura músicas dentro do JSON da página (o formato exato muda, então a busca é genérica)
  function spotifyExtract(html) {
    let data = null;
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (m) { try { data = JSON.parse(m[1]); } catch (e) {} }
    if (!data) {
      const r = html.match(/<script id="resource"[^>]*>([\s\S]*?)<\/script>/);
      if (r) { const raw = r[1].trim(); try { data = JSON.parse(raw); } catch (e) { try { data = JSON.parse(decodeURIComponent(escape(atob(raw)))); } catch (e2) {} } }
    }
    const out = [], seen = new Set();
    const walk = (o, d) => {
      if (!o || typeof o !== 'object' || d > 30) return;
      if (Array.isArray(o)) { o.forEach((x) => walk(x, d + 1)); return; }
      const uri = typeof o.uri === 'string' ? o.uri : '';
      if (/^spotify:track:/.test(uri) || o.type === 'track') {
        const title = o.title || o.name;
        const artist = typeof o.subtitle === 'string' ? o.subtitle : (Array.isArray(o.artists) ? o.artists.map((a) => a && a.name).filter(Boolean).join(', ') : '');
        if (typeof title === 'string' && title) {
          const key = uri || title + '|' + artist;
          if (!seen.has(key)) { seen.add(key); out.push({ title: title.trim(), artist: String(artist).replace(/ /g, ' ').trim() }); }
          return;
        }
      }
      for (const k in o) walk(o[k], d + 1);
    };
    if (data) walk(data, 0);
    if (!out.length) {   // plano B: título da página de uma faixa ("Música - song and lyrics by Artista | Spotify")
      const t = html.match(/<title>([^<]*)<\/title>/i);
      const mm = t && decodeEntities(t[1]).match(/^(.+?)\s*[-–]\s*(?:song|canção|música)[^|]*?\bby\s+(.+?)\s*\|\s*Spotify/i);
      if (mm) out.push({ title: mm[1].trim(), artist: mm[2].trim() });
    }
    return out;
  }
  function parseImportText(text) {
    const items = [];   // {kind:'yt'|'list'|'track'|'query', ...}
    for (let line of String(text || '').split(/\r?\n/)) {
      line = line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '');
      if (!line) continue;
      const parts = line.match(/https?:\/\/\S+/g);
      if (!parts) { items.push({ kind: 'query', q: line.slice(0, 120) }); continue; }
      for (const u of parts) {
        const sp = u.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/|user\/[^\/]+\/)?(playlist|album|track)\/([A-Za-z0-9]+)/);
        if (sp) { items.push({ kind: sp[1] === 'track' ? 'track' : 'list', type: sp[1], id: sp[2] }); continue; }
        if (parseYouTubeId(u)) { items.push({ kind: 'yt', id: parseYouTubeId(u) }); continue; }
        items.push({ kind: 'bad', u });
      }
    }
    return items;
  }
  async function spotifyTracks(it) {
    const html = await fetchText('https://open.spotify.com/embed/' + it.type + '/' + it.id, (t) => spotifyExtract(t).length > 0);
    return html ? spotifyExtract(html) : null;   // null = não consegui abrir a página
  }
  async function runImport(text, say, run) {   // run.stop: clicou em Parar
    const items = parseImportText(text);
    if (!items.length) { say('Cole um link de playlist, links de músicas ou uma lista "Artista - Música".'); return; }
    const jobs = [], problems = [];
    for (const it of items) {
      if (run.stop) break;
      if (it.kind === 'bad') { problems.push('link não suportado: ' + it.u.slice(0, 40)); continue; }
      if (it.kind === 'query' || it.kind === 'yt') { jobs.push(it); continue; }
      say('Lendo ' + (it.type === 'track' ? 'a música' : 'a lista') + ' do Spotify…');
      const tr = await spotifyTracks(it);
      if (tr === null) { problems.push('não consegui ler o link do Spotify (confira se a playlist é pública; no site isso às vezes falha, no app de PC é mais certo)'); continue; }
      tr.forEach((t) => jobs.push({ kind: 'query', q: (t.artist ? t.artist + ' - ' : '') + t.title }));
    }
    const room = Math.max(0, MUSIC_MAX_QUEUE - music.queue.length);
    const cut = jobs.length > room;
    if (cut) jobs.length = room;
    if (!jobs.length) { say(problems.length ? 'Nada para adicionar: ' + problems.join('; ') + '.' : (room ? 'Nada para adicionar.' : 'A fila está cheia (máx. ' + MUSIC_MAX_QUEUE + ').')); return; }
    ensureYT();
    const total = jobs.length, notFound = [];
    let added = 0, down = 0, done = 0;
    const WINDOW = 3;
    const tasks = [];
    const start = (i) => { if (i < total && !tasks[i]) tasks[i] = jobs[i].kind === 'yt' ? Promise.resolve({ id: jobs[i].id, title: '' }) : findPlayable(jobs[i].q, 3).catch(() => null); };
    for (let i = 0; i < Math.min(WINDOW, total); i++) start(i);
    for (let i = 0; i < total && !run.stop; i++) {
      start(i + WINDOW - 1);
      const r = await tasks[i];
      done++;
      if (r === null) { notFound.push(jobs[i].q); if (++down >= 3) { problems.push('a busca de músicas saiu do ar'); break; } }
      else down = 0;
      if (r) {
        let title = r.title;
        if (jobs[i].kind === 'yt') { const info = await fetchVideoInfo(r.id); if (info.blocked) { notFound.push('um vídeo que não toca fora do YouTube'); continue; } title = info.title; }
        musicCommand({ cmd: 'add', id: r.id, title, quiet: true });
        added++;
        await new Promise((ok) => setTimeout(ok, 250));
      } else if (r === undefined) notFound.push(jobs[i].q);
      say('Procurando ' + done + '/' + total + ' · ' + added + ' na fila');
    }
    let msg = (run.stop ? 'Parado. ' : 'Pronto. ') + added + ' de ' + total + ' músicas entraram na fila.';
    if (cut) msg += ' O resto ficou de fora: a fila aceita até ' + MUSIC_MAX_QUEUE + '.';
    if (notFound.length) msg += ' Não achei: ' + notFound.slice(0, 4).join(', ') + (notFound.length > 4 ? ' e mais ' + (notFound.length - 4) : '') + '.';
    if (problems.length) msg += ' Aviso: ' + problems.join('; ') + '.';
    say(msg);
    if (added) toast('🎵 ' + added + ' músicas adicionadas');
  }

  async function go() {
    const st = $('musicImportStatus'), btn = $('musicImportGo'), stop = $('musicImportStop'), run = {}, say = (t) => { st.textContent = t; };
    if (btn.disabled) return;
    btn.disabled = true; stop.hidden = false;
    stop.onclick = () => { run.stop = true; };
    try { await runImport($('musicImportText').value, say, run); } catch (e) { say('Deu erro na importação. Tente de novo.'); }
    btn.disabled = false; stop.hidden = true;
  }

  window.CZImporta = { init: () => go };
})();
