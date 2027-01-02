// CallZinha — chat, reações, extras, avatares, sons, controles do anfitrião e app de Android. Os arquivos de app/ rodam em ordem (1 → 7) e dividem as mesmas variáveis globais.
// ================= chat da sala e reações =================
// Mesmo caminho das outras mensagens: o convidado manda para o anfitrião, que repassa para os outros com o campo from.
const CHAT_MAX = 200, CHAT_HISTORY = 50;
const CHAT_TTL = 30 * 60 * 1000;   // cada mensagem some 30 minutos depois de enviada
const CHAT_IMAGE_MAX = 1024 * 1024, CHAT_IMAGE_CHUNK = 6000;
const chatImageTransfers = new Map();
const REACTIONS = ['😂', '😭', '😐', '😱', '😍', '👏'];
let chatLog = [], chatUnread = 0, lastReactAt = 0;
const reactSeen = {};   // anfitrião: peerId -> última reação (segura quem clica sem parar)

function cleanText(t) { return String(t == null ? '' : t).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, 500); }
function fmtClock(t) { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function sendRoom(msg) {
  if (!peer) return;
  if (isHost) { for (const id in hostConns) safeSend(hostConns[id], Object.assign({}, msg, { from: peer.id })); }
  else safeSend(conns[hostId()], msg);
}

function chatOpen() { return (chatDocked && !theater) || !$('chatPanel').classList.contains('closed'); }
function toggleChat(force) {
  if (chatDocked && !theater) {   // Ao vivo: o chat não fecha, só ganha ou perde o foco
    if (force === false) $('chatInput').blur(); else $('chatInput').focus();
    return;
  }
  const open = typeof force === 'boolean' ? force : !chatOpen();
  $('chatPanel').classList.toggle('closed', !open);
  $('chatBtn').classList.toggle('active', open);
  if (open) {
    if (!$('musicPanel').classList.contains('closed')) toggleMusicPanel(false);
    chatUnread = 0; renderChatBadge();
    $('chatLog').scrollTop = $('chatLog').scrollHeight;
    setTimeout(() => $('chatInput').focus(), 0);
  } else if (document.activeElement === $('chatInput')) $('chatInput').blur();
}
function renderChatBadge() {
  const b = $('chatBadge');
  b.textContent = chatUnread > 9 ? '9+' : String(chatUnread);
  b.style.display = chatUnread ? 'block' : 'none';
}

function renderChatLine(m) {
  const log = $('chatLog');
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const d = document.createElement('div'); d.className = 'cmsg' + (m.me ? ' me' : '') + (m.sys ? ' sys' : '');
  if (m.sys) {
    const time = document.createElement('span'); time.className = 'ctime'; time.textContent = fmtClock(m.t);
    d.append(m.text, time);
    m.el = d; emojify(d); log.appendChild(d);
    while (log.children.length > CHAT_MAX) log.firstChild.remove();
    if (atEnd) log.scrollTop = log.scrollHeight;
    return;
  }
  const who = document.createElement('span'); who.className = 'cwho'; who.textContent = m.me ? 'Você' : m.name;
  const time = document.createElement('span'); time.className = 'ctime'; time.textContent = fmtClock(m.t);
  const text = document.createElement('div'); text.className = 'ctext'; text.textContent = m.text;
  if (m.imageUrl) {
    const img = document.createElement('img'); img.className = 'cphoto'; img.src = m.imageUrl; img.alt = m.fileName || 'Foto enviada no chat';
    img.loading = 'lazy'; img.addEventListener('click', () => window.open(m.imageUrl, '_blank', 'noopener'));
    text.appendChild(img);
  }
  d.append(who, time, text);
  m.el = d;
  emojify(d); log.appendChild(d);
  while (log.children.length > CHAT_MAX) log.firstChild.remove();
  if (atEnd || m.me) log.scrollTop = log.scrollHeight;
}
function addChat(name, text, me, t) {
  addChatEntry({ name, text, me, t: t || Date.now() });
}
function addChatImage(name, imageUrl, fileName, me, t) {
  addChatEntry({ name, text: '📷 ' + (fileName || 'Foto'), imageUrl, fileName, me, t: t || Date.now() });
}
function addChatEntry(m) {
  chatLog.push(m);
  if (chatLog.length > CHAT_MAX) {
    const old = chatLog.shift(); if (old.el) old.el.remove();
    if (old.imageUrl) URL.revokeObjectURL(old.imageUrl);
  }
  renderChatLine(m);
  if (!m.me && !chatOpen()) {
    chatUnread++; renderChatBadge();
    notify('💬 ' + m.name + ': ' + (m.text.length > 90 ? m.text.slice(0, 90) + '…' : m.text), true);
  }
}

function receiveChat(from, msg) {
  const text = cleanText(msg.text);
  if (!text) return;
  addChat(nameOf(from), text, false);
  if (isHost) relay(from, { type: 'chat', text });
}
function receiveChatImage(from, msg) {
  const id = String(msg.id || '');
  if (!/^img-[a-zA-Z0-9_-]{8,90}$/.test(id)) return;
  if (msg.type === 'chat-image-start') {
    const total = Number(msg.total);
    if (!Number.isInteger(total) || total < 1 || total > 240 || chatImageTransfers.size >= 4) return;
    const old = chatImageTransfers.get(id); if (old) clearTimeout(old.timer);
    const transfer = { from, name: cleanText(msg.name).slice(0, 60) || 'foto.jpg', total, parts: new Array(total), got: 0, size: 0 };
    transfer.timer = setTimeout(() => chatImageTransfers.delete(id), 90000);
    chatImageTransfers.set(id, transfer);
    return;
  }
  const tr = chatImageTransfers.get(id);
  if (!tr || tr.from !== from || !Number.isInteger(msg.n) || msg.n < 0 || msg.n >= tr.total || typeof msg.data !== 'string' || msg.data.length > CHAT_IMAGE_CHUNK) return;
  if (tr.parts[msg.n] !== undefined) return;
  tr.parts[msg.n] = msg.data; tr.got++; tr.size += msg.data.length;
  if (tr.size > Math.ceil(CHAT_IMAGE_MAX * 4 / 3) + 8) { clearTimeout(tr.timer); chatImageTransfers.delete(id); return; }
  if (tr.got !== tr.total) return;
  clearTimeout(tr.timer); chatImageTransfers.delete(id);
  try {
    const binary = atob(tr.parts.join(''));
    if (binary.length > CHAT_IMAGE_MAX) return;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    addChatImage(nameOf(from), url, tr.name, false);
  } catch (e) {}
}
async function compressChatImage(file) {
  if (!file || !String(file.type || '').startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
  let bitmap, sourceUrl;
  try {
    if (window.createImageBitmap) bitmap = await createImageBitmap(file);
    else {
      sourceUrl = URL.createObjectURL(file);
      bitmap = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = sourceUrl; });
    }
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d', { alpha: false }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.76));
    if (!blob || blob.size > CHAT_IMAGE_MAX) throw new Error('A foto ficou maior que 1 MB mesmo após a compressão. Escolha uma imagem menor.');
    return blob;
  } finally { if (bitmap && bitmap.close) bitmap.close(); if (sourceUrl) URL.revokeObjectURL(sourceUrl); }
}
let chatImageProgressTimer = 0;
function updateChatImageProgress(text, value, max) {
  const wrap = $('chatImageProgress'), label = $('chatImageProgressText'), bar = $('chatImageProgressBar');
  if (!wrap || !label || !bar) return;
  wrap.hidden = false; label.textContent = text;
  if (Number.isFinite(value) && Number.isFinite(max) && max > 0) { bar.max = max; bar.value = value; }
  else bar.removeAttribute('value');
}
async function sendChatImage(file) {
  if (!file || $('chatImageBtn').disabled) return;
  const button = $('chatImageBtn'); button.disabled = true; button.title = 'Preparando foto…';
  clearTimeout(chatImageProgressTimer); updateChatImageProgress('Preparando foto…');
  let sent = false;
  try {
    const blob = await compressChatImage(file);
    const dataUrl = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(blob); });
    const data = dataUrl.slice(dataUrl.indexOf(',') + 1), total = Math.ceil(data.length / CHAT_IMAGE_CHUNK);
    const id = 'img-' + String(peer && peer.id || 'user').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 35) + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const fileName = cleanText(file.name).slice(0, 60) || 'foto.jpg';
    addChatImage(myName, URL.createObjectURL(blob), fileName, true);
    sendRoom({ type: 'chat-image-start', id, name: fileName, total });
    updateChatImageProgress('Enviando foto…', 0, total);
    for (let n = 0; n < total; n++) {
      sendRoom({ type: 'chat-image-chunk', id, n, data: data.slice(n * CHAT_IMAGE_CHUNK, (n + 1) * CHAT_IMAGE_CHUNK) });
      if (n === total - 1 || (n + 1) % 8 === 0) updateChatImageProgress('Enviando foto… ' + Math.round((n + 1) / total * 100) + '%', n + 1, total);
      if (n + 1 < total) await new Promise((resolve) => setTimeout(resolve, 25));
    }
    sent = true; updateChatImageProgress('Foto enviada', total, total);
  } catch (e) {
    updateChatImageProgress('Falha ao enviar a foto'); toast(e.message || 'Não foi possível enviar a foto.');
  } finally {
    button.disabled = false; button.title = 'Enviar foto';
    chatImageProgressTimer = setTimeout(() => { $('chatImageProgress').hidden = true; }, sent ? 1800 : 4000);
  }
}
$('chatImageBtn').onclick = () => $('chatImageInput').click();
$('chatImageInput').onchange = (e) => { const file = e.target.files && e.target.files[0]; e.target.value = ''; if (file) sendChatImage(file); };
$('chatForm').addEventListener('paste', (e) => {
  const items = Array.from(e.clipboardData && e.clipboardData.items || []);
  const item = items.find((x) => x.kind === 'file' && x.type.startsWith('image/'));
  const file = item && item.getAsFile();
  if (!file) return; // texto continua sendo colado normalmente no campo
  e.preventDefault();
  sendChatImage(file);
});
function chatHistoryPayload() {
  const now = Date.now();
  return { type: 'chat-history', items: chatLog.filter(m => !m.sys && !m.imageUrl && now - m.t < CHAT_TTL).slice(-CHAT_HISTORY).map(m => ({ name: m.me ? myName : m.name, text: m.text, t: m.t })) };
}
// Quem acabou de entrar recebe as últimas mensagens; quem já tinha (troca de anfitrião) ignora, pra não duplicar
function receiveChatHistory(msg) {
  if (chatLog.length || !Array.isArray(msg.items)) return;
  msg.items.slice(-CHAT_HISTORY).forEach((it) => {
    const text = cleanText(it && it.text);
    if (!text) return;
    const now = Date.now();
    const t = Math.min(Number(it.t) || now, now);   // relógio de outra pessoa pode estar adiantado
    if (now - t >= CHAT_TTL) return;
    const m = { name: cleanName(it.name) || 'Participante', text, me: false, t };
    chatLog.push(m); renderChatLine(m);
  });
}

// Apaga as mensagens com mais de 30 minutos. Cada pessoa apaga a própria cópia, então some para todo mundo
// (e quem entra depois não recebe nada mais velho que isso)
function pruneChat() {
  const now = Date.now();
  while (chatLog.length && now - chatLog[0].t >= CHAT_TTL) {
    const m = chatLog.shift();
    if (m.el) m.el.remove();
    if (m.imageUrl) URL.revokeObjectURL(m.imageUrl);
  }
}
setInterval(pruneChat, 30000);

function sendReaction(i) {
  if (!REACTIONS[i] || !peer) return;
  const now = Date.now();
  if (now - lastReactAt < 250) return;
  lastReactAt = now;
  showReaction(i, myName, 'local');
  sendRoom({ type: 'react', i });
}
function receiveReaction(from, msg) {
  if (!Number.isInteger(msg.i) || !REACTIONS[msg.i]) return;
  if (isHost) {
    const now = Date.now();
    if (now - (reactSeen[from] || 0) < 150) return;
    reactSeen[from] = now;
    relay(from, { type: 'react', i: msg.i });
  }
  showReaction(msg.i, nameOf(from), from);
}
function showReaction(i, name, pid) {
  const tile = document.getElementById(pid === 'local' ? 'tile-local' : 'tile-' + pid);
  if (tile) {
    const old = tile.querySelector('.rbubble'); if (old) old.remove();
    const b = document.createElement('span'); b.className = 'rbubble'; b.textContent = REACTIONS[i];
    tile.appendChild(b);
    b.addEventListener('animationend', () => b.remove());
  }
  const layer = $('reactLayer');
  if (layer.children.length >= 40) layer.firstChild.remove();
  const f = document.createElement('div'); f.className = 'fly';
  f.style.left = (8 + Math.random() * 80) + '%';
  f.style.setProperty('--dx', Math.round(Math.random() * 80 - 40) + 'px');
  const e = document.createElement('span'); e.textContent = REACTIONS[i];
  const n = document.createElement('small'); n.textContent = name;
  f.append(e, n);
  layer.appendChild(f);
  f.addEventListener('animationend', () => f.remove());
}

REACTIONS.forEach((em, i) => {
  const b = document.createElement('button');
  b.textContent = em; b.title = 'Reagir ' + em + ' (tecla ' + (i + 1) + ')';
  b.onclick = () => sendReaction(i);
  $('reactBar').appendChild(b);
});
function applyReactBar() {
  document.body.classList.toggle('react-off', !prefs.reactBar);
  $('reactBtn').classList.toggle('on', !!prefs.reactBar);
}
applyReactBar();
$('reactBtn').onclick = () => {
  prefs.reactBar = !prefs.reactBar; savePrefs(); applyReactBar();
  toast(prefs.reactBar ? 'Botões de reação visíveis' : 'Botões de reação escondidos (teclas 1 a 6 continuam funcionando)');
};

$('chatBtn').onclick = () => toggleChat();
$('chatClose').onclick = () => toggleChat(false);
$('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); toggleChat(false); } });
$('chatForm').onsubmit = (e) => {
  e.preventDefault();
  const text = cleanText($('chatInput').value);
  if (!text) return;
  $('chatInput').value = '';
  const cmd = /^\/(\S+)\s*([\s\S]*)$/.exec(text);
  const verb = cmd ? cmd[1].toLowerCase() : '';
  if (verb === 'play' || verb === 'tocar') {
    if (!cmd[2].trim()) { toggleMusicPanel(true); return; }
    queueSearch(cmd[2].trim()).then((ok) => { if (ok) addSysChat('🎵 Você pediu: ' + cmd[2].trim()); });
    return;
  }
  if (verb === 'pular' || verb === 'skip') { if (musicTrack()) { musicCommand({ cmd: 'next' }); toast('⏭ Pulando a música'); } else toast('Nada tocando agora'); return; }
  if (cmd && FX_COMMANDS.includes(verb)) {
    loadExtras().then((x) => x.command(cmd[1].toLowerCase(), cmd[2].trim())).catch(() => toast('Não deu para carregar os extras. Confira a internet.'));
    return;
  }
  addChat(myName, text, true);
  sendRoom({ type: 'chat', text });
};

// ================= extras (sons, roleta, dado, moeda, enquete) =================
// Tudo isso mora em extras/festa.js, que só é baixado quando alguém usa: quem só conversa não carrega nada a mais.
const FX_VER = '23';   // mudou algo em extras/ ou em analise/visual.*: aumente
const FX_COMMANDS = ['ajuda', 'dado', 'moeda', 'roleta', 'enquete', 'som'];
const fxSeen = {};   // anfitrião: peerId -> último extra repassado (segura quem clica sem parar)
const fxModules = {};
function loadModule(file, global) {
  if (!fxModules[file]) {
    fxModules[file] = new Promise((ok, fail) => {
      const sc = document.createElement('script');
      sc.src = 'extras/' + file + '.js?v=' + FX_VER;
      sc.onload = () => window[global] ? ok(window[global].init(fxApi)) : fail();
      sc.onerror = fail;
      document.head.appendChild(sc);
    }).catch((e) => { delete fxModules[file]; throw e; });
  }
  return fxModules[file];
}
const loadExtras = () => loadModule('festa', 'CZFesta');

// ---- atalhos de teclado dos sons (definidos em Extras → Sons → ⌨ Atalhos) ----
// Ficam aqui, e não em extras/festa.js, para valer mesmo antes de alguém abrir os Extras.
// No app de PC viram atalhos do sistema (funcionam jogando, com a janela em segundo plano); no site e no
// Android, só com o CallZinha na frente.
const SOUND_KEYS = 'callzinha.fx.teclas';   // { "ctrl+KeyA": "id-do-som" }
function soundKeys() { try { const m = JSON.parse(localStorage.getItem(SOUND_KEYS) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }
function setSoundKeys(m) { try { localStorage.setItem(SOUND_KEYS, JSON.stringify(m)); } catch (e) {} return syncSoundKeys(); }
// tecla que o app já usa: não dá para virar atalho de som
function reservedKey(k) {
  if (k === prefs.shortcut) return 'é o atalho de mutar';
  if (['KeyF', 'Enter', 'Escape', 'Tab', 'Space', 'Backspace', 'Delete'].includes(k)) return 'o app já usa essa tecla';
  const n = /^Digit(\d)$/.exec(k);
  if (n && Number(n[1]) >= 1 && Number(n[1]) <= REACTIONS.length) return 'é das reações (' + REACTIONS[Number(n[1]) - 1] + ')';
  return '';
}
// "ctrl+shift+KeyA" → "Control+Shift+A" (formato do Electron); null se o app de PC não aceitar essa tecla
function toAccelerator(k) {
  const p = parseShortcut(k);
  const NAMES = { Space: 'Space', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
    Backquote: '`', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec' };
  let key = /^Key([A-Z])$/.test(p.code) ? p.code.slice(3) : /^Digit\d$/.test(p.code) ? p.code.slice(5) : /^F([1-9]|1\d|2[0-4])$/.test(p.code) ? p.code
    : /^Numpad\d$/.test(p.code) ? 'num' + p.code.slice(6) : NAMES[p.code];
  if (!key) return null;
  return [p.ctrl ? 'Control' : '', p.alt ? 'Alt' : '', p.shift ? 'Shift' : '', p.meta ? 'Super' : '', key].filter(Boolean).join('+');
}
let globalSoundKeys = new Set();   // atalhos que o app de PC conseguiu registrar no sistema
let soundKeysOn = false;           // só valem dentro da call
const warnedKeys = new Set();      // tecla que não deu para registrar: avisa uma vez
// a pessoa pode desligar o "segundo plano": aí a tecla só vale com o CallZinha na frente e não é tirada dos outros programas
function soundKeysGlobal() { try { return localStorage.getItem('callzinha.fx.teclas.global') !== '0'; } catch (e) { return true; } }
function setSoundKeysGlobal(on) { try { localStorage.setItem('callzinha.fx.teclas.global', on ? '1' : '0'); } catch (e) {} return syncSoundKeys(); }
function syncSoundKeys() {
  if (!window.czTeclas) return Promise.resolve();
  syncMouseKeys();
  const map = soundKeys(), accs = {};
  if (soundKeysOn && soundKeysGlobal()) for (const k in map) { const a = toAccelerator(k); if (a) accs[a] = k; }
  return window.czTeclas.definir(Object.keys(accs)).then((ok) => {
    globalSoundKeys = new Set((ok || []).map((a) => accs[a]));
    if (!soundKeysOn || !soundKeysGlobal()) return;
    const bad = Object.keys(map).filter((k) => !globalSoundKeys.has(k) && !warnedKeys.has(k));
    bad.forEach((k) => warnedKeys.add(k));
    if (bad.length) notify('⌨ ' + bad.map(shortcutLabel).join(', ') + ': essa tecla só funciona com o CallZinha na frente (outro programa, como o Discord, já usa ela, ou o teclado não deixa). Para funcionar jogando, escolha outra: F1–F12, teclado numérico ou Ctrl/Alt + tecla.', true);
  }).catch(() => {});
}
// ---- botões do mouse como atalho (Mouse1 = meio, Mouse3/Mouse4 = laterais; esquerdo e direito ficam de fora) ----
// No app de PC o sistema avisa o clique até com a janela em segundo plano; no site, só com o CallZinha na frente.
let globalMouse = false;   // o app de PC conseguiu "escutar" o mouse no sistema
function mouseKeyFromEvent(e) { return (e.button === 1 || e.button >= 3) ? 'Mouse' + e.button : ''; }
function syncMouseKeys() {
  if (!window.czTeclas || !window.czTeclas.mouse) return;
  const want = [];
  if (soundKeysOn && soundKeysGlobal() && !capturingSoundKey) for (const k in soundKeys()) { const m = /^Mouse(\d)$/.exec(k); if (m) want.push(Number(m[1])); }
  window.czTeclas.mouse(want).then((ok) => { globalMouse = !!(ok && ok.length); }).catch(() => { globalMouse = false; });
}
if (window.czTeclas && window.czTeclas.aoMouse) window.czTeclas.aoMouse((btn) => { const k = 'Mouse' + btn; if (soundKeys()[k]) playKeySound(k); });
document.addEventListener('mousedown', (e) => {
  if (capturingSoundKey || globalMouse) return;   // com o atalho do sistema ligado, quem toca é ele
  const k = mouseKeyFromEvent(e);
  if (!k || !soundKeys()[k]) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
  e.preventDefault();
  playKeySound(k);
}, true);
function startSoundKeys() { soundKeysOn = true; syncSoundKeys(); }
function playKeySound(k) {
  const id = soundKeys()[k];
  if (!id || !peer || $('callScreen').offsetParent === null) return;
  loadExtras().then((x) => x.command('som', id)).catch(() => {});
}
if (window.czTeclas) window.czTeclas.aoApertar((acc) => { for (const k in soundKeys()) if (toAccelerator(k) === acc) { playKeySound(k); return; } });
let capturingSoundKey = false;
document.addEventListener('keydown', (e) => {
  if (e.repeat || capturingShortcut || capturingSoundKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
  const k = shortcutFromEvent(e);
  if (!soundKeys()[k] || globalSoundKeys.has(k)) return;   // no app de PC, quem toca é o atalho do sistema
  e.preventDefault();
  playKeySound(k);
});
const loadGames = () => loadModule('jogos', 'CZJogos');
function addSysChat(text) {
  const m = { sys: true, text: cleanText(text), t: Date.now() };
  chatLog.push(m);
  if (chatLog.length > CHAT_MAX) chatLog.shift();
  renderChatLine(m);
}
const fxApi = {
  send: (m) => sendRoom(Object.assign({}, m, { type: 'fx' })),
  toast, nameOf, cleanName, cleanText, getAudioCtx, onda, emojify, sysChat: addSysChat,
  layer: () => $('fxLayer'),
  button: () => $('extrasBtn'),
  gamesButton: () => $('gamesBtn'),
  ver: FX_VER,
  fetchVideoInfo: (id) => fetchVideoInfo(id),
  ensureYT: () => loadYTApi(),
  askYTQuality,
  duckMusic: (on) => { musicDucked = !!on; applyMusicVolume(); },
  soundKeys, setSoundKeys, reservedKey, shortcutFromEvent, shortcutLabel,
  pcApp: !!window.czTeclas,
  soundKeysGlobal, setSoundKeysGlobal,
  isGlobalKey: (k) => globalSoundKeys.has(k) || (globalMouse && /^Mouse\d$/.test(k)),
  mouseKeyFromEvent,
  syncSoundKeys,
  // enquanto espera a tecla nova, solta os atalhos do sistema (senão a tecla tocaria o som em vez de ser escolhida)
  captureSoundKey: (on) => {
    capturingSoundKey = !!on;
    if (window.czTeclas) syncMouseKeys();
    if (!window.czTeclas) return;
    if (on) window.czTeclas.definir([]).then(() => { globalSoundKeys = new Set(); }).catch(() => {});
    else syncSoundKeys();
  },
  getPitch: getVoicePitch, setPitch: setVoicePitch,
  getMyPitch: () => minhaVozTom,
  setMyPitch: setMinhaVozTom,
  testing: () => monitorOn,
  testMic: (on) => { if (on) monitorSrc = 'processed'; if (on !== monitorOn) toggleMonitor(on); return monitorOn; },
  myId: () => (peer ? peer.id : 'local'),
  myName: () => myName,
  people: () => [{ id: peer ? peer.id : 'local', name: myName }].concat(Object.keys(remoteNames).filter(isPeerPresent).map((id) => ({ id, name: nameOf(id) }))),
  closeOthers: () => {
    if (!$('musicPanel').classList.contains('closed')) toggleMusicPanel(false);
    if (window.innerWidth < 700 && !(chatDocked && !theater) && chatOpen()) toggleChat(false);
  },
};
function receiveFx(from, msg) {
  if (typeof msg.k !== 'string') return;
  const game = msg.k === 'g';
  try { if (JSON.stringify(msg).length > (game ? 8000 : 1500)) return; } catch (e) { return; }
  if (isHost) {
    const now = Date.now();
    const key = (game ? 'g:' : '') + from;
    if (now - (fxSeen[key] || 0) < (game ? 40 : 200)) return;
    fxSeen[key] = now;
    relay(from, msg);
  }
  if (game && msg.g === 'mira' && !window.CZJogoMira) return;   // pontuação da Mira: quem não está com ela aberta não carrega nada
  (game ? loadGames() : loadExtras()).then((x) => x.receive(from, msg)).catch(() => {});
}
$('gamesBtn').onclick = () => {
  const b = $('gamesBtn');
  b.classList.add('loading');
  loadGames().then((x) => x.toggle()).catch(() => toast('Não deu para carregar os jogos. Confira a internet.')).then(() => b.classList.remove('loading'));
};
$('extrasBtn').onclick = () => {
  const b = $('extrasBtn');
  b.classList.add('loading');
  loadExtras().then((x) => x.toggle()).catch(() => toast('Não deu para carregar os extras. Confira a internet.')).then(() => b.classList.remove('loading'));
};

// Mouse parado por 2,5 s: some com as reações, os botões da tela cheia e o cursor
let idleTimer = null, wasIdle = false;
// No celular o navegador deixa o último botão tocado "com o mouse em cima" para sempre: só conta hover de mouse de verdade
const realHover = window.matchMedia ? window.matchMedia('(hover: hover)') : { matches: true };
function wake() {
  wasIdle = document.body.classList.contains('idle');
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (document.activeElement === $('chatInput') || (realHover.matches && document.querySelector('#reactBar:hover, #chatPanel:hover, #musicPanel:hover, .tile-actions:hover, .vol-control:hover'))) { wake(); return; }
    document.body.classList.add('idle');
  }, 2500);
}
['mousemove', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
wake();
// Tela cheia no celular: tocar no vídeo mostra os controles; tocar de novo esconde na hora
document.addEventListener('pointerup', (e) => {
  if (!theater || e.pointerType === 'mouse' || !theater.tile.contains(e.target)) return;
  if (e.target.closest('button, input, label, .vol-control, #chatPanel, #reactBar')) return;
  if (!wasIdle) { clearTimeout(idleTimer); document.body.classList.add('idle'); }
});

// ================= avatares: 24 heróis originais (desenhados aqui, não são personagens de editoras), foto ou iniciais =================
// O avatar fica guardado no aparelho (prefs.avatar) e vai para a sala junto com o nome: 'h:N' (herói) ou uma foto pequena em JPEG.
const HEROES = [
  ['Relâmpago', '#1d3b7a', '#e8b400', '#b81d24', '#2a1a10', 'bolt'],   ['Capitã Estrela', '#7a1d2b', '#1f4fa8', '#1f4fa8', '#e2b04a', 'star'],
  ['Sombra Noturna', '#151a2b', '#2b2f3d', '#0b0d14', '#0b0d14', 'moon'], ['Fênix', '#7a2e0e', '#d9531e', '#f2b134', '#c2410c', 'flame'],
  ['Muralha', '#2f4a2a', '#5a7d3a', '#3a3f2a', '#3b2a1a', 'shield'],     ['Tsunami', '#0d4a5a', '#1aa0b8', '#0d4a5a', '#2a1a10', 'wave'],
  ['Pantera', '#1a1a1f', '#3b2d4f', '#141018', '#141018', 'claw'],       ['Coruja', '#3a2a1a', '#7a5a2a', '#4a3520', '#6b4a2a', 'eye'],
  ['Cometa', '#2a1a5a', '#6a3fd1', '#ffffff', '#f2f2f2', 'star'],        ['Trovão', '#3a3a4a', '#7f8a9a', '#2a2f3a', '#e8e8e8', 'bolt'],
  ['Raposa', '#5a2a0e', '#d97a1e', '#5a2a0e', '#c2410c', 'leaf'],        ['Vespa', '#3a3200', '#e8c400', '#1a1a1a', '#1a1a1a', 'diamond'],
  ['Aurora', '#0e3a3a', '#2fc7a0', '#7a3fd1', '#f2c7e0', 'crown'],       ['Ciclone', '#1a3a4a', '#5ab0d9', '#1a3a4a', '#2a2a2a', 'wave'],
  ['Faísca', '#4a1a1a', '#e83a3a', '#f2b134', '#f2b134', 'bolt'],        ['Geada', '#1a3a5a', '#bfe6ff', '#5ab0d9', '#ffffff', 'diamond'],
  ['Vulcão', '#3a1408', '#a3290e', '#1a0a05', '#1a0a05', 'flame'],       ['Lua Negra', '#120f24', '#3a2f6a', '#0b0a14', '#cfc7ff', 'moon'],
  ['Escudo', '#0e2a5a', '#c7cdd8', '#b81d24', '#3b2a1a', 'shield'],      ['Falcão', '#2a1f14', '#8a6a3a', '#3a2a1a', '#3a2a1a', 'eye'],
  ['Nebulosa', '#2a0e3a', '#b03fd1', '#3a0e5a', '#ff8ad8', 'star'],      ['Titã', '#3a2a0e', '#b08a3a', '#5a3a0e', '#2a1a0e', 'crown'],
  ['Viúva Escarlate', '#2a0a10', '#1a1a1f', '#b81d24', '#b81d24', 'heart'], ['Guardião Verde', '#0e2a14', '#2a8a3a', '#0e3a1a', '#1a1a10', 'leaf']
];
const HERO_SKIN = ['#f1c7a3', '#d9a27c', '#a86b4a', '#7a4a32', '#f5d6b8'];
const EMBLEM = {
  bolt: 'M34 46 L28 54 H32 L30 61 L37 52 H33 L35 46 Z',
  star: 'M32 45 L34.4 50.2 L40 50.8 L35.8 54.4 L37 60 L32 57.2 L27 60 L28.2 54.4 L24 50.8 L29.6 50.2 Z',
  moon: 'M35 46 A7 7 0 1 0 35 60 A5.5 5.5 0 1 1 35 46 Z',
  flame: 'M32 45 C36 50 38 53 36 57 C35 59.5 33.5 61 32 61 C29 61 27 58.5 27.5 55.5 C28 53 30 52 30.5 49 C32 51 33 52 33 54 C34 52 34 49 32 45 Z',
  shield: 'M32 45 L39 47.5 V53 C39 57 36 59.5 32 61 C28 59.5 25 57 25 53 V47.5 Z',
  wave: 'M24 55 C26 51 29 51 31 54 C33 57 36 57 38 53 L40 53 C38 59 33 60 30 57 C28 55 26 55 25 57 Z',
  claw: 'M27 46 L29 60 M32 45 L32 61 M37 46 L35 60',
  eye: 'M24 53 C28 47 36 47 40 53 C36 59 28 59 24 53 Z M32 50.5 A2.5 2.5 0 1 0 32 55.5 A2.5 2.5 0 1 0 32 50.5 Z',
  leaf: 'M26 59 C26 50 31 46 39 46 C39 54 35 59 26 59 Z M27 58 L35 50',
  diamond: 'M32 45 L39 53 L32 61 L25 53 Z',
  crown: 'M25 58 L26 49 L29.5 53 L32 47 L34.5 53 L38 49 L39 58 Z',
  heart: 'M32 60 C25 55 24 51 26.5 48.5 C28.5 46.5 31 47.5 32 49.5 C33 47.5 35.5 46.5 37.5 48.5 C40 51 39 55 32 60 Z'
};
function heroSVG(n) {
  const [, bg, suit, mask, hair, emb] = HEROES[n];
  const skin = HERO_SKIN[n % HERO_SKIN.length];
  const stroke = emb === 'claw';
  return '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="' + bg + '"/>'
    + '<path d="M8 64 C10 46 21 41 32 41 C43 41 54 46 56 64 Z" fill="' + suit + '"/>'
    + '<circle cx="32" cy="27" r="13" fill="' + skin + '"/>'
    + '<path d="M19 26 C19 12 45 12 45 26 C42 19 22 19 19 26 Z" fill="' + hair + '"/>'
    + '<path d="M18.5 25 Q32 20 45.5 25 L45 30.5 Q32 26.5 19 30.5 Z" fill="' + mask + '"/>'
    + '<ellipse cx="26" cy="27.3" rx="3.2" ry="1.7" fill="#fff"/><ellipse cx="38" cy="27.3" rx="3.2" ry="1.7" fill="#fff"/>'
    + '<path d="M28 34.5 Q32 37 36 34.5" stroke="#5a3a2a" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
    + '<path d="' + EMBLEM[emb] + '" ' + (stroke ? 'stroke="#f2f2f2" stroke-width="2.2" stroke-linecap="round" fill="none"' : 'fill="#f6f1e4"') + '/></svg>';
}
const remoteAvatars = {};
function cleanAvatar(av) {
  av = String(av || '');
  const m = /^h:(\d{1,2})$/.exec(av);
  if (m && Number(m[1]) < HEROES.length) return av;
  if (av.startsWith('p:data:image/jpeg;base64,') && av.length < 60000 && /^[A-Za-z0-9+/=]+$/.test(av.slice(25))) return av;
  return '';
}
function avatarMarkup(av) {
  av = cleanAvatar(av);
  if (av.startsWith('h:')) return heroSVG(Number(av.slice(2)));
  if (av.startsWith('p:')) return '<img alt="" src="' + av.slice(2) + '">';
  return '';
}
function setRemoteAvatar(pid, av) {
  const v = cleanAvatar(av);
  if ((remoteAvatars[pid] || '') === v) return;
  remoteAvatars[pid] = v;
  updateTileName(pid);
}
function renderAvatarPreview() {
  const p = $('avatarPreview'), pic = avatarMarkup(prefs.avatar);
  if (pic) p.innerHTML = pic; else p.textContent = initials($('nameInput').value.trim() || prefs.name || '?');
  document.querySelectorAll('#avatarGrid .avopt').forEach((b) => b.classList.toggle('sel', prefs.avatar === 'h:' + b.dataset.n));
}
function setMyAvatar(av) {
  prefs.avatar = cleanAvatar(av); savePrefs();
  renderAvatarPreview();
  const tile = $('tile-local'); if (tile) setTileName(tile, myName, prefs.avatar);
  sendMyName();
  if (isHost && peer) broadcastRoster();
}
HEROES.forEach((hero, n) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'avopt'; b.dataset.n = n;
  b.innerHTML = heroSVG(n); b.append(hero[0]);
  b.onclick = () => { setMyAvatar('h:' + n); $('avatarModal').hidden = true; };
  $('avatarGrid').appendChild(b);
});
// foto: recorta o meio em quadrado e reduz para 128x128 (fica leve para mandar para a sala)
$('avatarFile').onchange = async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 128;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128);
    let url = c.toDataURL('image/jpeg', 0.8);
    if (url.length > 55000) url = c.toDataURL('image/jpeg', 0.5);
    setMyAvatar('p:' + url); $('avatarModal').hidden = true;
  } catch (err) { toast('Não consegui usar essa imagem. Tente outra.'); }
};
$('avatarNone').onclick = () => { setMyAvatar(''); $('avatarModal').hidden = true; };
const openAvatarPicker = () => { renderAvatarPreview(); $('avatarModal').hidden = false; };
$('avatarPick').onclick = openAvatarPicker;
$('setAvatarBtn').onclick = openAvatarPicker;
$('avatarClose').onclick = () => { $('avatarModal').hidden = true; };
$('avatarModal').addEventListener('click', (e) => { if (e.target === $('avatarModal')) $('avatarModal').hidden = true; });
$('nameInput').addEventListener('input', renderAvatarPreview);
renderAvatarPreview();

// ================= sons gerados na hora: o "plim" de entrada e saída, os dos jogos e os dos extras =================
// Toca um ciclo da onda, repetido: menos de 2 KB, que somem depois. Um OscillatorNode faria uma tabela de 0,6 MB por tipo de onda, e ela fica na memória até a chamada acabar.
// Vai de a até z hertz em d segundos, a partir de t. Para mexer no tom por fora: cada hertz vale o.buffer.duration no playbackRate.
const HARMONICOS = {   // quanto entra de cada um: as mesmas ondas, na mesma altura, do OscillatorNode
  square: (k) => (k % 2) * 1.08 / k, sawtooth: (k) => (k % 2 ? 0.54 : -0.54) / k, triangle: (k) => (k % 2) * (2 - k % 4) * 0.81 / (k * k),
};
function onda(ctx, tipo, a, z, t, d, reta) {
  const n = Math.round(ctx.sampleRate / Math.max(a, z)), b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0), o = ctx.createBufferSource(), r = o.playbackRate, h = HARMONICOS[tipo];
  for (let k = 1; k < (h ? n / 2 : 2); k++) for (let i = 0; i < n; i++) c[i] += (h ? h(k) : 1) * Math.sin(2 * Math.PI * k * i / n);
  o.buffer = b; o.loop = true; r.value = a * b.duration;
  if (z !== a) { r.setValueAtTime(a * b.duration, t); r[reta ? 'linearRampToValueAtTime' : 'exponentialRampToValueAtTime'](z * b.duration, t + d); }
  return o;
}
function playCue(up) {
  if (!prefs.sounds) return;
  try {
    const ctx = getAudioCtx(), t = ctx.currentTime, o = onda(ctx, 'sine', up ? 660 : 880, up ? 990 : 520, t, 0.18, true), g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.32);
  } catch (e) {}
}

// ================= controles do anfitrião (quem abriu a sala): mutar ou tirar alguém =================
// Só o anfitrião manda; o convidado só obedece se a mensagem veio do anfitrião.
function hostMute(pid) {
  if (!isHost) return;
  safeSend(hostConns[pid], { type: 'host-mute' });
  toast(nameOf(pid) + ' foi mutado');
}
function hostKick(pid) {
  if (!isHost || !confirm('Tirar ' + nameOf(pid) + ' da sala?')) return;
  safeSend(hostConns[pid], { type: 'kick' });
  setTimeout(() => { const c = hostConns[pid]; try { if (c) c.close(); } catch (e) {} }, 500);
  toast(nameOf(pid) + ' foi tirado da sala');
}

// ================= compartilhar só o áudio =================
// O navegador só libera o som de outra aba/programa junto com uma tela: a imagem é descartada na hora e só o som vai para a sala.
let audioShareStream = null;
async function toggleAudioShare() {
  if (audioShareStream) { stopAudioShare(); return; }
  if (sharingScreen) { toast('Você já está compartilhando a tela. O som dela vai junto se você marcou "Compartilhar áudio".'); return; }
  let s;
  // A janela de escolha já abre em "Janela": escolhendo um programa (Spotify, jogo), vai só o som dele.
  // Tela inteira = som do PC todo; aba do navegador = som só daquela aba.
  try { s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'window' }, audio: Object.assign({}, SCREEN_AUDIO), systemAudio: 'include', windowAudio: 'window', selfBrowserSurface: 'exclude' }); }
  catch (e) {
    if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return;   // usuário cancelou
    try { s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); } catch (e2) { return; }   // navegador não aceitou as opções
  }
  const at = s.getAudioTracks()[0];
  const vt = s.getVideoTracks()[0];
  const surface = vt && vt.getSettings ? vt.getSettings().displaySurface : '';
  s.getVideoTracks().forEach((t) => t.stop());
  if (!at) {
    toast(surface === 'window' ? 'Este navegador não manda o som de uma janela sozinha. Escolha a aba (no Chrome) ou a tela inteira.' : 'Faltou marcar "Compartilhar áudio" na janela. Tente de novo.');
    return;
  }
  audioShareStream = s;
  connectScreenAudio(at);
  $('audioShareBtn').classList.add('active');
  toast(surface === 'monitor' ? 'Compartilhando o som do PC inteiro. Para mandar só um programa, escolha a janela dele.' : 'Compartilhando só o áudio');
  at.onended = () => { if (audioShareStream === s) stopAudioShare(); };
}
function stopAudioShare(quiet) {
  const s = audioShareStream; audioShareStream = null;
  if (s) s.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  disconnectScreenAudio();
  $('audioShareBtn').classList.remove('active');
  if (!quiet) toast('Parou de compartilhar o áudio');
}
$('audioShareBtn').onclick = toggleAudioShare;

// ================= vídeo do YouTube grande no palco (cada um escolhe para si) =================
function toggleYtStage(force) {
  const on = typeof force === 'boolean' ? force : !document.body.classList.contains('yt-stage');
  if (on && !musicTrack()) { toast('Cole um link do YouTube no painel de música primeiro.'); return; }
  if (on) ensureYT();
  document.body.classList.toggle('yt-stage', on); scheduleSpeakers();
  $('musicStageBtn').classList.toggle('on', on);
  if (on) toggleMusicPanel(false); else renderMusic();
}
$('musicStageBtn').onclick = () => toggleYtStage();
$('musicStageClose').onclick = () => toggleYtStage(false);

window.onbeforeunload = () => { if (peer) peer.destroy(); };
window.addEventListener('pagehide', () => { if (peer) peer.destroy(); }); // celular: libera o ID da sala mais rápido
// PWA: registra o service worker (só em https ou localhost) para o app poder ser instalado. Dentro do app nativo não precisa.
// ================= app de Android: avisa quando sai versão nova =================
// O Android não deixa um app fora da Play Store se instalar sozinho: mostramos um aviso com o link do APK novo.
// (No PC quem cuida disso é o próprio app, ver electron/main.js.)
// Versão do CallZinha: sobe junto com o package.json a cada versão nova (o build dos apps confere e iguala)
const APP_VERSION = '1.42.0';
$('appVersion').textContent = 'v' + APP_VERSION + ' · ' + (window.Capacitor ? 'app Android' : location.protocol === 'app:' ? 'app de PC' : 'site');
// Pop-up discreto de versão nova (PC e Android): ponto aqua que pulsa, texto curto, um botão e o X
// O botão #updBtn, no topo da sala, fica enquanto houver versão nova: quem fechou ou não viu o aviso abre de novo por ele
function offerUpdate(o, quiet) {
  const b = $('updBtn');
  b.hidden = false; b.title = o.text + ': clique para atualizar'; b.setAttribute('aria-label', b.title);
  b.onclick = () => showUpdatePop(o);
  if (!quiet) showUpdatePop(o);
}
function showUpdatePop(o) {
  const old = $('updatePop'); if (old) old.remove();
  const pop = document.createElement('div');
  pop.id = 'updatePop'; pop.setAttribute('role', 'status');
  const dot = document.createElement('i'); dot.className = 'up-dot'; dot.setAttribute('aria-hidden', 'true');
  const txt = document.createElement('span'); txt.className = 'up-txt'; txt.textContent = o.text;
  const act = document.createElement(o.href ? 'a' : 'button'); act.className = 'up-act'; act.textContent = o.label; if (o.actTitle) act.title = o.actTitle;
  if (o.href) { act.href = o.href; act.target = '_blank'; act.rel = 'noopener'; }
  else { act.type = 'button'; act.onclick = () => { act.disabled = true; o.onAct(); }; }
  const x = document.createElement('button'); x.type = 'button'; x.className = 'up-x'; x.title = o.closeTitle; x.setAttribute('aria-label', o.closeTitle);
  x.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>';
  x.onclick = () => { if (o.onClose) o.onClose(); pop.remove(); };
  pop.append(dot, txt, act, x);
  // Na call ele fica no espaço dos avisos acima da barra (não cobre ninguém); na tela inicial, no canto
  const inCall = $('callScreen').style.display === 'flex';
  pop.classList.toggle('in-call', inCall);
  (inCall ? $('popSlot') : document.body).appendChild(pop);
}
// App de PC: o próprio app baixa a versão nova (electron/main.js) e avisa aqui quando ela está pronta
if (window.czUpdate) window.czUpdate.aoPronto((v) => offerUpdate({
  text: 'Versão ' + v + ' pronta', label: 'Reiniciar', actTitle: 'Fecha e abre o app já atualizado. Se estiver numa sala, dá para voltar a ela com um clique.',
  onAct: () => window.czUpdate.reiniciar(),
  closeTitle: 'Depois: instala quando você fechar o app'
}));
(function checkAndroidUpdate() {
  const C = window.Capacitor;
  if (!C || !C.getPlatform || C.getPlatform() !== 'android') return;
  const newer = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  };
  let timer = 0;
  const check = async () => {
    let latest;
    try {
      const r = await fetch('https://api.github.com/repos/erosxv/JANEMBA/releases/latest', { cache: 'no-store' });
      if (!r.ok) return;
      latest = String((await r.json()).tag_name || '').replace(/^v/, '');
    } catch (e) { return; }
    if (!/^\d+\.\d+\.\d+$/.test(latest) || !newer(latest, APP_VERSION)) return;
    clearInterval(timer);   // já avisou: para de procurar
    let skip = '';
    try { skip = localStorage.getItem('callzinha.skipUpdate') || ''; } catch (e) {}
    offerUpdate({
      text: 'Versão ' + latest + ' disponível', label: 'Baixar',
      href: 'https://github.com/erosxv/JANEMBA/releases/latest/download/CallZinha.apk',
      closeTitle: 'Agora não',
      onClose: () => { try { localStorage.setItem('callzinha.skipUpdate', latest); } catch (e) {} }
    }, skip === latest);   // já disse "Agora não": só o botão na sala, sem o aviso
  };
  setTimeout(check, 3000);
  timer = setInterval(check, 15 * 60 * 1000);
})();

if ('serviceWorker' in navigator && !window.Capacitor && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
