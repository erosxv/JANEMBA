// CallZinha — entrada na sala, preferências, conexão com o PeerJS e os cartões das pessoas. Os arquivos de app/ rodam em ordem (1 → 7) e dividem as mesmas variáveis globais.
const $ = (id) => document.getElementById(id) || (window.czPipDoc ? window.czPipDoc.getElementById(id) : null);

// ================= emojis com o desenho da Apple em qualquer aparelho =================
// Todo emoji que aparece na tela (botões, avisos, chat, jogos) vira a imagem da Apple, buscada do CDN.
// Sem internet, a imagem não carrega e o emoji volta a ser o do sistema.
const APPLE_EMOJI = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/';
const EMOJI_RE = /\p{RI}\p{RI}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️)\p{EMod}?(?:‍(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️?)\p{EMod}?)*/gu;
const EMOJI_SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|TITLE|CANVAS|svg)$/;
const emojiFailed = new Set();
function emojiImg(e) {
  const code = [...e].map((c) => c.codePointAt(0).toString(16)).join('-');
  const img = document.createElement('img');
  img.className = 'emoji'; img.alt = e; img.draggable = false; img.decoding = 'async';
  img.src = APPLE_EMOJI + code + '.png';
  img.onerror = () => {
    const plain = code.replace(/-fe0f/g, '');   // alguns arquivos não levam o seletor FE0F no nome
    if (plain !== code && !img.dataset.retry) { img.dataset.retry = '1'; img.src = APPLE_EMOJI + plain + '.png'; return; }
    emojiFailed.add(e);
    img.replaceWith(document.createTextNode(e));
  };
  return img;
}
function emojifyText(node) {
  const text = node.nodeValue;
  if (!text || !node.parentNode) return;
  EMOJI_RE.lastIndex = 0;
  if (!EMOJI_RE.test(text)) return;
  for (let el = node.parentNode; el && el.nodeType === 1; el = el.parentNode) {
    if (EMOJI_SKIP.test(el.nodeName) || el.isContentEditable || el.hasAttribute('data-no-emoji')) return;
  }
  const frag = document.createDocumentFragment();
  let last = 0, changed = false;
  text.replace(EMOJI_RE, (e, at) => {
    if (emojiFailed.has(e)) return e;
    if (at > last) frag.appendChild(document.createTextNode(text.slice(last, at)));
    frag.appendChild(emojiImg(e));
    last = at + e.length; changed = true;
    return e;
  });
  if (!changed) return;
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
  node.parentNode.replaceChild(frag, node);
}
// Quem vai pôr o foco ou medir a tela logo depois de escrever chama isto antes de pôr o elemento na página (toast, chat, extras e jogos fazem assim).
// Se o navegador tiver que desenhar o emoji ainda em letra, carrega a fonte de emojis do Windows: 1,25 MB por tamanho de letra, que não sai mais da memória.
function emojify(root) {
  if (root.nodeType === 3) return emojifyText(root);
  if (root.nodeType !== 1 || EMOJI_SKIP.test(root.nodeName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n);
  list.forEach(emojifyText);
}
new MutationObserver((muts) => {
  muts.forEach((m) => { if (m.type === 'characterData') emojifyText(m.target); else m.addedNodes.forEach(emojify); });
}).observe(document.body, { childList: true, subtree: true, characterData: true });
emojify(document.body);

// ================= v10: configuração e preferências =================
// Servidor de sinalização próprio (opcional). Ex.: window.CALLZINHA_PEER_OPTIONS = { host:'meu-servidor.com', port:443, path:'/', secure:true }
// Sem isso, usa o servidor gratuito do PeerJS (0.peerjs.com), que pode ficar instável em horários de pico.
const PEER_OPTIONS = window.CALLZINHA_PEER_OPTIONS || {};
// Registro curto dos últimos eventos (erros, quedas de ligação) para o "Copiar diagnóstico"
const czLog = [];
// O registro também fica salvo no aparelho: se o iPhone descartar a página no meio da chamada, o diagnóstico mostra o que veio antes
const LOG_KEY = 'cz-log';
let czLogPrev = [], reloadedMidCall = false;
try { czLogPrev = JSON.parse(localStorage.getItem(LOG_KEY) || '[]').slice(-25); } catch (e) {}
function logEvent(t) {
  czLog.push(new Date().toLocaleTimeString('pt-BR') + ' ' + String(t).slice(0, 200)); if (czLog.length > 60) czLog.shift();
  try { localStorage.setItem(LOG_KEY, JSON.stringify(czLog.slice(-40))); } catch (e) {}
}
window.addEventListener('error', (e) => logEvent('erro: ' + e.message));
window.addEventListener('unhandledrejection', (e) => logEvent('erro (promessa): ' + ((e.reason && e.reason.message) || e.reason)));
(function () { const w = console.warn; console.warn = function (...a) { logEvent('aviso: ' + a.map((x) => (x && x.message) || String(x)).join(' ')); return w.apply(this, a); }; })();
const AUDIO_BITRATE = 64000;            // Opus mono ~64 kbps: voz limpa e estável (o padrão do navegador é ~32 kbps)
const NS_VERSION = '0.4.1';             // @sapphi-red/web-noise-suppressor (RNNoise em WebAssembly, licença MIT)
const NS_BASES = [
  'https://cdn.jsdelivr.net/npm/@sapphi-red/web-noise-suppressor@' + NS_VERSION + '/dist/',
  'https://unpkg.com/@sapphi-red/web-noise-suppressor@' + NS_VERSION + '/dist/'
];
// Filtro forte (DeepFilterNet3): fica no site, fora dos apps; só baixa (~12 MB, uma vez) quando alguém escolhe
const DFN_BASES = ['ia/dfn/', 'https://erosxv.github.io/JANEMBA/ia/dfn/'];
const DFN_CACHE = 'cz-dfn-1';
const DFN_LIM = 50;                       // atenuação máxima do ruído em dB (100 = sem limite; 50 tira bem e a voz fica natural)
const PREF_KEY = 'callzinha.prefs.v1';
const DEFAULT_PREFS = {
  name: '', micDevice: '', outDevice: '',
  noise: 'ai',            // 'ai' (RNNoise) | 'dfn' (DeepFilterNet3) | 'browser' | 'off'
  echo: true, agc: true, gain: 100, gateOn: false, gateThr: -50,
  nlevel: 'high',         // intensidade do filtro RNNoise: 'off' | 'low' | 'medium' | 'high' | 'auto'
  dyn: false,             // compressor + limitador no fim da cadeia do microfone
  res: 1080, fps: 30, screenMode: 'detail', screenAudio: false,
  upload: 10,             // velocidade de envio (upload) da internet, em Mbps: a tela divide 60% disso entre quem assiste
  cameraDevice: '', cameraMirror: true,
  shortcut: 'KeyM', layout: 'grid', notices: true, musicVol: 60, reactBar: true, visual: 'auto', sounds: true, avatar: ''
};
function loadPrefs() {
  try { return Object.assign({}, DEFAULT_PREFS, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); }
  catch (e) { return Object.assign({}, DEFAULT_PREFS); }
}
function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }
let prefs = loadPrefs();

let myName = "";
let roomId = "";
let peer = null;
let isHost = false;
let localStream = null;   // stream de ÁUDIO bruto do mic
let micOutputStream = null; // stream já processado (com ganho aplicado) que vai pra chamada (faixa fixa: nunca precisa renegociar)
let micGainNode = null;
let micVolumePercent = Math.max(0, Math.min(200, Math.round((Number(prefs.gain) || 100) / 5) * 5)); // 0-200%, de 5 em 5 como as barras (arredonda o que foi salvo antes)
let screenStream = null;  // stream de vídeo (tela), só quando compartilhando
let hasMic = false;
const calls = {};       // peerId -> MediaConnection
const conns = {};       // peerId -> DataConnection (nomes / lista de peers)
const remoteNames = {}; // peerId -> name
const hostConns = {};   // apenas o host usa: peerId -> DataConnection
const peerStates = {};  // peerId -> { mic:boolean, screen:boolean } (estado informado pelo próprio participante)
let knownPeers = new Set(); // convidado: quem está na sala segundo o anfitrião
let rosterReady = false;    // evita avisos de "entrou" para quem já estava na sala quando eu cheguei
const redialTimers = {};    // peerId -> timeout da religação
const redialAttempts = {};  // peerId -> nº de tentativas seguidas

function toast(msg) {
  const t = $('toast');
  t.textContent = msg; emojify(t);
  t.style.display = 'block';
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.style.display = 'none', 2800);
}

function randomRoomCode() {
  const words = ["sol","lua","rio","mar","luz","paz","voo","cha","bao","gato"];
  return words[Math.floor(Math.random()*words.length)] + "-" + Math.floor(1000+Math.random()*9000);
}
$('genRoomBtn').onclick = () => { $('roomInput').value = randomRoomCode(); };

const urlParams = new URLSearchParams(location.search);
if (urlParams.get('room')) $('roomInput').value = urlParams.get('room');

$('joinBtn').onclick = joinCall;

const RTC_CONFIG = {
  iceServers: [
    // Provedores diferentes de propósito: em roteador com duas operadoras (balanceamento de carga)
    // cada um pode sair por um link, e assim os dois IPs públicos viram candidatos.
    // Mais de 4 servidores deixa a coleta de candidatos mais lenta no Firefox.
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:stun.nextcloud.com:443' },
    // TURN: entra sozinho por loadTurn() quando TURN_URL estiver configurado (veja servidor/TURN.md)
  ]
};
// Servidor TURN: retransmite o áudio quando a ligação direta é impossível (4G/5G com CGNAT, rede de empresa).
// Um Cloudflare Worker (servidor/turn-worker.js) devolve credenciais temporárias. Vazio = só STUN, como antes.
const TURN_URL = 'https://callzinha-turn.eros-x-a-zy.workers.dev/';
let turnInfo = 'não configurado';
function mergeTurn(list) {
  const urls = [];
  let username = '', credential = '';
  (Array.isArray(list) ? list : [list]).forEach((s) => {
    if (!s || !s.username) return;
    [].concat(s.urls || []).forEach((u) => { if (/^turns?:/.test(u) && !/:53(\?|$)/.test(u)) urls.push(u); });
    username = s.username; credential = s.credential;
  });
  if (!urls.length) return false;
  // poucas URLs bastam (cada uma é uma tentativa a mais na coleta): UDP, TCP e TLS na 443 para redes bem fechadas
  const pick = ['?transport=udp', ':3478?transport=tcp', 'turns:'].map((k) => urls.find((u) => u.includes(k))).filter(Boolean);
  RTC_CONFIG.iceServers = RTC_CONFIG.iceServers.filter((s) => !s.username);
  RTC_CONFIG.iceServers.push({ urls: pick.length ? pick : urls.slice(0, 3), username, credential });
  return true;
}
async function loadTurn() {
  if (!TURN_URL) return;
  try {
    const c = JSON.parse(sessionStorage.getItem('cz-turn') || 'null');
    if (c && c.exp > Date.now() && mergeTurn(c.ice)) { turnInfo = 'ativo'; return; }
  } catch (e) {}
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3500);
    const r = await fetch(TURN_URL, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!mergeTurn(j.iceServers)) throw new Error('resposta sem TURN');
    turnInfo = 'ativo';
    // a credencial vale 24 h; guarda por 12 h para não pedir de novo a cada entrada
    try { sessionStorage.setItem('cz-turn', JSON.stringify({ ice: j.iceServers, exp: Date.now() + 12 * 3600e3 })); } catch (e) {}
  } catch (e) { turnInfo = 'falhou (' + (e.name === 'AbortError' ? 'demorou' : e.message) + ')'; }
}
const MAX_TRIES = 10;
let joining = false;
let retryTimer = null;
let autoRecovering = false, recoveryAttempts = 0, inRoomHeartbeat = null;

function setStatus(t) { $('status').textContent = t; }
function note(t) { setStatus(t); if ($('joinScreen').style.display === 'none') toast(t); }
function resumeAudio() { try { const c = getAudioCtx(); if (c.state === 'suspended') c.resume(); } catch (e) {} }
function killPeer() { if (peer) { try { peer.destroy(); } catch (e) {} peer = null; } }
function giveUp(msg) { note(msg); $('joinBtn').disabled = false; joining = false; }

async function joinCall() {
  if (joining) return;
  joining = true;
  $('joinBtn').disabled = true;
  resumeAudio(); // dentro do clique (iPhone exige)
  const typedName = $('nameInput').value.trim();
  myName = typedName || "Anônimo";
  if (typedName) { prefs.name = typedName; savePrefs(); }
  roomId = $('roomInput').value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!roomId) { setStatus("Digite ou gere um código de sala."); joining = false; $('joinBtn').disabled = false; return; }

  ensureAudioGraph(); // faixa de áudio de saída fixa: o mic pode entrar/trocar depois sem derrubar as chamadas
  const turnJob = loadTurn();   // em paralelo com o filtro e o mic
  if ((prefs.noise === 'ai' || prefs.noise === 'dfn') && workletSupported()) {
    setStatus("Preparando a supressão de ruído...");
    await prepareNoise(6000, 5000);
  }

  setStatus("Pedindo acesso ao microfone...");
  try {
    stopLobbyDeviceChecks();
    localStream = await acquireMicStream();
    hasMic = true;
    await attachMicTrack(localStream.getAudioTracks()[0]);
  } catch (e) {
    // Não trava a entrada: entra mudo e permite ativar depois, de dentro da sala.
    localStream = new MediaStream();
    hasMic = false;
  }

  await turnJob;
  setStatus("Conectando na sala...");
  startPeer(0);
}

function nextTry(attempt, why) {
  if (autoRecovering) {
    const n = ++recoveryAttempts;
    const delay = n <= 3 ? 1500 + Math.random() * 1500 : Math.min(30000, 5000 * 2 ** Math.min(n - 4, 3)) + Math.random() * 1200;
    if (n === 1 || n % 4 === 0) notify('🔄 Voltando para a sala automaticamente… tentativa ' + n, true);
    retryTimer = setTimeout(() => startPeer(MAX_TRIES - 1), delay);
    return;
  }
  if (attempt + 1 >= MAX_TRIES) { giveUp("Não consegui conectar (" + why + "). Verifique a internet e tente de novo."); return; }
  note("Conectando... tentativa " + (attempt + 2));
  retryTimer = setTimeout(() => startPeer(attempt + 1), 1500 + Math.random() * 1500);
}

// Tenta ser o anfitrião (ID fixo da sala). Se o ID já existe, entra como convidado.
function startPeer(attempt) {
  clearTimeout(retryTimer);
  killPeer();
  const hostId = "callzinha-" + roomId;
  const p = new Peer(hostId, Object.assign({ debug: 0, config: RTC_CONFIG }, PEER_OPTIONS));
  peer = p;
  let done = false;
  const timer = setTimeout(() => again('servidor demorou'), 12000);
  function again(why) {
    if (done) return;
    done = true; clearTimeout(timer);
    try { p.destroy(); } catch (e) {}
    nextTry(attempt, why);
  }
  p.on('open', () => {
    if (done) return;
    done = true; clearTimeout(timer);
    autoRecovering = false; recoveryAttempts = 0;
    isHost = true;
    resetRoomState();
    enterCallUI(); addLocalTile(); listenForGuests(); keepAlive(p);
  });
  p.on('error', (err) => {
    if (done) return;
    if (err.type === 'unavailable-id') {
      done = true; clearTimeout(timer);
      try { p.destroy(); } catch (e) {}
      joinAsGuest(attempt);
    } else again(err.type);
  });
}

// Convidado: só entra na tela da chamada quando o anfitrião realmente responde.
// Se o "anfitrião" for fantasma (saiu/recarregou e o servidor ainda guarda o ID), tenta de novo sozinho.
function joinAsGuest(attempt) {
  const hostId = "callzinha-" + roomId;
  const p = new Peer(undefined, Object.assign({ debug: 0, config: RTC_CONFIG }, PEER_OPTIONS));
  peer = p;
  let ok = false, failed = false;
  const timer = setTimeout(() => fail('sala não respondeu'), 10000);
  function fail(why) {
    if (ok || failed) return;
    failed = true; clearTimeout(timer);
    try { p.destroy(); } catch (e) {}
    nextTry(attempt, why);
  }
  p.on('error', (e) => {
    if (p._relink) p._relink.error(e);
    else fail(e.type);
  });
  p.on('open', () => {
    const conn = p.connect(hostId, { reliable: true });
    conns[hostId] = conn;
    conn.on('open', () => {
      if (failed) return;
      ok = true; clearTimeout(timer);
      autoRecovering = false; recoveryAttempts = 0;
      isHost = false;
      resetRoomState();
      enterCallUI(); addLocalTile();
      p.on('call', (call) => acceptCall(call));
      conn.send({ type: 'hello', name: myName, av: prefs.avatar || '' });
      sendMyState();
      callPeer(hostId, remoteNames[hostId]);
      keepAlive(p);
      startHostWatch(p);
    });
    wireHostConn(p, conn, () => ok);
  });
}

function wireHostConn(p, conn, isJoined) {
  conn.on('data', (msg) => { if (conns[hostId()] === conn) { lastFromHost = Date.now(); handleData(hostId(), msg); } });
  conn.on('close', () => { if (isJoined() && peer === p && conns[hostId()] === conn) relinkHost(p); });
}

// Canal de dados com o anfitrião caiu. Antes de desmontar a sala inteira, tenta reabrir o canal com o
// MESMO anfitrião: se ele ainda está lá (foi só uma oscilação), as chamadas de áudio continuam intactas.
// Só se ele sumiu de verdade é que todo mundo refaz a entrada (onHostLost).
function relinkHost(p) {
  if (p._relink || peer !== p || p.destroyed) return;
  toast("Conexão com o anfitrião oscilou, reconectando...");
  let tries = 0, conn = null, timer = null;
  const giveUp = () => { clearTimeout(timer); p._relink = null; logEvent('anfitrião: não voltou depois de 3 tentativas'); if (peer === p) onHostLost(); };
  const attempt = () => {
    clearTimeout(timer);
    if (peer !== p || p.destroyed) { p._relink = null; return; }
    if (++tries > 3) { giveUp(); return; }
    if (p.disconnected) { try { p.reconnect(); } catch (e) {} }
    if (conn) { try { conn.close(); } catch (e) {} }
    const c = conn = p.connect(hostId(), { reliable: true });
    timer = setTimeout(attempt, 5000);
    c.on('open', () => {
      // só a tentativa atual vale; uma antiga que abriu atrasada é fechada para o anfitrião não ficar com dois canais
      if (!p._relink || peer !== p || c !== conn) { try { c.close(); } catch (e) {} return; }
      clearTimeout(timer); p._relink = null;
      conns[hostId()] = c; lastFromHost = Date.now();
      wireHostConn(p, c, () => true);
      c.send({ type: 'hello', name: myName, av: prefs.avatar || '' });
      sendMyState();
      if (!calls[hostId()]) callPeer(hostId(), remoteNames[hostId()]);
      toast("Reconectado ao anfitrião");
    });
  };
  p._relink = {
    // o servidor diz que o ID do anfitrião não existe mais: ele saiu, não adianta insistir
    error: (e) => { if (e && e.type === 'peer-unavailable') giveUp(); }
  };
  attempt();
}

// Áudio com essa pessoa ainda passando? (aba em segundo plano pode atrasar o batimento sem a pessoa ter caído)
function mediaAlive(pid) {
  const pc = calls[pid] && calls[pid].peerConnection;
  return !!pc && (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed');
}

// Batimento com o anfitrião: o navegador pode levar 30 s ou mais para perceber um canal morto
let lastFromHost = 0;
const HOST_SILENCE_MS = 15000;
function startHostWatch(p) {
  lastFromHost = Date.now();
  const iv = setInterval(() => {
    if (peer !== p || p.destroyed || isHost) { clearInterval(iv); return; }
    const conn = conns[hostId()];
    if (p._relink || !conn) return;
    safeSend(conn, { type: 'ping' });
    if (Date.now() - lastFromHost > HOST_SILENCE_MS && !mediaAlive(hostId())) { logEvent('anfitrião: sem resposta há ' + Math.round((Date.now() - lastFromHost) / 1000) + ' s e áudio parado, religando'); try { conn.close(); } catch (e) {} relinkHost(p); }
  }, 4000);
}

// Reconecta ao servidor de sinalização sem perder o ID (insiste a cada 3 s enquanto estiver desconectado)
function keepAlive(p) {
  let t = null, disconnectedAt = 0;
  const tick = () => {
    clearTimeout(t);
    if (peer !== p || p.destroyed) return;
    if (p.disconnected) {
      if (!disconnectedAt) disconnectedAt = Date.now();
      try { p.reconnect(); } catch (e) {}
      // Se a sinalização não voltar, refaz a entrada automaticamente com o mesmo código de sala.
      if (Date.now() - disconnectedAt > 45000 && !autoRecovering) { onHostLost(); return; }
      t = setTimeout(tick, 3000);
    }
  };
  p.on('disconnected', () => { logEvent('servidor de sinalização: desconectou'); toast("Conexão com o servidor caiu, reconectando..."); tick(); });
  p.on('open', () => { clearTimeout(t); disconnectedAt = 0; logEvent('servidor de sinalização: conectado'); });
  p.on('error', (e) => logEvent('servidor de sinalização: erro ' + ((e && e.type) || e)));
  p._czTick = tick;
}
// A rede voltou, mudou (Wi-Fi <-> 4G) ou a página voltou do segundo plano: reconecta ao servidor
// e religa as chamadas que ficaram "penduradas"
function recheckConnection() {
  if (!peer || peer.destroyed) return;
  if (peer._czTick) peer._czTick();
  Object.keys(calls).forEach((id) => {
    const pc = calls[id] && calls[id].peerConnection;
    if (pc && (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed')) { try { calls[id].close(); } catch (e) {} }
  });
  if (!isHost && !peer._relink && conns[hostId()] && Date.now() - lastFromHost > 6000) safeSend(conns[hostId()], { type: 'ping' });
}
window.addEventListener('online', () => { logEvent('rede: voltou (online)'); recheckConnection(); });
window.addEventListener('offline', () => logEvent('rede: sem internet (offline)'));
document.addEventListener('visibilitychange', () => { logEvent('página: ' + (document.visibilityState === 'visible' ? 'voltou para a frente' : 'foi para segundo plano / tela bloqueada')); if (document.visibilityState === 'visible') recheckConnection(); });
window.addEventListener('pagehide', () => logEvent('página: pagehide (o navegador está fechando ou congelando a página)'));
if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', () => { const c = navigator.connection; logEvent('rede: mudou (' + (c.type || '') + ' ' + (c.effectiveType || '') + ')'); recheckConnection(); });

// Zera o que é "estado da sala" (ao entrar ou quando o anfitrião muda)
function resetRoomState() {
  if (typeof setMinhaVozTom === 'function') setMinhaVozTom(0);   // saiu/voltou: a minha voz volta ao normal
  knownPeers = new Set(); rosterReady = false; bigRoomWarned = false;
  for (const id of Object.keys(peerStates)) delete peerStates[id];
  for (const id of Object.keys(redialTimers)) { clearTimeout(redialTimers[id]); delete redialTimers[id]; }
  for (const id of Object.keys(redialAttempts)) delete redialAttempts[id];
  for (const id of Object.keys(leaveTimers)) { clearTimeout(leaveTimers[id]); delete leaveTimers[id]; }
}

// Anfitrião caiu: todo mundo refaz a entrada; o primeiro vira o novo anfitrião, os outros entram nele.
function onHostLost() {
  if (autoRecovering) return;
  autoRecovering = true; recoveryAttempts = 0;
  notify("🔄 A conexão com a sala caiu. Vou tentar voltar automaticamente…", true);
  for (const id of Object.keys(calls)) { killCall(id); removeRemoteTile(id); }
  for (const id of Object.keys(conns)) delete conns[id];
  for (const id of Object.keys(hostConns)) delete hostConns[id];
  resetRoomState();
  killPeer();
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { retryTimer = null; startPeer(0); }, Math.random() * 1500);
}

// Celular: tela apagada faz o Android pausar a rede do app e a ligação cai. Mantém a tela acesa durante a chamada.
let wakeLock = null;
async function keepAwake() {
  try {
    if (!navigator.wakeLock) { if (!keepAwake._warned) { keepAwake._warned = 1; logEvent('tela acesa: este navegador não suporta (a tela pode apagar e derrubar a chamada)'); } return; }
    if (document.visibilityState !== 'visible') return;
    if (wakeLock && !wakeLock.released) return;
    wakeLock = await navigator.wakeLock.request('screen');
    logEvent('tela acesa: ativada');
    wakeLock.addEventListener('release', () => logEvent('tela acesa: liberada pelo sistema'));
  } catch (e) { logEvent('tela acesa: não foi possível (' + ((e && e.name) || 'erro') + ')'); }
}
document.addEventListener('visibilitychange', () => { if ($('callScreen') && $('callScreen').style.display === 'flex') keepAwake(); });
// iPhone/Safari às vezes só libera a tela acesa depois de um toque do usuário: tenta de novo no próximo toque, uma vez por vez
document.addEventListener('pointerdown', () => { if ($('callScreen') && $('callScreen').style.display === 'flex' && (!wakeLock || wakeLock.released)) keepAwake(); }, { passive: true });

function enterCallUI() {
  keepAwake();
  $('joinScreen').style.display = 'none';
  $('callScreen').style.display = 'flex';
  const upd = $('updatePop');   // aviso de versão nova aberto na tela inicial: vai para o espaço dos avisos, acima da barra
  if (upd) { upd.classList.add('in-call'); $('popSlot').appendChild(upd); }
  $('roomLabel').textContent = roomId;
  if (!hasMic) showMediaBanner();
  $('netBadge').style.display = 'none';
  applyLayout(); refreshShortcutLabels(); startStatsLoop();
  markInRoom();
  if (!inRoomHeartbeat) inRoomHeartbeat = setInterval(() => {
    if ($('callScreen').style.display === 'flex') markInRoom();
    else { clearInterval(inRoomHeartbeat); inRoomHeartbeat = null; }
  }, 20000);
  startSoundKeys();
  // App de PC: nos primeiros 30 s de sala o Chromium junta uns 60 MB que já não usa e não devolve. Uma limpeza basta: não volta a subir
  if (window.czLimpa) setTimeout(window.czLimpa, 40000);
}

// Se a página recarregar no meio da chamada (no iPhone, quando falta memória, aparece "esta página foi recarregada"),
// o lobby oferece voltar para a mesma sala com um toque. O toque é obrigatório: sem ele o iPhone não libera o som.
const REJOIN_KEY = 'cz-na-sala', REJOIN_MS = 15 * 60e3;
let callStart = 0;
function markInRoom() { if (!callStart) callStart = Date.now(); try { localStorage.setItem(REJOIN_KEY, JSON.stringify({ room: roomId, t: Date.now(), s: callStart })); } catch (e) {} }
function clearInRoom() { try { localStorage.removeItem(REJOIN_KEY); } catch (e) {} }
function offerRejoin() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(REJOIN_KEY) || 'null'); } catch (e) {}
  if (!r || !r.room || Date.now() - r.t > REJOIN_MS) { clearInRoom(); return; }
  reloadedMidCall = true;
  logEvent('PÁGINA RECARREGADA no meio da chamada (sala ' + r.room + ', ' + Math.round((r.t - (r.s || r.t)) / 60000) + ' min depois de entrar; parou de responder há ' + Math.round((Date.now() - r.t) / 1000) + ' s). O navegador descartou a página, em geral por falta de memória.');
  $('roomInput').value = r.room;
  $('rejoinRoom').textContent = r.room;
  $('rejoinBox').hidden = false;
  $('rejoinBtn').onclick = () => { $('rejoinBox').hidden = true; joinCall(); };
  $('rejoinNo').onclick = () => { $('rejoinBox').hidden = true; clearInRoom(); };
}

function showMediaBanner() {
  if (document.getElementById('mediaBanner')) return;
  setCtrlIcon('micBtn', 'mic-off'); $('micBtn').classList.add('off'); $('micBtn').classList.remove('active');
  const banner = document.createElement('div');
  banner.id = 'mediaBanner';
  banner.className = 'mic-pop show';   // mesmo pop-up dos outros avisos do microfone (acima da barra)
  banner.setAttribute('role', 'status');
  banner.innerHTML =
    '<span class="mp-ic" aria-hidden="true">' + icon('mic-off') + '</span>' +
    '<span class="mp-txt"><b>Você está sem microfone</b><small>Ative para os outros te ouvirem.</small></span>' +
    '<button id="enableMediaBtn" type="button" class="mp-act">Ativar</button>';
  $('popSlot').appendChild(banner);
  document.getElementById('enableMediaBtn').onclick = enableMic;
}

async function enableMic() {
  const btn = document.getElementById('enableMediaBtn');
  if (btn) { btn.textContent = "Pedindo acesso..."; btn.disabled = true; }
  try {
    localStream = await acquireMicStream();
    hasMic = true; micOn = true;
    await attachMicTrack(localStream.getAudioTracks()[0]);
    setCtrlIcon('micBtn', 'mic');
    $('micBtn').classList.add('active'); $('micBtn').classList.remove('off');
    applyMicGain();
    // Não precisa refazer as chamadas: a faixa de áudio enviada já existe desde a entrada e agora passa a ter o mic.
    sendMyState();

    const banner = document.getElementById('mediaBanner');
    if (banner) banner.remove();
    toast("Microfone ativado!");
  } catch (e) {
    if (btn) { btn.textContent = 'Ativar'; btn.disabled = false; }
    const reasons = {
      NotAllowedError: "Permissão negada. Clique no cadeado 🔒 ao lado do endereço e permita o microfone.",
      NotFoundError: "Nenhum microfone foi encontrado pelo navegador.",
      NotReadableError: "Outro programa está usando o microfone agora."
    };
    toast(reasons[e.name] || "Não consegui ativar o microfone.");
  }
}

// No app (Electron/Android/iOS) o endereço é interno, então o convite aponta pro site público
const PUBLIC_URL = 'https://erosxv.github.io/JANEMBA/';
const IN_APP = !/^https?:$/.test(location.protocol) || location.hostname === 'localhost' || !!window.Capacitor;

$('copyLinkBtn').onclick = () => {
  const base = IN_APP ? PUBLIC_URL : location.origin + location.pathname;
  const link = base + "?room=" + encodeURIComponent(roomId);
  navigator.clipboard.writeText(link).then(() => toast("Link copiado! Manda pra galera 🎉"));
};

function initials(name) {
  const w = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return (w.length > 1 ? [...w[0]][0] + [...w[1]][0] : [...(w[0] || '?')].slice(0, 2).join('')).toUpperCase();
}

// Botões da tela compartilhada (tela cheia, chat, girar, sair): servem para a tela dos outros e para a sua
function addTileActions(tile) {
  const actions = document.createElement('div');
  actions.className = 'tile-actions';
  actions.innerHTML = '<button class="act act-full" title="Tela cheia (F)">' + icon('maximize') + '</button><button class="act act-chat" title="Chat (Enter)">' + icon('chat') + '</button><button class="act act-rotate" title="Girar tela">' + icon('rotate') + '</button><button class="act act-exit" title="Sair da tela cheia (Esc)">' + icon('x') + '</button>';
  if (tile.id === 'tile-local') {
    const tune = document.createElement('button'); tune.className = 'act act-share'; tune.title = 'Ajustar qualidade e som da transmissão'; tune.innerHTML = icon('sliders');
    tune.onclick = (e) => { e.stopPropagation(); toggleShareTunePanel(); };
    actions.appendChild(tune);
  }
  actions.querySelector('.act-full').onclick = () => enterTheater(tile);
  actions.querySelector('.act-chat').onclick = () => toggleChat();
  actions.querySelector('.act-rotate').onclick = rotateTheater;
  actions.querySelector('.act-exit').onclick = exitTheater;
  tile.appendChild(actions);
}

function addLocalTile() {
  if (document.getElementById('tile-local')) return;
  const tile = document.createElement('div');
  tile.className = 'tile mine';
  tile.id = 'tile-local';
  const video = document.createElement('video');
  video.autoplay = true; video.muted = true; video.playsInline = true;
  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  const tag = document.createElement('div');
  tag.className = 'tag';
  buildTag(tag);
  const myVolControl = document.createElement('div');
  myVolControl.className = 'vol-control';
  myVolControl.title = "Volume da sua própria voz enviada pra chamada";
  myVolControl.innerHTML = '<span>' + icon('mic') + '</span><input type="range" id="myMicVolSlider" min="0" max="200" step="5" value="' + micVolumePercent + '">';
  myVolControl.querySelector('input').oninput = (e) => setMicVolume(Number(e.target.value), 'tile');
  tile.appendChild(video); tile.appendChild(avatar); tile.appendChild(tag); tile.appendChild(myVolControl);
  addTileActions(tile);
  const mic = document.createElement('div'); mic.className = 'micst'; tile.appendChild(mic);
  const sb = document.createElement('div'); sb.className = 'state-badges'; tile.appendChild(sb);
  setTileName(tile, myName, prefs.avatar);
  tile.addEventListener('dblclick', (e) => { if (!e.target.closest('.vol-control, .tile-actions')) togglePin('tile-local'); });
  $('grid').appendChild(tile);
  updateCount();
  attachVolumeMeter(null, 'tile-local'); // o medidor local lê a cadeia de áudio (depois do ganho e do mudo)
  renderBadges('local');
  applyLayout();
}

// Cada pessoa manda a própria voz para todas as outras (ligação direta): até 8 foi testado e fica liso;
// acima disso, quem tem internet fraca (upload) começa a picotar. Avisa uma vez por sala.
const BIG_ROOM = 8;
let bigRoomWarned = false;
function updateCount() {
  const n = $('grid').children.length;
  $('peerCount').textContent = n;
  if (n > BIG_ROOM && !bigRoomWarned) {
    bigRoomWarned = true;
    notify('Sala grande (' + n + ' pessoas): cada um envia a voz para todos. Se alguém picotar, a internet dessa pessoa (upload) está no limite.', true);
  }
}

// ---- Volume de cada pessoa (só para você): 0 a 200% ----
// Até 100% vale o volume do próprio <video>. Acima disso o navegador não deixa (o limite dele é 100%), então o som passa
// por um amplificador (Web Audio) com um limitador contra estouro, e o <video> fica mudo. A tela compartilhada com som
// chega na mesma faixa da voz de quem compartilha, então o controle vale para os dois.
let boostCtx = null;
function getBoostCtx() {
  if (!boostCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    try { boostCtx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { boostCtx = new AC(); } catch (e2) { return null; } }
  }
  applyBoostSink();
  return boostCtx;
}
function applyBoostSink() {
  if (boostCtx && prefs.outDevice && boostCtx.setSinkId) boostCtx.setSinkId(prefs.outDevice).catch(() => {});
}
function disconnectBoost(video) {
  const b = video._boost;
  video._boost = null;
  if (!b) return;
  try { b.src.disconnect(); } catch (e) {}
  try { b.gain.disconnect(); } catch (e) {}
  try { b.lim.disconnect(); } catch (e) {}
  if (b.sh) b.sh.stop();
}
// Troca o tom da voz, de -12 (uma oitava mais grossa) a +12 semitons (mais fina). A voz é lida mais depressa ou mais devagar do que chega; quando a leitura
// alcança o fim (ou fica para trás), ela pula para o trecho mais parecido com o atual e emenda os dois, por isso não chia nem treme.
// É um processador próprio: o jeito antigo (atraso movido por rampas) funcionava no navegador, mas no app de PC deixava a voz quase muda.
function tomWorklet() {   // roda no processo do som: aqui dentro nada de fora existe
  registerProcessor('cz-tom', class extends AudioWorkletProcessor {
    constructor() {
      super(); this.x = new Float32Array(16384); this.w = 4096; this.p = this.w - sampleRate * 0.02; this.q = 0; this.f = 0; this.r = 1; this.vivo = true;   // w: escrita; p: leitura; q: leitura nova, durante a emenda
      this.F = Math.round(sampleRate * 0.006); this.a = Math.round(sampleRate * 0.01); this.b = Math.round(sampleRate * 0.025);   // emenda; pulo mínimo e máximo
      this.port.onmessage = (e) => { if (e.data) this.r = e.data; else this.vivo = false; };
    }
    le(p) {   // entre duas amostras: curva pelos quatro pontos em volta
      const x = this.x, i = Math.floor(p), t = p - i, a = x[i - 1 & 16383], b = x[i & 16383], c = x[i + 1 & 16383], d = x[i + 2 & 16383];
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    }
    pulo(s) {   // s: -1 volta, 1 avança. Acha o pulo que cai no ponto mais parecido da onda
      const x = this.x, p = Math.floor(this.p), n = this.a; let melhor = this.a, top = -2;
      const nota = (l) => { let m = 0, e = 1e-9, g = 1e-9; for (let k = 0; k < n; k += 4) { const u = x[p - k & 16383], v = x[p + s * l - k & 16383]; m += u * v; e += u * u; g += v * v; } return m / Math.sqrt(e * g); };
      const ve = (l) => { const v = nota(l); if (v > top) { top = v; melhor = l; } };
      for (let l = this.a; l <= this.b; l += 4) ve(l);
      for (let l = Math.max(this.a, melhor - 3), z = Math.min(this.b, melhor + 3); l <= z; l++) ve(l);
      return s * melhor;
    }
    process(entra, sai) {
      const i = entra[0][0], o = sai[0][0], x = this.x, r = this.r, F = this.F, perto = Math.max(0, r - 1) * F + 4;
      for (let k = 0; k < o.length; k++) x[this.w + k & 16383] = i ? i[k] : 0;
      for (let k = 0; k < o.length; k++) {
        const d = this.w + k - this.p;
        if (!this.f && (d < perto || (r < 1 && d > this.b + 8))) { this.q = this.p + this.pulo(d < perto ? -1 : 1); this.f = F; }
        let v = this.le(this.p); this.p += r;
        if (this.f) { const g = this.f-- / F; v = v * g + this.le(this.q) * (1 - g); this.q += r; if (!this.f) this.p = this.q; }
        o[k] = v;
      }
      for (let c = 1; c < sai[0].length; c++) sai[0][c].set(o);
      this.w += o.length;
      if (this.w > 1e9) { const z = 16384 * 50000; this.w -= z; this.p -= z; this.q -= z; }
      return this.vivo;
    }
  });
}
const tomPronto = new WeakMap();   // cada saída de som carrega o processador uma vez
function makePitchShifter(ctx, semis) {
  const input = ctx.createGain(), output = ctx.createGain(); let no = null, fim = false;
  input.connect(output);   // enquanto carrega, ou se este aparelho não tiver o recurso, a voz passa normal
  const set = (st) => { semis = st; if (no) no.port.postMessage(Math.pow(2, st / 12)); };
  if (!tomPronto.has(ctx)) tomPronto.set(ctx, Promise.resolve().then(() => addWorkletSource('(' + tomWorklet + ')()', ctx)));
  tomPronto.get(ctx).then(() => {
    if (fim) return;
    no = new AudioWorkletNode(ctx, 'cz-tom', { channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1] });
    set(semis); input.disconnect(); input.connect(no); no.connect(output);
  }).catch((e) => { tomPronto.delete(ctx); console.warn('tom', e); if (!fim) toast('Não consegui mudar o tom da voz neste aparelho.'); });
  return { input, output, set, stop() { fim = true; if (no) no.port.postMessage(0); [input, no, output].forEach((n) => { if (n) n.disconnect(); }); } };
}
function connectBoost(video) {
  const s = video.srcObject;
  const at = s && s.getAudioTracks && s.getAudioTracks()[0];
  if (!at) return false;
  const tom = video._pitch || 0;
  if (video._boost && video._boost.track === at && !!video._boost.sh === !!tom) { if (tom) video._boost.sh.set(tom); return true; }
  disconnectBoost(video);
  const ctx = getBoostCtx();
  if (!ctx) return false;
  try {
    const src = ctx.createMediaStreamSource(new MediaStream([at]));
    const gain = ctx.createGain();
    const lim = ctx.createDynamicsCompressor();   // limitador: com 200% a voz alta não estoura
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.12;
    const sh = tom ? makePitchShifter(ctx, tom) : null;
    if (sh) { src.connect(sh.input); sh.output.connect(gain); } else src.connect(gain);
    gain.connect(lim); lim.connect(ctx.destination);
    video._boost = { src, gain, lim, track: at, sh };
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  } catch (e) { return false; }
}
function setTileVolume(video, pct) {
  pct = Math.max(0, Math.min(200, Math.round(Number(pct) || 0)));
  video._vol = pct;
  if ((pct > 100 || video._pitch) && connectBoost(video)) {
    video.muted = true;   // o som sai pelo amplificador (ou pelo trocador de tom)
    video._boost.gain.gain.value = pct / 100;
  } else {
    disconnectBoost(video);
    video.muted = false;
    video.volume = Math.min(1, pct / 100);
    if (pct > 100) video._vol = 100;   // sem amplificador neste aparelho: fica no máximo
  }
  const ctl = video._ctl;
  if (ctl) {
    const r = ctl.querySelector('input'), l = ctl.querySelector('.vol-pct');
    if (r) r.value = video._vol;
    if (l) l.textContent = video._vol + '%';
    ctl.classList.toggle('boosted', video._vol > 100);
    ctl.classList.toggle('silent', video._vol === 0);
  }
}

// Tom da voz de cada pessoa, só para você (mixer dos Extras): semitons de -12 a +12. Não é guardado: ao sair e voltar tudo volta ao normal.
function getVoicePitch(peerId) { const v = document.querySelector('#tile-' + CSS.escape(peerId) + ' video'); return v && v._pitch || 0; }
function setVoicePitch(peerId, semis) {
  const v = document.querySelector('#tile-' + CSS.escape(peerId) + ' video'); if (!v) return;
  v._pitch = Math.max(-12, Math.min(12, Math.round(Number(semis) || 0)));
  if (v.srcObject) setTileVolume(v, v._vol == null ? 100 : v._vol);
}

function addRemoteTile(peerId, name) {
  let tile = document.getElementById('tile-' + peerId);
  if (tile) return tile.querySelector('video');
  tile = document.createElement('div');
  tile.className = 'tile';
  tile.id = 'tile-' + peerId;
  const video = document.createElement('video');
  video.autoplay = true; video.playsInline = true;
  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  const tag = document.createElement('div');
  tag.className = 'tag';
  buildTag(tag);
  // Dois controles de volume, cada um só para você: a VOZ da pessoa (no <video>) e o SOM DA TELA que ela compartilha
  // (num <audio> à parte, que só aparece quando ela está mandando som da tela)
  const screenAudio = document.createElement('audio');
  screenAudio.autoplay = true;
  const volControl = makeVolControl(video, 'volume', 'Voz', 'Volume da voz desta pessoa, só para você (acima de 100% aumenta o som). Clique no ícone para silenciar.');
  const screenControl = makeVolControl(screenAudio, 'monitor', 'Tela', 'Volume do som da tela que esta pessoa compartilha, só para você (acima de 100% aumenta o som). Clique no ícone para silenciar.');
  screenControl.classList.add('vol-screen');
  screenControl.style.display = 'none';
  tile._screenAudio = screenAudio;
  tile.appendChild(video); tile.appendChild(screenAudio); tile.appendChild(avatar); tile.appendChild(tag); tile.appendChild(volControl); tile.appendChild(screenControl);
  addTileActions(tile);
  const sbadge = document.createElement('div'); sbadge.className = 'screen-badge'; sbadge.innerHTML = icon('monitor') + 'compartilhando tela'; tile.appendChild(sbadge);
  const mic = document.createElement('div'); mic.className = 'micst'; tile.appendChild(mic);
  const sb = document.createElement('div'); sb.className = 'state-badges'; tile.appendChild(sb);
  setTileName(tile, name || 'Participante', remoteAvatars[peerId]);
  // controles do anfitrião (mutar ou tirar da sala)
  const hc = document.createElement('div'); hc.className = 'hostctl';
  hc.innerHTML = '<button class="hc-mute" title="Mutar esta pessoa">' + icon('mic-off') + '</button><button class="hc-kick" title="Tirar da sala">' + icon('x') + '</button>';
  hc.querySelector('.hc-mute').onclick = (e) => { e.stopPropagation(); hostMute(peerId); };
  hc.querySelector('.hc-kick').onclick = (e) => { e.stopPropagation(); hostKick(peerId); };
  tile.appendChild(hc);
  tile.addEventListener('dblclick', (e) => { if (!e.target.closest('.vol-control, .tile-actions')) togglePin('tile-' + peerId); });
  applySink(video); applySink(screenAudio);
  $('grid').appendChild(tile);
  updateCount();
  applyPeerState(peerId);
  return video;
}

// Um controle de volume (ícone que silencia, slider de 0 a 200% e a porcentagem) ligado a um <video> ou <audio>
function makeVolControl(media, iconName, label, title) {
  const c = document.createElement('div');
  c.className = 'vol-control';
  c.title = title;
  c.innerHTML = '<span class="vol-ic">' + icon(iconName) + '</span><b class="vol-lbl">' + label + '</b><input type="range" min="0" max="200" step="5" value="100" aria-label="' + title.split(',')[0] + '"><b class="vol-pct">100%</b>';
  media._ctl = c;
  c.querySelector('input').oninput = (e) => setTileVolume(media, e.target.value);
  c.querySelector('.vol-ic').onclick = () => {
    const cur = media._vol == null ? 100 : media._vol;
    if (cur > 0) { media._volBefore = cur; setTileVolume(media, 0); } else setTileVolume(media, media._volBefore || 100);
  };
  return c;
}

// Põe (ou tira) a faixa do som da tela no <audio> do tile, mantendo o volume que você escolheu
function setTileScreenAudio(peerId, track) {
  const tile = document.getElementById('tile-' + peerId);
  const a = tile && tile._screenAudio;
  if (!a) return;
  const cur = a.srcObject && a.srcObject.getAudioTracks()[0];
  if (!track) {
    if (cur) { disconnectBoost(a); a.srcObject = null; }
    return;
  }
  if (cur && cur.id === track.id) return;
  disconnectBoost(a);
  a.srcObject = new MediaStream([track]);
  setTileVolume(a, a._vol == null ? 100 : a._vol);
  tryPlay(a);
}

function removeRemoteTile(peerId) {
  const tile = document.getElementById('tile-' + peerId);
  if (theater && tile && theater.tile === tile) exitTheater();
  if (pinnedId === 'tile-' + peerId) pinnedId = null;
  stopMeter('tile-' + peerId);
  if (tile) {
    const v = tile.querySelector('video'); if (v) disconnectBoost(v);
    if (tile._screenAudio) { disconnectBoost(tile._screenAudio); tile._screenAudio.srcObject = null; }
    tile.remove();
  }
  updateCount();
  applyLayout();
}
