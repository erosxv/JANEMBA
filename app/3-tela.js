// CallZinha — compartilhamento de tela. Os arquivos de app/ rodam em ordem (1 → 7) e dividem as mesmas variáveis globais.
// ---- Compartilhamento de tela ----
function screenMaxBitrate() {
  // Teto (não meta): o WebRTC ajusta sozinho conforme a banda disponível. ~0,08 bit/pixel/quadro, até 40 Mbps (4K a 60 fps).
  const t = screenStream && screenStream.getVideoTracks()[0];
  const s = (t && t.getSettings) ? t.getSettings() : {};
  const res = Number(prefs.res), fps = Number(prefs.fps) || 30;
  const w = s.width || (res ? Math.round(res * 16 / 9) : 1920), h = s.height || res || 1080;
  const outH = res ? Math.min(h, res) : h, outW = Math.round(w * outH / h);
  return Math.round(Math.max(0.5e6, Math.min(40e6, outW * outH * fps * 0.08)));
}

function senderOf(call, kind) {
  const pc = call && call.peerConnection;
  if (!pc || !pc.getSenders) return null;
  return pc.getSenders().find((s) => s.track && s.track.kind === kind) || null;
}

// Celular que assiste uma tela grande por muito tempo pode estourar a memória do navegador
// (no iPhone aparece "esta página foi recarregada devido a um problema"): para ele vai no máximo 720p, 24 fps e 2,5 Mbps.
// Ligação via servidor TURN (gasta a cota de 1.000 GB/mês): a tela vai com no máximo 3 Mbps
const RELAY_SCREEN_BITRATE = 3e6;
const PHONE_SCREEN = { height: 720, fps: 24, bitrate: 2.5e6 };

// 60% do upload informado nos Ajustes, dividido entre quem assiste (a internet de envio é uma só)
function uploadShare() { return Math.max(0.5e6, (Number(prefs.upload) || 10) * 1e6 * 0.6 / Math.max(1, Object.keys(calls).length)); }

// Acima de 1080p a 30 fps o H264 rende bem mais que o VP8 padrão, e com placa de vídeo é ela que comprime.
// Troca o formato sem refazer a ligação; navegador que não sabe fazer isso continua no padrão.
async function setScreenCodec(sender, heavy) {
  try {
    const p = sender.getParameters(), e = p.encodings && p.encodings[0];
    if (!e) return;
    const c = heavy && (p.codecs || []).find((x) => /^video\/h264$/i.test(x.mimeType) && /packetization-mode=1/.test(x.sdpFmtpLine || ''));
    if (!c && !e.codec) return;
    if (c) e.codec = { mimeType: c.mimeType, clockRate: c.clockRate, sdpFmtpLine: c.sdpFmtpLine }; else delete e.codec;
    await sender.setParameters(p);
  } catch (e) {}
}

// Parâmetros de envio por chamada: áudio com prioridade alta; vídeo com teto de bitrate/FPS e preferência nitidez×fluidez
async function applySenderParams(call) {
  try {
    const a = senderOf(call, 'audio');
    if (a) {
      const p = a.getParameters();
      if (p.encodings && p.encodings.length) {
        p.encodings[0].priority = 'high'; p.encodings[0].networkPriority = 'high';
        await a.setParameters(p);
      }
    }
  } catch (e) {}
  try {
    const v = senderOf(call, 'video');
    if (v && sharingScreen) {
      const p = v.getParameters();
      if (p.encodings && p.encodings.length) {
        const mob = !!(peerStates[call.peer] && peerStates[call.peer].mob);
        const st = screenStream && screenStream.getVideoTracks()[0] ? screenStream.getVideoTracks()[0].getSettings() : {};
        const fps = Number(prefs.fps) || 30;
        let cap = Math.min(screenMaxBitrate(), uploadShare());
        if (call._relay) cap = Math.min(cap, RELAY_SCREEN_BITRATE);
        p.encodings[0].maxBitrate = mob ? Math.min(cap, PHONE_SCREEN.bitrate) : cap;
        p.encodings[0].maxFramerate = mob ? Math.min(fps, PHONE_SCREEN.fps) : fps;
        const sourceHeight = st.height || 1080;
        const targetHeight = Math.min(sourceHeight, Number(prefs.res) || sourceHeight, mob ? PHONE_SCREEN.height : Infinity);
        p.encodings[0].scaleResolutionDownBy = targetHeight > 0 && sourceHeight > targetHeight ? sourceHeight / targetHeight : 1;
        p.encodings[0].priority = 'low'; p.encodings[0].networkPriority = 'low'; // se a rede apertar, o áudio vence a tela
        try { p.degradationPreference = prefs.screenMode === 'motion' ? 'maintain-framerate' : 'maintain-resolution'; } catch (e) {}
        await v.setParameters(p);
        await setScreenCodec(v, !mob && sharingKind !== 'webcam' && targetHeight * fps > 1080 * 30);
      }
    }
  } catch (e) {}
}
function applySenderParamsAll() { Object.keys(calls).forEach((id) => applySenderParams(calls[id])); }

async function setVideoOnCalls(track) {
  const jobs = [];
  for (const id of Object.keys(calls)) {
    const pc = calls[id].peerConnection;
    if (!pc) continue;
    const sender = pc.getSenders().find((s) => (s.track && s.track.kind === 'video') || (pc.getTransceivers().some((t) => t.sender === s && t.receiver.track.kind === 'video')));
    if (sender) jobs.push(sender.replaceTrack(track).catch(() => {}));
  }
  await Promise.all(jobs);
}

// Sistema/aba → entra no MESMO destino de áudio do microfone (continua sendo uma única faixa de áudio)
let screenAudioSrc = null, screenAudioGain = null, screenAudioTrack = null;
// Som do computador inteiro = tudo que sai das caixas, inclusive a voz de quem está na call tocando aqui.
// restrictOwnAudio pede ao navegador para tirar o som desta aba da captura; sem isso a pessoa se ouve de volta.
const SCREEN_AUDIO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true };
// Navegador/app que não conseguiu tirar o som da call (ex.: app de PC, que pega o som do Windows inteiro):
// liga o cancelamento de eco, que usa o som da call como referência e apaga a voz dos outros da captura.
async function guardOwnAudio(track) {
  const st = track.getSettings ? track.getSettings() : {};
  if (st.restrictOwnAudio === true) return;
  try { await track.applyConstraints({ echoCancellation: true, noiseSuppression: false, autoGainControl: false }); } catch (e) {}
}
function connectScreenAudio(track) {
  guardOwnAudio(track);
  dropScreenAudioNodes();
  screenAudioTrack = track;
  track.onended = () => {
    if (screenAudioTrack !== track) return;
    if (screenStream) screenStream.removeTrack(track);
    disconnectScreenAudio(); updateScreenInfo(); updateShareTuneUI();
  };
  ensureAudioGraph();
  const ctx = getAudioCtx();
  screenAudioSrc = ctx.createMediaStreamSource(new MediaStream([track]));
  screenAudioGain = ctx.createGain();
  screenAudioGain.gain.value = 1;
  screenAudioSrc.connect(screenAudioGain); screenAudioGain.connect(screenDest);   // vai na faixa do som da tela, separada da voz
  screenAudioGain.connect(compatDest);                                             // e misturado na voz, para quem tem versão antiga
  screenAudioChanged();
}
function disconnectScreenAudio() {
  if (screenAudioTrack) screenAudioTrack.onended = null;
  screenAudioTrack = null;
  dropScreenAudioNodes();
  screenAudioChanged();
}
function dropScreenAudioNodes() {
  try { if (screenAudioSrc) screenAudioSrc.disconnect(); } catch (e) {}
  try { if (screenAudioGain) screenAudioGain.disconnect(); } catch (e) {}
  screenAudioSrc = screenAudioGain = null;
}
// O som da tela é a 2ª faixa de áudio de cada ligação (a 1ª é a voz). A faixa só é enviada enquanto há som da tela:
// fora disso a ligação a deixa vazia e não gasta internet. Quem ouve é avisado pelo estado (sau) para mostrar o controle.
function audioSenders(call) {
  const pc = call && call.peerConnection;
  if (!pc || !pc.getTransceivers) return {};
  const tr = pc.getTransceivers()
    .filter((t) => t.mid !== null && t.receiver && t.receiver.track && t.receiver.track.kind === 'audio')
    .sort((a, b) => Number(a.mid) - Number(b.mid));
  return { voice: tr[0] ? tr[0].sender : null, screen: tr[1] ? tr[1].sender : null };
}
// Quem está numa versão antiga (não avisa "sas") não separa as duas faixas: para ele o som da tela segue misturado na voz,
// como sempre foi. Para as versões novas, o som da tela vai na faixa própria e a voz continua limpa.
function syncScreenAudioSender(call) {
  const { voice, screen } = audioSenders(call);
  const separate = !!(peerStates[call.peer] && peerStates[call.peer].sas);
  if (voice) {
    const want = (screenAudioSrc && !separate && compatDest) ? compatDest.stream.getAudioTracks()[0] : micOutputStream.getAudioTracks()[0];
    if (want && voice.track !== want) voice.replaceTrack(want).catch(() => {});
  }
  if (screen) {
    const want = (screenAudioSrc && separate && screenOutStream) ? screenOutStream.getAudioTracks()[0] : null;
    if (screen.track !== want) screen.replaceTrack(want).catch(() => {});
  }
}
function screenAudioChanged() {
  Object.keys(calls).forEach((id) => syncScreenAudioSender(calls[id]));
  sendMyState();
}

function screenConstraints() {
  const res = Number(prefs.res), fps = Number(prefs.fps) || 30;
  const video = { frameRate: { ideal: fps, max: fps } };
  if (res) { const w = Math.round(res * 16 / 9); video.width = { ideal: w, max: w }; video.height = { ideal: res, max: res }; }
  const opts = { video, audio: false, surfaceSwitching: 'include', selfBrowserSurface: 'exclude' };
  if (prefs.screenAudio) {
    opts.audio = Object.assign({}, SCREEN_AUDIO);
    opts.systemAudio = 'include';
    opts.windowAudio = 'window';   // compartilhando uma janela: só o som daquele programa, não o do PC inteiro
  }
  return opts;
}

function describeScreen() {
  const t = screenStream && screenStream.getVideoTracks()[0];
  if (!t || !t.getSettings) return '';
  const s = t.getSettings();
  let txt = (s.width && s.height) ? s.width + '×' + s.height : '';
  if (s.frameRate) txt += ' a ' + Math.round(s.frameRate) + ' fps';
  const au = screenStream.getAudioTracks().length ? ' · com áudio' : (prefs.screenAudio ? ' · sem áudio (o navegador não enviou)' : '');
  return txt + au;
}

async function startScreenShare() {
  if (audioShareStream) stopAudioShare(true);
  try {
    try { screenStream = await navigator.mediaDevices.getDisplayMedia(screenConstraints()); }
    catch (e) {
      if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return; // usuário cancelou
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });  // navegador não aceitou as opções: tenta o básico
    }
  } catch (e) { return; }
  const vt = screenStream.getVideoTracks()[0];
  try { vt.contentHint = prefs.screenMode === 'motion' ? 'motion' : 'detail'; } catch (e) {}
  sharingScreen = true;
  const viewers = Object.keys(calls).length;
  if (viewers >= 5) notify('Sua tela vai para ' + viewers + ' pessoas ao mesmo tempo. Se travar, baixe a resolução ou os FPS nos Ajustes.', true);
  const localVideo = document.querySelector('#tile-local video');
  localVideo.srcObject = new MediaStream([vt]);
  localVideo.classList.add('has-video');
  $('tile-local').classList.add('has-screen');
  $('screenBtn').classList.add('active');
  $('swapScreenBtn').classList.add('show');
  const at = screenStream.getAudioTracks()[0];
  if (at) connectScreenAudio(at);
  await setVideoOnCalls(vt);
  applySenderParamsAll();
  sendMyState();
  updateScreenInfo();
  updateShareTuneUI();
  applyLayout();
  toast("Compartilhando sua tela " + describeScreen());
  // O usuário pode parar pelo botão do próprio navegador ("Parar compartilhamento"): trata igual
  vt.onended = () => { if (screenStream && screenStream.getVideoTracks()[0] === vt) stopScreenShare(); };
}

async function stopScreenShare() {
  if (!sharingScreen && !screenStream) return;
  const old = screenStream;
  sharingScreen = false;
  screenStream = null;
  disconnectScreenAudio();
  if (old) old.getTracks().forEach(t => { t.onended = null; t.stop(); });
  const localVideo = document.querySelector('#tile-local video');
  if (theater && theater.tile.id === 'tile-local') exitTheater();
  localVideo.srcObject = null;
  localVideo.classList.remove('has-video');
  $('tile-local').classList.remove('has-screen');
  $('screenBtn').classList.remove('active');
  $('swapScreenBtn').classList.remove('show');
  await setVideoOnCalls(getPlaceholderVideoTrack());
  sendMyState();
  updateScreenInfo();
  updateShareTuneUI();
  applyLayout();
  toast("Parou de compartilhar a tela");
}

$('screenBtn').onclick = async () => {
  if (!sharingScreen) await startScreenShare(); else await stopScreenShare();
};

// Trocar o que está sendo compartilhado sem parar: escolhe outra tela, janela ou aba e a imagem troca na hora.
// Os outros não veem a tela sumir; se cancelar a escolha, continua a de antes.
async function switchScreenShare() {
  if (!sharingScreen) { await startScreenShare(); return; }
  let next;
  try {
    try { next = await navigator.mediaDevices.getDisplayMedia(screenConstraints()); }
    catch (e) {
      if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return; // cancelou: segue a tela de antes
      next = await navigator.mediaDevices.getDisplayMedia({ video: true });
    }
  } catch (e) { return; }
  if (!sharingScreen) { next.getTracks().forEach((t) => t.stop()); return; } // parou enquanto escolhia
  const old = screenStream;
  const vt = next.getVideoTracks()[0];
  try { vt.contentHint = prefs.screenMode === 'motion' ? 'motion' : 'detail'; } catch (e) {}
  screenStream = next;
  document.querySelector('#tile-local video').srcObject = new MediaStream([vt]);
  const at = next.getAudioTracks()[0];
  if (at) connectScreenAudio(at); else disconnectScreenAudio();
  await setVideoOnCalls(vt);
  if (old) old.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  applySenderParamsAll();
  updateScreenInfo();
  updateShareTuneUI();
  toast('Tela trocada ' + describeScreen());
  vt.onended = () => { if (screenStream && screenStream.getVideoTracks()[0] === vt) stopScreenShare(); };
}
$('swapScreenBtn').onclick = switchScreenShare;

// Mudou resolução/FPS/prioridade enquanto compartilha: aplica na hora
async function applyScreenSettingsLive() {
  if (!sharingScreen || !screenStream) return;
  const vt = screenStream.getVideoTracks()[0];
  if (!vt) return;
  try { vt.contentHint = prefs.screenMode === 'motion' ? 'motion' : 'detail'; } catch (e) {}
  const c = screenConstraints().video;
  try { await vt.applyConstraints(c); } catch (e) { /* algumas fontes não aceitam mudar no meio: vale na próxima vez */ }
  applySenderParamsAll();
  updateScreenInfo();
}
function updateScreenInfo() {
  const el = $('screenNow');
  if (el) el.textContent = sharingScreen ? 'Em uso agora: ' + (describeScreen() || '—') : '';
  updateShareTuneUI();
}

function shareQualityValue() {
  const k = Number(prefs.res || 0) + ':' + Number(prefs.fps || 30);
  return [...$('shareQualitySelect').options].some((o) => o.value === k) ? k : 'custom';
}
// Diz quando a qualidade escolhida não vai render: tela menor que o pedido, app sem placa de vídeo ou upload baixo
function shareQualityNote() {
  const t = screenStream && screenStream.getVideoTracks()[0], h = (t && t.getSettings().height) || 0;
  const res = Number(prefs.res), fps = Number(prefs.fps) || 30, need = screenMaxBitrate(), have = uploadShare(), n = [];
  if (res > 1080 && h && h < res - 8) n.push('O que você está mostrando tem ' + h + 'p, então ' + res + 'p não melhora a imagem.');
  if (location.protocol === 'app:' && Math.min(res || h, h || res) * fps > 1080 * 60) n.push('No app de PC, acima de 1080p a 60 fps a imagem tende a cair para 720p. Para 2K, 4K ou 120 fps, compartilhe pelo site no Chrome.');
  if (need > 4e6 && have < need * 0.6) n.push('O ideal são ' + Math.round(need / 1e6) + ' Mbps para cada pessoa, e o upload informado nos Ajustes libera ' + (have / 1e6).toFixed(1).replace('.', ',') + '.');
  return n.join(' ');
}
function updateShareTuneUI() {
  const btn = document.querySelector('#tile-local .act-share');
  const active = !!sharingScreen && sharingKind !== 'webcam';
  if (btn) btn.classList.toggle('show', active);
  const panel = $('shareTunePanel');
  if (!panel) return;
  if (!active) panel.hidden = true;
  $('shareQualitySelect').value = shareQualityValue();
  $('shareQualityHint').textContent = active ? shareQualityNote() : '';
  const hasAudio = !!(screenStream && screenStream.getAudioTracks().some(t => t.readyState === 'live'));
  const audioBtn = $('shareAudioToggle');
  audioBtn.disabled = !active || !!window.__czAddingShareAudio;
  audioBtn.classList.toggle('on', hasAudio);
  audioBtn.textContent = window.__czAddingShareAudio ? 'Abrindo seletor de áudio…' : (hasAudio ? 'Desativar áudio da tela' : 'Ativar áudio da tela');
  $('shareAudioHint').textContent = hasAudio ? 'O áudio da captura está sendo enviado para a sala.' : 'Para ativar, escolha novamente a mesma tela ou janela e marque “compartilhar áudio”. A imagem atual continua ao vivo.';
}
function toggleShareTunePanel() {
  const panel = $('shareTunePanel');
  if (!panel || !sharingScreen || sharingKind === 'webcam') return;
  panel.hidden = !panel.hidden;
  if (!panel.hidden) { updateShareTuneUI(); $('shareQualitySelect').focus(); }
}
async function setShareQuality(value) {
  const pair = String(value).split(':').map(Number);
  if (pair.length !== 2 || !pair.every(Number.isFinite)) return;
  prefs.res = pair[0]; prefs.fps = pair[1];
  if (prefs.fps > 30) { prefs.screenMode = 'motion'; $('setScreenMode').value = 'motion'; }   // quem pede 60 ou 120 fps quer fluidez; dá para voltar nos Ajustes
  savePrefs();
  $('setRes').value = String(prefs.res); $('setFps').value = String(prefs.fps);
  await applyScreenSettingsLive();
  updateShareTuneUI();
  toast('Qualidade da transmissão: ' + prefs.res + 'p / ' + prefs.fps + ' fps');
}
async function toggleScreenAudioLive() {
  const live = screenStream && screenStream.getAudioTracks().some(t => t.readyState === 'live');
  return setScreenAudioLive(!live);
}
async function setScreenAudioLive(enabled) {
  if (!sharingScreen || sharingKind === 'webcam' || window.__czAddingShareAudio) return;
  const live = screenStream && screenStream.getAudioTracks().find(t => t.readyState === 'live');
  if (!enabled) {
    if (live) {
      disconnectScreenAudio();
      screenStream.removeTrack(live); live.onended = null; live.stop();
    }
    prefs.screenAudio = false; savePrefs(); $('setScreenAudio').checked = false;
    updateScreenInfo(); if (live) toast('Áudio da transmissão desligado');
    return;
  }
  if (live) return;
  window.__czAddingShareAudio = true; updateShareTuneUI();
  toast('No seletor, escolha a mesma tela/janela e marque “compartilhar áudio”. A imagem não será interrompida.');
  let extra = null;
  try {
    const opts = screenConstraints();
    opts.audio = Object.assign({}, SCREEN_AUDIO); opts.systemAudio = 'include'; opts.windowAudio = 'window';
    extra = await navigator.mediaDevices.getDisplayMedia(opts);
    if (!sharingScreen || sharingKind === 'webcam' || !screenStream) { extra.getTracks().forEach(t => t.stop()); return; }
    const audio = extra.getAudioTracks()[0];
    extra.getVideoTracks().forEach(t => { t.onended = null; t.stop(); });
    if (!audio) { extra.getTracks().forEach(t => t.stop()); toast('O navegador não capturou áudio. Tente novamente e marque “compartilhar áudio”.', true); return; }
    screenStream.addTrack(audio); connectScreenAudio(audio);
    prefs.screenAudio = true; savePrefs(); $('setScreenAudio').checked = true;
    updateScreenInfo(); toast('Áudio da tela ativado');
  } catch (e) {
    if (extra) extra.getTracks().forEach(t => t.stop());
    if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast('Não foi possível ativar o áudio dessa captura.');
  } finally { window.__czAddingShareAudio = false; updateShareTuneUI(); }
}
$('shareQualitySelect').onchange = (e) => { if (e.target.value !== 'custom') setShareQuality(e.target.value); };
$('shareAudioToggle').onclick = toggleScreenAudioLive;
$('shareTuneClose').onclick = () => { $('shareTunePanel').hidden = true; };
document.addEventListener('pointerdown', (e) => {
  const p = $('shareTunePanel');
  if (p && !p.hidden && !p.contains(e.target) && !e.target.closest('.act-share')) p.hidden = true;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('shareTunePanel') && !$('shareTunePanel').hidden) $('shareTunePanel').hidden = true; });

$('leaveBtn').onclick = () => {
  if (confirm("Sair da chamada?")) { clearInRoom(); location.reload(); }
};

// Atalho de teclado configurável (padrão: M) para mutar/desmutar — funciona enquanto a aba estiver em foco
function parseShortcut(s) {
  const parts = String(s || 'KeyM').split('+');
  const code = parts.pop();
  return { code, ctrl: parts.includes('ctrl'), alt: parts.includes('alt'), shift: parts.includes('shift'), meta: parts.includes('meta') };
}
function shortcutFromEvent(e) {
  const mods = [];
  if (e.ctrlKey) mods.push('ctrl'); if (e.altKey) mods.push('alt'); if (e.shiftKey) mods.push('shift'); if (e.metaKey) mods.push('meta');
  return mods.concat([e.code]).join('+');
}
function shortcutLabel(s) {
  const p = parseShortcut(s);
  const mb = /^Mouse(\d)$/.exec(p.code);   // botão do mouse: Mouse1 = meio, Mouse3 = lateral (voltar), Mouse4 = lateral (avançar)
  if (mb) return mb[1] === '1' ? 'Botão do meio do mouse' : mb[1] === '3' ? 'Botão lateral do mouse (voltar)' : mb[1] === '4' ? 'Botão lateral do mouse (avançar)' : 'Botão ' + (Number(mb[1]) + 1) + ' do mouse';
  let k = p.code.replace(/^Key/, '').replace(/^Digit/, '').replace('Space', 'Espaço').replace('Backquote', '`');
  const mods = [p.ctrl ? 'Ctrl' : '', p.alt ? 'Alt' : '', p.shift ? 'Shift' : '', p.meta ? 'Cmd' : ''].filter(Boolean);
  return mods.concat([k]).join('+');
}
function refreshShortcutLabels() {
  const lbl = shortcutLabel(prefs.shortcut);
  $('micBtn').title = 'Mutar/desmutar (tecla ' + lbl + ')';
  const h = $('shortcutHint'); if (h) { h.textContent = ''; h.append('Atalho: tecla '); const b = document.createElement('b'); b.textContent = lbl; h.append(b, ' muta/desmuta'); }
  if ($('setShortcutBtn')) $('setShortcutBtn').textContent = lbl;
}
let capturingShortcut = false;
document.addEventListener('keydown', (e) => {
  if (capturingShortcut) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.target.isContentEditable) return;
  const inCall = $('callScreen').offsetParent !== null; // true se estiver visível na tela
  if (!inCall) return;
  if (e.key === 'Escape' && document.body.classList.contains('settings-open')) { closeSettings(); return; }
  const sc = parseShortcut(prefs.shortcut);
  if (!e.repeat && e.code === sc.code && e.ctrlKey === sc.ctrl && e.altKey === sc.alt && e.shiftKey === sc.shift && e.metaKey === sc.meta) {
    e.preventDefault();
    $('micBtn').click();
    return;
  }
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // Assistindo a tela de alguém em tela cheia: ↑ e ↓ mudam o volume do som da tela; Shift + ↑ ou ↓ mudam o da voz
  // (de 0 a 200%, só para você). Se a pessoa não manda som da tela, ↑ e ↓ mudam a voz.
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && theater && theater.tile.id !== 'tile-local') {
    const voice = theater.tile.querySelector('video');
    const sa = theater.tile._screenAudio;
    const hasScreenSound = !!(sa && sa._ctl && sa._ctl.style.display !== 'none');
    const target = (hasScreenSound && !e.shiftKey) ? sa : voice;
    if (target) {
      e.preventDefault();
      setTileVolume(target, (target._vol == null ? 100 : target._vol) + (e.key === 'ArrowUp' ? 10 : -10));
      toast((target === sa ? 'Som da tela ' : 'Voz ') + target._vol + '%');
    }
    return;
  }
  if (e.repeat) return;
  if (e.key === 'Enter') { if (tag === 'button') return; e.preventDefault(); toggleChat(true); return; }
  if (e.code === 'KeyF') { toggleFullscreen(); return; }
  const n = Number(e.key);
  if (n >= 1 && n <= REACTIONS.length) sendReaction(n - 1);
});

// Webcam é uma fonte de vídeo alternativa à captura de tela e usa os mesmos senders WebRTC.
let sharingKind = '';
let cameraPreviewStream = null;
function cameraConstraints() { return { video: prefs.cameraDevice ? { deviceId: { exact: prefs.cameraDevice } } : true, audio: false }; }
async function refreshCameraDevices() {
  const sel = $('setCameraDevice');
  if (!sel || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  let devices = [];
  try { devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch (e) { return; }
  sel.textContent = '';
  const auto = document.createElement('option'); auto.value = ''; auto.textContent = 'Automática'; sel.appendChild(auto);
  devices.forEach((d, i) => {
    if (!d.deviceId) return;
    const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Webcam ' + (i + 1); sel.appendChild(o);
  });
  if ([...sel.options].some(o => o.value === prefs.cameraDevice)) sel.value = prefs.cameraDevice;
  else { sel.value = ''; if (prefs.cameraDevice) { prefs.cameraDevice = ''; savePrefs(); } }
  const hint = $('cameraDeviceHint');
  if (hint) hint.textContent = devices.length ? 'Câmera detectada pelo computador.' : 'Nenhuma webcam encontrada. Verifique a conexão e a permissão do navegador.';
}
function applyCameraMirror() {
  const video = $('cameraPreview');
  if (video) video.classList.toggle('mirror', !!prefs.cameraMirror);
}
function stopWebcamPreview() {
  if (cameraPreviewStream && cameraPreviewStream !== screenStream) cameraPreviewStream.getTracks().forEach(t => t.stop());
  cameraPreviewStream = null;
  const video = $('cameraPreview'); if (video) video.srcObject = null;
  const wrap = document.querySelector('.camera-preview-wrap'); if (wrap) wrap.classList.remove('show');
  const empty = $('cameraPreviewEmpty'); if (empty) empty.hidden = false;
  const btn = $('cameraPreviewBtn'); if (btn) btn.textContent = 'Ver prévia';
}
async function startWebcamPreview() {
  const video = $('cameraPreview');
  if (sharingKind === 'webcam' && screenStream) {
    video.srcObject = screenStream;
  } else {
    try { cameraPreviewStream = await navigator.mediaDevices.getUserMedia(cameraConstraints()); }
    catch (e) { toast('Não consegui abrir a webcam. Confira a permissão e se ela está em uso.'); return; }
    video.srcObject = cameraPreviewStream;
  }
  const wrap = document.querySelector('.camera-preview-wrap'); if (wrap) wrap.classList.add('show');
  const empty = $('cameraPreviewEmpty'); if (empty) empty.hidden = true;
  $('cameraPreviewBtn').textContent = 'Parar prévia';
  applyCameraMirror();
  await refreshCameraDevices();
}
async function selectCameraDevice(id) {
  const previous = prefs.cameraDevice;
  const hadPreview = !!cameraPreviewStream;
  prefs.cameraDevice = id; savePrefs();
  const activeStream = sharingKind === 'webcam' ? screenStream : cameraPreviewStream;
  const activeId = activeStream && activeStream.getVideoTracks()[0] && activeStream.getVideoTracks()[0].getSettings().deviceId;
  if ((id && id === activeId) || (!id && !activeId)) { await refreshCameraDevices(); return; }
  try {
    if (sharingKind === 'webcam' && sharingScreen) {
      const next = await navigator.mediaDevices.getUserMedia(cameraConstraints());
      if (!sharingScreen || sharingKind !== 'webcam') { next.getTracks().forEach(t => t.stop()); return; }
      const old = screenStream, vt = next.getVideoTracks()[0];
      screenStream = next;
      document.querySelector('#tile-local video').srcObject = new MediaStream([vt]);
      await setVideoOnCalls(vt); applySenderParamsAll();
      if (old) old.getTracks().forEach(t => { t.onended = null; t.stop(); });
      vt.onended = () => { if (screenStream && screenStream.getVideoTracks()[0] === vt) stopScreenShare(); };
      if ($('cameraPreview').srcObject) $('cameraPreview').srcObject = next;
      updateScreenInfo();
    } else if (hadPreview) {
      const next = await navigator.mediaDevices.getUserMedia(cameraConstraints());
      const old = cameraPreviewStream; cameraPreviewStream = next; $('cameraPreview').srcObject = next;
      if (old) old.getTracks().forEach(t => t.stop());
      await refreshCameraDevices();
    }
  } catch (e) {
    prefs.cameraDevice = previous; savePrefs(); $('setCameraDevice').value = previous;
    toast('Não foi possível abrir essa câmera.');
  }
}
async function toggleWebcamPreview() {
  if (cameraPreviewStream || (sharingKind === 'webcam' && $('cameraPreview').srcObject)) stopWebcamPreview();
  else await startWebcamPreview();
}
if ($('cameraPreviewBtn')) $('cameraPreviewBtn').onclick = toggleWebcamPreview;
if ($('setCameraMirror')) $('setCameraMirror').onchange = (e) => { prefs.cameraMirror = e.target.checked; savePrefs(); applyCameraMirror(); };
if ($('setCameraDevice')) $('setCameraDevice').onchange = (e) => selectCameraDevice(e.target.value);
const webcamBtn = $('webcamBtn');
if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) webcamBtn.style.display = 'none';
const updateVideoShareInfo = updateScreenInfo;
const stopCurrentVideoShare = stopScreenShare;
stopScreenShare = async function () {
  await stopCurrentVideoShare();
  sharingKind = '';
  webcamBtn.classList.remove('active');
  stopWebcamPreview();
  updateVideoShareInfo();
  updateShareTuneUI();
};
const startCurrentScreenShare = startScreenShare;
startScreenShare = async function () {
  if (sharingScreen && sharingKind === 'webcam') await stopScreenShare();
  await startCurrentScreenShare();
  if (sharingScreen) sharingKind = 'screen';
  updateShareTuneUI();
};
$('screenBtn').onclick = async () => {
  if (sharingScreen && sharingKind === 'screen') await stopScreenShare();
  else await startScreenShare();
};
webcamBtn.onclick = async () => {
  if (sharingScreen && sharingKind === 'webcam') { await stopScreenShare(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Este dispositivo não disponibiliza webcam para o navegador.'); return; }
  let stream = cameraPreviewStream;
  if (sharingScreen) { await stopScreenShare(); stream = null; }
  try { if (!stream) stream = await navigator.mediaDevices.getUserMedia(cameraConstraints()); }
  catch (e) {
    window.__czWebcamError = (e && e.name || 'Error') + ': ' + (e && e.message || '');
    if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast('Não foi possível abrir a webcam. Verifique a permissão e se ela está em uso.');
    return;
  }
  if (!stream.getVideoTracks().length) { stream.getTracks().forEach(t => t.stop()); toast('Nenhuma webcam foi encontrada.'); return; }
  cameraPreviewStream = null;
  screenStream = stream; sharingScreen = true; sharingKind = 'webcam';
  const vt = stream.getVideoTracks()[0];
  const localVideo = document.querySelector('#tile-local video');
  localVideo.srcObject = new MediaStream([vt]); localVideo.classList.add('has-video');
  $('tile-local').classList.add('has-screen'); $('screenBtn').classList.remove('active');
  $('swapScreenBtn').classList.remove('show'); webcamBtn.classList.add('active');
  await setVideoOnCalls(vt); applySenderParamsAll(); sendMyState(); updateScreenInfo(); applyLayout();
  updateShareTuneUI();
  toast('Transmitindo a webcam');
  vt.onended = () => { if (screenStream && screenStream.getVideoTracks()[0] === vt) stopScreenShare(); };
};
updateScreenInfo = function () {
  updateVideoShareInfo();
  const el = $('screenNow');
  if (el && sharingKind === 'webcam') el.textContent = 'Em uso agora: webcam';
  updateShareTuneUI();
};
