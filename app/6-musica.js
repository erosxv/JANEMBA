// CallZinha — música compartilhada (YouTube). Os arquivos de app/ rodam em ordem (1 → 7) e dividem as mesmas variáveis globais.
// ================= música compartilhada (YouTube, sem chave de API) =================
// Cada pessoa toca o vídeo no próprio navegador pelo player oficial do YouTube; a chamada só
// sincroniza a fila e o relógio. O anfitrião é a referência: aplica os comandos e repassa o estado.
// Todos guardam o estado, então se o anfitrião sair, o novo anfitrião continua de onde parou.
const MUSIC_MAX_QUEUE = 100;
const MUSIC_DRIFT = 1.5;          // segundos de diferença tolerados antes de reposicionar
let music = { queue: [], cur: -1, playing: false, pos: 0, at: Date.now(), wait: '' };   // wait: esperando o vídeo abrir para todos (o nome desta espera; '' = não)
let ytPlayer = null, ytReady = false, ytLoading = null, ytLoadedId = '', ytCued = false;   // ytCued: só foi preparado, com a sala pausada
let musicDuration = 0, musicStuck = 0, musicSeeking = false;   // musicStuck: desde quando o vídeo não toca (0 = tocando)

function musicNow() { return music.playing && !music.wait ? music.pos + (Date.now() - music.at) / 1000 : music.pos; }
function musicTrack() { return music.queue[music.cur] || null; }
function musicName() { const t = musicTrack(); return t ? t.title || t.id : ''; }
function cleanTitle(t) { return String(t == null ? '' : t).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120); }
function fmtTime(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

function parseYouTubeId(text) {
  const s = String(text || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u; try { u = new URL(s); } catch (e) { return ''; }
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (/(^|\.)youtube(-nocookie)?\.com$/.test(host)) {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/) || [])[2] || '';
  }
  id = id.split(/[/?#&]/)[0];
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
}

// Título pelo oEmbed público do YouTube (sem chave). 401/403 = o dono não permite tocar fora do YouTube.
async function fetchVideoInfo(id) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 2500);
  try {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { signal: ctl.signal });
    if (r.status === 401 || r.status === 403) return { blocked: true };
    if (r.ok) { const d = await r.json(); return { title: cleanTitle(d.title) }; }
  } catch (e) {}
  finally { clearTimeout(timer); }
  return { title: '' };
}

// ---- jukebox: achar a música pelo nome ----
// Se houver chave, começa pela busca oficial do YouTube (chave travada para o site do CallZinha; ~100 buscas por dia de graça).
// Senão, pergunta a serviços públicos que buscam no YouTube (Piped/Invidious) e que às vezes ficam fora do ar.
// Por isso eles disputam: se o primeiro demora ou falha, o próximo também entra, e vale quem achar antes.
const YT_KEY = '';
// Só servem os que deixam outros sites lerem a resposta (CORS). Se TODOS falharem com frequência, o plano B é um
// servidor de busca próprio no Cloudflare Workers (grátis, sem cartão).
const MIRRORS = [
  { kind: 'piped', base: 'https://api.piped.private.coffee' },
  { kind: 'piped', base: 'https://pipedapi.ducks.party' },
  { kind: 'inv', base: 'https://yt.chocolatemoo53.com' },
];
const MIRROR_KEY = 'callzinha.mirror';
const SEARCH_NEXT = 800, SEARCH_MAX = 5000;   // ms sem resposta: pergunta também ao próximo / desiste deste
function decodeEntities(t) { const d = document.createElement('textarea'); d.innerHTML = String(t || ''); return d.value; }
async function searchIn(src, q, n, signal) {
  const text = encodeURIComponent(q);
  const get = async (url) => { const r = await fetch(url, { signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  if (src.kind === 'key') {
    const d = await get('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoCategoryId=10&maxResults=' + n + '&q=' + text + '&key=' + YT_KEY);
    return (d.items || []).map((it) => ({ id: it.id && it.id.videoId, title: cleanTitle(decodeEntities(it.snippet && it.snippet.title)), by: cleanTitle(decodeEntities(it.snippet && it.snippet.channelTitle)), ok: true }));
  }
  if (src.kind === 'piped') {
    const d = await get(src.base + '/search?filter=music_songs&q=' + text);
    return (d.items || []).filter((it) => it.type === 'stream').slice(0, n).map((it) => ({ id: parseYouTubeId('https://www.youtube.com' + it.url), title: cleanTitle(it.title), by: cleanTitle(it.uploaderName) }));
  }
  if (src.kind === 'list') {   // nenhum dos de cima respondeu: a lista oficial do Invidious diz quais outros estão de pé
    const d = await get('https://api.invidious.io/instances.json');
    return Promise.any(d.map((it) => it[1]).filter((s) => s.api && s.cors && /^https:/.test(s.uri) && !MIRRORS.some((m) => m.base === s.uri)).map((s) => searchIn({ base: s.uri }, q, n, signal)));
  }
  const d = await get(src.base + '/api/v1/search?type=video&q=' + text);
  return (Array.isArray(d) ? d : []).filter((it) => it.type === 'video').slice(0, n).map((it) => ({ id: it.videoId, title: cleanTitle(it.title), by: cleanTitle(it.author) }));
}
// null = nenhuma busca respondeu; [] = buscou e não achou
function searchMusic(q, n) {
  n = n || 5;
  let last = ''; try { last = localStorage.getItem(MIRROR_KEY) || ''; } catch (e) {}
  // O Piped acha a música em si e o Invidious acha vídeos (ao vivo, letra…): os de vídeo ficam para depois. Em cada tipo, começa pelo que respondeu da última vez.
  const rank = (m) => (m.kind === 'piped' ? 2 : 0) + (m.base === last), todo = MIRRORS.slice().sort((a, b) => rank(b) - rank(a));
  if (YT_KEY) todo.unshift({ kind: 'key' });
  todo.push({ kind: 'list' });
  return new Promise((done) => {
    const open = new Set();
    let timer = 0, empty = false;
    const end = (r) => { clearTimeout(timer); todo.length = 0; open.forEach((c) => c.abort()); done(r); };
    const next = () => {
      clearTimeout(timer);
      const src = todo.shift();
      if (!src || (empty && src.kind === 'list')) { if (!open.size) end(empty ? [] : null); return; }
      const ctl = new AbortController(), limit = setTimeout(() => ctl.abort(), SEARCH_MAX);
      open.add(ctl);
      timer = setTimeout(next, SEARCH_NEXT);
      searchIn(src, q, n, ctl.signal).then((r) => {
        r = r.filter((x) => /^[\w-]{11}$/.test(x.id || ''));
        if (!r.length) { empty = true; return; }
        if (src.base) try { localStorage.setItem(MIRROR_KEY, src.base); } catch (e) {}
        end(r);
      }).catch(() => {}).then(() => { clearTimeout(limit); open.delete(ctl); next(); });
    };
    next();
  });
}
// Link do Spotify colado na busca ou no /play: abre a importação e começa sozinha (procurar o link como nome não acha nada)
const isSpotifyLink = (q) => /open\.spotify\.com\/|spotify\.link\//i.test(q);
function importFromLink(link) {
  if ($('musicImportGo').disabled) { toast('Já tem uma importação em andamento.'); return false; }
  toggleMusicPanel(true);
  $('musicImport').hidden = false;
  $('musicImportText').value = link;
  $('musicImportGo').click();
  return true;
}
// 1º resultado que pode tocar fora do YouTube; null = busca fora do ar; undefined = não achou
async function findPlayable(q, n) {
  const res = await searchMusic(q, n);
  if (res === null) return null;
  for (const r of res) {
    const info = r.ok ? r : await fetchVideoInfo(r.id);
    if (!info.blocked) return { id: r.id, title: r.title || info.title };
  }
  return undefined;
}
function addMusic(id, title) {
  musicCommand({ cmd: 'add', id, title });
  toast('🎵 Adicionada: ' + (title || id));
  return true;
}
async function queueSearch(q) {
  if (isSpotifyLink(q)) return importFromLink(q);
  const id = parseYouTubeId(q);
  ensureYT();
  if (id) {
    const info = await fetchVideoInfo(id);
    if (!info.blocked) return addMusic(id, info.title);
    toast('Esse vídeo não permite tocar fora do YouTube. Tente outro upload da mesma música.');
    return false;
  }
  toast('🔎 Procurando "' + q + '"…');
  const r = await findPlayable(q, 5);
  if (r) return addMusic(r.id, r.title);
  toast(r === null ? 'A busca de músicas está fora do ar agora. Cole o link do YouTube.' : 'Não achei "' + q + '". Tente com o nome do artista também.');
  return false;
}
async function addResult(r) {
  ensureYT();
  const info = r.ok ? r : await fetchVideoInfo(r.id);
  if (info.blocked) { toast('Essa não pode tocar fora do YouTube. Escolha outra da lista.'); return; }
  addMusic(r.id, r.title || info.title);
  $('musicResults').hidden = true;
}

// ---- comandos: convidado pede ao anfitrião; o anfitrião aplica e manda o estado novo para todos ----
function musicCommand(cmd) {
  if (!peer) return;
  if (isHost) applyMusicCommand(cmd, peer.id);
  else safeSend(conns[hostId()], Object.assign({ type: 'music-cmd' }, cmd));
}

// ---- música nova: o relógio só anda (music.wait vazio) quando o vídeo abriu para todo mundo, senão o começo se perde ----
// Nos apps o YouTube segura cada vídeo de 5 a 10 s, um tempo diferente em cada aparelho; no site ele abre logo (se demora, é anúncio).
// Cada um pede ao anfitrião o tempo que precisa. Quem não abriu da última vez e celular com a tela apagada quase não seguram os outros.
// Nada disso roda de segundo em segundo: quem faz andar são os avisos (abriu, saiu da sala, acabou o prazo) e, por garantia, uma conferência a cada 5 s.
const musicLate = new Map();   // anfitrião: quem ainda está abrindo -> até quando esperar
let musicHeld = '', musicSlow = false;   // a espera em que o meu vídeo já abriu (e está parado no começo) / não abri a tempo da última vez
function musicPatience() { return musicSlow || (IS_PHONE && document.hidden) ? 1000 : IN_APP ? 15000 : 5000; }
function musicWait(ms) { musicCommand({ cmd: 'wait', n: music.wait, ms: '' + ms }); }   // 0 = já abriu, ou não vai abrir
function musicLateBy(id, ms) { musicLate.set(id, Date.now() + ms); if (ms) setTimeout(musicGo, ms); }
function musicGo() {
  const on = (c) => c && c.open;
  musicLate.forEach((until, id) => { if (Date.now() + 50 > until || (id !== peer.id && !on(hostConns[id]))) musicLate.delete(id); });   // demorou demais ou saiu
  if (!music.wait || musicLate.size || !(isHost || (musicHeld && !on(conns[hostId()])))) return;   // o anfitrião saiu no meio da espera: quem já abriu começa sozinho
  musicSlow = music.playing && musicHeld !== music.wait;
  music.wait = ''; music.at = Date.now();
  broadcastMusic();
  renderMusic();
  syncPlayer();
}

function applyMusicCommand(cmd, by) {
  const q = music.queue;
  if (cmd.cmd === 'wait') {
    if (music.wait && cmd.n === music.wait) { musicLateBy(by, Math.min(15000, Number(cmd.ms) || 0)); musicGo(); applyMusicVolume(); }
    return;
  }
  const now = musicNow(), at = Number.isInteger(cmd.index) && q[cmd.index] ? cmd.index : -1;
  music.pos = now; music.at = Date.now();
  const hold = () => { music.wait = music.playing ? '' + Date.now() : ''; musicLate.clear(); musicLateBy(peer.id, musicPatience()); };
  const go = (i) => { music.cur = Math.max(0, Math.min(q.length, i)); music.pos = 0; music.playing = !!musicTrack(); hold(); };
  const who = by === peer.id ? myName : nameOf(by);
  switch (cmd.cmd) {
    case 'add': {
      const id = parseYouTubeId(cmd.id);
      if (!id || q.length >= MUSIC_MAX_QUEUE) return;
      const idle = !musicTrack();
      const title = cleanTitle(cmd.title) || id;
      q.push({ id, title, by: who });
      if (idle) go(q.length - 1);
      if (by !== peer.id && !cmd.quiet) notify('🎵 ' + who + ' adicionou ' + title);
      break;
    }
    case 'play': if (musicTrack() && !music.playing) { music.playing = true; if (!now) hold(); } break;
    case 'pause': music.playing = false; break;
    case 'seek': if (musicTrack()) music.pos = Math.max(0, Number(cmd.pos) || 0); break;
    case 'next': go(music.cur + 1); break;
    case 'prev': if (now > 5) music.pos = 0; else go(music.cur - 1); break;
    case 'jump': if (at >= 0) go(at); break;
    case 'remove': {
      if (at < 0) return;
      q.splice(at, 1);
      if (at < music.cur) music.cur--;
      else if (at === music.cur) { const was = music.playing; go(music.cur); music.playing = music.playing && was; }
      break;
    }
    default: return;
  }
  broadcastMusic();
  musicChanged();
}
function musicChanged() {
  renderMusic();
  if (musicTrack()) ensureYT().then(syncPlayer); else syncPlayer();   // fila vazia ou no fim: para o que estiver tocando (o player é desmontado em 1 minuto)
}

function musicPayload() {
  return { type: 'music', queue: music.queue, cur: music.cur, playing: music.playing, pos: musicNow(), wait: music.wait };
}
function broadcastMusic(m = musicPayload()) { if (isHost) for (const id in hostConns) safeSend(hostConns[id], m); }

function receiveMusic(msg) {
  const before = new Set(music.queue.map(t => t.id + '|' + t.by));
  const q = (Array.isArray(msg.queue) ? msg.queue : []).slice(0, MUSIC_MAX_QUEUE).map(t => ({
    id: parseYouTubeId(t && t.id), title: cleanTitle(t && t.title), by: cleanName(t && t.by)
  }));
  if (q.some(t => !t.id)) return;
  const cur = Number.isInteger(msg.cur) ? Math.max(-1, Math.min(q.length, msg.cur)) : -1, last = music.wait;
  music = { queue: q, cur, playing: !!msg.playing && !!q[cur], pos: Math.max(0, Number(msg.pos) || 0), at: Date.now(), wait: String(msg.wait || '') };
  if (music.wait && music.wait !== last) musicWait(musicPatience());
  if (last && !music.wait && music.playing) musicSlow = musicHeld !== last;   // começou: eu já tinha aberto?
  if (before.size) {
    const novas = q.filter(t => !before.has(t.id + '|' + t.by) && t.by !== myName);
    if (novas.length > 2) notify('🎵 ' + novas[0].by + ' adicionou ' + novas.length + ' músicas');
    else novas.forEach(t => notify('🎵 ' + t.by + ' adicionou ' + (t.title || t.id)));
  }
  musicChanged();
}

// ---- player do YouTube (carregado só quando alguém usa a música) ----
// O player é uma página inteira escondida (~50-100 MB): só existe enquanto há música na fila.
let ytApi = null, ytIdleTimer = null;
function loadYTApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApi) return ytApi;
  ytApi = new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = resolve;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { ytApi = null; ytLoading = null; musicWait(0); toast('Não consegui carregar o player do YouTube.'); };
    document.head.appendChild(s);
  });
  return ytApi;
}
function ensureYT() {
  if (ytReady) return Promise.resolve();
  if (ytLoading) return ytLoading;
  ytLoading = loadYTApi().then(() => new Promise((resolve) => {
    let el = $('musicPlayer');
    if (!el) { el = document.createElement('div'); el.id = 'musicPlayer'; $('musicVideo').insertBefore(el, $('musicStageClose')); }
    ytPlayer = new YT.Player(el, {
      width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, controls: 0, disablekb: 1, origin: location.origin },
      events: {
        onReady: () => { ytReady = true; applyMusicVolume(); resolve(); syncPlayer(); renderMusic(); },
        onStateChange: (e) => { if ([0, 1, 5].includes(e.data)) onYTState(e.data); },   // os outros avisos não mudam nada na tela
        onAutoplayBlocked: () => { $('musicUnlock').style.display = ''; musicWait(0); },   // o navegador só deixa tocar depois de um clique
        onError: onYTError
      }
    });
  }));
  return ytLoading;
}
// Fila acabou (ou foi limpa) e ninguém pôs outra música em 1 minuto: desmonta o player e devolve a memória
function scheduleYTIdle() {
  const idle = () => ytPlayer && !musicTrack() && !document.body.classList.contains('yt-stage');
  if (!idle()) { clearTimeout(ytIdleTimer); ytIdleTimer = null; return; }
  if (ytIdleTimer) return;
  ytIdleTimer = setTimeout(() => {
    ytIdleTimer = null;
    if (!idle() || !ytReady) return;
    try { ytPlayer.destroy(); } catch (e) {}
    ytPlayer = null; ytReady = false; ytLoading = null; ytLoadedId = ''; musicDuration = 0;
  }, 60000);
}

// Vídeo escondido (painel fechado, sem palco e sem janela flutuante; no jogo da música, sempre): pede ao player a qualidade mínima.
// O som não muda e o player gasta ~20 MB a menos. Só tem efeito nos apps (o yt-noads.js roda dentro do player).
function askYTQuality(player, q) {
  try { const f = player.getIframe(); f.contentWindow.postMessage({ cz: 'quality', q }, new URL(f.src).origin); } catch (e) {}
}
function musicShown() { return !$('musicPanel').classList.contains('closed') || !!musicPip; }
function updateYTQuality() {
  if (ytReady && ytPlayer) askYTQuality(ytPlayer, musicShown() || document.body.classList.contains('yt-stage') ? 'auto' : 'tiny');
}

let musicDucked = false;   // um jogo (ex.: Adivinhe a música) pediu silêncio na música da sala
// Quem ainda vai ter de parar no começo e esperar alguém abre o vídeo mudo, para não escapar um pedacinho do som
function applyMusicVolume() {
  const mute = musicDucked || (music.wait && (!isHost || musicLate.size > musicLate.has(peer.id)));
  if (ytReady) ytPlayer.setVolume(mute ? 0 : Math.max(0, Math.min(100, Number(prefs.musicVol) || 0)));
}

let musicVisualId = '';
function renderMusicVideo() {
  const t = musicTrack(), empty = $('musicEmpty'), cover = $('musicLoading');
  empty.style.display = t ? 'none' : '';
  if (!t || (ytLoadedId && ytLoadedId !== t.id)) musicVisualId = '';
  const waiting = !!t && (ytLoadedId !== t.id || musicVisualId !== t.id);
  cover.hidden = !waiting;
  if (waiting) {
    cover.style.backgroundImage = 'linear-gradient(180deg,rgba(8,10,14,.18),rgba(8,10,14,.82)),url("https://i.ytimg.com/vi/' + t.id + '/hqdefault.jpg")';
    $('musicLoadingText').textContent = music.playing ? 'Preparando a música…' : 'Pronta para tocar';
    $('musicLoadingText').classList.toggle('loading', !!music.playing);
  }
}

// Estados do player: 0 acabou, 1 tocando, 2 pausado, 3 carregando, 5 pronto para tocar
function onYTState(st) {
  if (st) { musicDuration = ytPlayer.getDuration() || musicDuration; updateYTQuality(); } else hostCheckEnd(true);
  if (st === 5 && music.playing && $('musicUnlock').style.display) syncPlayer();   // o preparo terminou depois do play e parou tudo: play de novo
  if (st === 1) {
    if (music.wait || !music.playing) syncPlayer();
    musicStuck = 0; musicSlow = false; $('musicUnlock').style.display = 'none';
    if (!music.wait) musicVisualId = ytLoadedId;
  }
  renderMusicVideo();
  renderMusicTime();
}

function onYTError() {
  const name = '"' + (musicName() || 'o vídeo') + '"';
  if (isHost) { toast('Não dá para tocar ' + name + ' aqui, pulando.'); applyMusicCommand({ cmd: 'next' }, peer.id); }
  else { toast('Não consegui tocar ' + name + ' no seu navegador.'); musicWait(0); }
}

// Só o anfitrião avança a fila quando a música acaba (pelo player ou pelo relógio, se o player dele estiver travado)
function hostCheckEnd(fromPlayer) {
  const t = musicTrack();
  if (!isHost || !music.playing || !t || ytLoadedId !== t.id) return;
  musicDuration = musicDuration || (ytReady && ytPlayer.getDuration()) || 0;
  if (musicDuration && musicNow() > musicDuration + (fromPlayer ? -3 : 2)) applyMusicCommand({ cmd: 'next' }, peer.id);
}

// Deixa o player local igual ao estado da sala. Roda todo segundo: aqui só a conferência, o que fazer quando algo não bate fica em fixPlayer
function syncPlayer() {
  if (!ytReady) return;
  const t = musicTrack(), want = musicNow(), st = t && ytLoadedId === t.id ? ytPlayer.getPlayerState() : 0;
  if (music.wait || musicHeld || st !== (music.playing ? 1 : 2) || Math.abs(ytPlayer.getCurrentTime() - want) > MUSIC_DRIFT) fixPlayer(t, want, st);
}
function fixPlayer(t, want, st) {
  const p = ytPlayer;
  if (!t) {
    if (ytLoadedId) { p.stopVideo(); ytLoadedId = ''; musicDuration = 0; }
  } else if (ytLoadedId !== t.id || (ytCued && music.playing)) {   // play no que só foi preparado: carrega de novo (com um playVideo, o YouTube às vezes retoma o vídeo de antes)
    ytLoadedId = t.id; ytCued = !music.playing; musicDuration = 0; musicHeld = ''; musicStuck = music.playing && Date.now();
    if (music.playing) p.loadVideoById(t.id, want); else p.cueVideoById(t.id, want);
  } else if (!music.playing) {
    if (st === 1 || st === 3) p.pauseVideo();
    else if (st === 2 && Math.abs(p.getCurrentTime() - want) > MUSIC_DRIFT) p.seekTo(want, true);
  } else if (music.wait && st === 1) {   // abriu: avisa e, se ainda falta alguém, fica parado no começo
    if (musicHeld !== music.wait) musicWait(0);
    if (music.wait) { musicHeld = music.wait; p.pauseVideo(); p.seekTo(want, true); musicGo(); }
  } else if (music.wait && musicHeld === music.wait) {
    return;
  } else if (st === 1 && !musicHeld) {
    p.seekTo(want, true);
  } else if (musicHeld || (st !== 3 && (st !== 0 || want < musicDuration - 1))) {
    musicHeld = '';
    p.seekTo(want, true); p.playVideo();
    // reserva do onAutoplayBlocked: muito tempo sem tocar, pede um clique (até uns 11 s é o YouTube segurando o vídeo)
    if (Date.now() - (musicStuck = musicStuck || Date.now()) > 14000) $('musicUnlock').style.display = '';
  }
}

// ---- interface ----
function renderMusic() {
  const t = musicTrack(), name = musicName(), closed = $('musicPanel').classList.contains('closed'), ol = $('musicQueue');
  renderMusicVideo();
  updateYTQuality();
  applyMusicVolume();
  scheduleYTIdle();
  $('musicTitle').textContent = name || (music.queue.length ? 'Fim da fila' : 'Nada tocando');
  $('musicBy').textContent = t ? 'Adicionada por ' + t.by : '';
  $('musicPlay').innerHTML = icon(music.playing ? 'pause' : 'play');
  $('musicBtn').classList.toggle('active', !closed || music.playing);
  $('nowPlaying').classList.toggle('show', !!t && music.playing && closed);
  $('nowPlayingText').textContent = name;
  if (!music.playing) { musicStuck = 0; $('musicUnlock').style.display = 'none'; }
  ol.textContent = '';
  if (musicShown()) music.queue.forEach((item, i) => {   // painel fechado: a lista não fica montada
    const li = document.createElement('li');
    li.className = i === music.cur ? 'cur' : i < music.cur ? 'done' : '';
    const text = (cls, t) => { const e = document.createElement('span'); e.className = cls; e.textContent = t; li.append(e); return e; };
    const button = (ic, tip, cmd) => { const b = document.createElement('button'); b.innerHTML = icon(ic); b.title = tip; b.onclick = () => musicCommand({ cmd, index: i }); li.append(b); };
    text('qt', item.title || item.id).title = item.title || item.id;
    text('qb', item.by);
    button('play', 'Tocar esta', 'jump');
    button('x', 'Tirar da fila', 'remove');
    ol.append(li);
  });
  renderMusicTime();
}

function renderMusicTime() {
  const t = musicTrack();
  const dur = t && ytLoadedId === t.id ? musicDuration : 0;
  const now = t ? Math.min(musicNow(), dur || Infinity) : 0;
  $('musicTime').textContent = fmtTime(now) + ' / ' + fmtTime(dur);
  if (!musicSeeking) { $('musicSeek').max = String(Math.floor(dur)); $('musicSeek').value = String(Math.floor(now)); }
}

function toggleMusicPanel(force) {
  if (force !== false && window.czPipDoc && musicPip) { try { musicPip.focus(); } catch (e) {} }
  const open = typeof force === 'boolean' ? force : $('musicPanel').classList.contains('closed');
  $('musicPanel').classList.toggle('closed', !open);
  if (open) { ensureYT(); toggleChat(false); }
  renderMusic();
}

// ---- painel de música flutuante: arrastar pela tela e, no Chrome/Edge, soltar fora da página vira uma janela por cima de tudo ----
const MUSIC_POS_KEY = 'callzinha.musicPos';
function placeMusicPanel(x, y) {
  const p = $('musicPanel'), r = p.getBoundingClientRect();
  x = Math.max(4, Math.min(window.innerWidth - r.width - 4, x));
  y = Math.max(4, Math.min(window.innerHeight - Math.min(r.height, 120) - 4, y));
  p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.right = 'auto'; p.style.bottom = 'auto';
}
function restoreMusicPos() {
  const p = $('musicPanel');
  if (window.innerWidth < 700) { p.style.left = p.style.top = p.style.right = p.style.bottom = ''; return; }
  try { const v = JSON.parse(localStorage.getItem(MUSIC_POS_KEY) || 'null'); if (v) placeMusicPanel(v.x, v.y); } catch (e) {}
}
(function setupMusicDrag() {
  const head = $('musicHead'), panel = $('musicPanel');
  let drag = null;
  head.addEventListener('pointerdown', (e) => {
    if (window.innerWidth < 700 || e.button !== 0 || e.target.closest('button') || panel.classList.contains('pip')) return;
    const r = panel.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    panel.classList.add('dragging');
    head.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  head.addEventListener('pointermove', (e) => {
    if (!drag) return;
    placeMusicPanel(e.clientX - drag.dx, e.clientY - drag.dy);
    const out = musicPopSupported() && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth - 1 || e.clientY >= window.innerHeight - 1);
    panel.classList.toggle('out-left', out);
  });
  const end = (e) => {
    if (!drag) return;
    drag = null;
    const out = panel.classList.contains('out-left');
    panel.classList.remove('dragging', 'out-left');
    const r = panel.getBoundingClientRect();
    try { localStorage.setItem(MUSIC_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch (er) {}
    if (out && e.type === 'pointerup') popOutMusic();
  };
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
  head.addEventListener('dblclick', (e) => {   // duplo clique: volta para o canto de sempre
    if (e.target.closest('button')) return;
    try { localStorage.removeItem(MUSIC_POS_KEY); } catch (er) {}
    panel.style.left = panel.style.top = panel.style.right = panel.style.bottom = '';
  });
  window.addEventListener('resize', () => { if (panel.style.left) { const r = panel.getBoundingClientRect(); placeMusicPanel(r.left, r.top); } else restoreMusicPos(); });
  restoreMusicPos();
})();

// Janela flutuante (Document Picture-in-Picture): os controles, a busca e a fila vão para ela; o vídeo fica na página
// (mover o player do YouTube faria ele recarregar). Fechar a janela traz tudo de volta.
let musicPip = null;
function musicPopSupported() { return 'documentPictureInPicture' in window; }
async function popOutMusic() {
  if (!musicPopSupported() || musicPip) return;
  let w;
  try { w = await window.documentPictureInPicture.requestWindow({ width: 380, height: 560 }); }
  catch (e) { toast('O navegador não abriu a janela flutuante.'); return; }
  musicPip = w;
  const d = w.document;
  d.title = 'Música · CallZinha';
  // estilos da página (o arquivo app/estilo.css e os <style> criados pelos jogos) vão junto para a janela flutuante
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((st) => { const c = st.cloneNode(true); if (c.href) c.href = st.href; d.head.appendChild(c); });
  const fix = d.createElement('style');
  fix.textContent = 'html,body{margin:0;background:#14161c;color:#eaeaea;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-y:auto}';
  d.head.appendChild(fix);
  const sprite = document.querySelector('body > svg[aria-hidden="true"]');
  if (sprite) d.body.appendChild(sprite.cloneNode(true));
  const wrap = d.createElement('div'); wrap.id = 'musicPanel'; wrap.className = 'pip';
  d.body.appendChild(wrap);
  wrap.append($('musicBody'));
  window.czPipDoc = d;
  $('musicPopNote').hidden = false;
  $('musicPopBtn').classList.add('active');
  toggleMusicPanel(false);
  renderMusic();
  w.addEventListener('pagehide', bringBackMusic);
}
function bringBackMusic() {
  if (!musicPip) return;
  const body = window.czPipDoc && window.czPipDoc.getElementById('musicBody');
  window.czPipDoc = null;
  if (body) $('musicPanel').appendChild(document.adoptNode(body));
  const w = musicPip; musicPip = null;
  try { w.close(); } catch (e) {}
  $('musicPopNote').hidden = true;
  $('musicPopBtn').classList.remove('active');
  renderMusic();
}
if (musicPopSupported()) $('musicPopBtn').hidden = false;
$('musicPopBtn').onclick = () => (musicPip ? bringBackMusic() : popOutMusic());
$('musicPopBack').onclick = () => { bringBackMusic(); toggleMusicPanel(true); };

$('musicBtn').onclick = () => toggleMusicPanel();
$('nowPlaying').onclick = () => toggleMusicPanel(true);
$('musicClose').onclick = () => toggleMusicPanel(false);
$('musicPlay').onclick = () => musicCommand({ cmd: music.playing ? 'pause' : 'play' });
$('musicNext').onclick = () => musicCommand({ cmd: 'next' });
$('musicPrev').onclick = () => musicCommand({ cmd: 'prev' });
$('musicUnlock').onclick = () => { if (ytReady) { ytPlayer.seekTo(musicNow(), true); ytPlayer.playVideo(); } };
$('musicSeek').oninput = () => { musicSeeking = true; $('musicTime').textContent = fmtTime($('musicSeek').value) + ' / ' + fmtTime(musicDuration); };
$('musicSeek').onchange = () => { musicSeeking = false; musicCommand({ cmd: 'seek', pos: Number($('musicSeek').value) }); };
$('musicVol').value = String(prefs.musicVol);
$('musicVol').oninput = (e) => { prefs.musicVol = Number(e.target.value); savePrefs(); applyMusicVolume(); };
$('musicAddForm').onsubmit = async (e) => {
  e.preventDefault();
  const raw = $('musicUrl').value.trim(), q = cleanTitle(raw);
  if (!q) return;
  const list = $('musicResults');
  if (isSpotifyLink(raw)) { $('musicUrl').value = ''; list.hidden = true; importFromLink(raw); return; }
  if (parseYouTubeId(q)) { $('musicUrl').value = ''; list.hidden = true; queueSearch(q); return; }
  const msg = (t) => { const li = document.createElement('li'); li.className = 'mr-msg'; li.textContent = t; list.replaceChildren(li); list.hidden = false; return li; };
  const wait = msg('Procurando…');
  const res = await searchMusic(q, 5);
  if (!wait.isConnected) return;   // já começou outra busca: esta resposta ficou velha
  if (res === null) { msg('A busca está fora do ar agora. Cole o link do YouTube.'); return; }
  if (!res.length) { msg('Nada encontrado. Tente com o nome do artista também.'); return; }
  list.replaceChildren(...res.map((r) => {
    const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span'), by = document.createElement('small');
    b.type = 'button'; t.textContent = r.title || r.id; by.textContent = r.by || '';
    b.append(t, by); b.title = 'Tocar para a sala';
    b.onclick = () => { $('musicUrl').value = ''; addResult(r); };
    li.appendChild(b); return li;
  }));
  list.hidden = false;
};
$('musicUrl').addEventListener('input', () => { if (!$('musicUrl').value) $('musicResults').hidden = true; });

setInterval(() => {
  if (music.wait || !(musicTrack() || ytLoadedId)) return;   // nada para tocar e ainda há vídeo no player: o syncPlayer para
  syncPlayer();
  if (isHost) hostCheckEnd();
  if (musicShown()) renderMusicTime();
}, 1000);
// o anfitrião reenvia o relógio de tempos em tempos para corrigir quem atrasou
setInterval(() => {
  if (music.wait) { musicGo(); syncPlayer(); }
  else if (music.playing) broadcastMusic({ type: 'music-pos', pos: musicNow() });
}, 5000);

// ---- importar playlist: o código mora em extras/musica-importa.js e só carrega quando alguém clica em Importar ----
$('musicImportToggle').onclick = () => { const b = $('musicImport'); b.hidden = !b.hidden; if (!b.hidden) $('musicImportText').focus(); };
$('musicImportGo').onclick = () => loadModule('musica-importa', 'CZImporta').then((go) => go(), () => toast('Não consegui carregar a importação. Confira a internet.'));
