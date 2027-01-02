// CallZinha — motor de áudio do microfone: filtros de ruído (RNNoise e DeepFilterNet), portão, dispositivos. Os arquivos de app/ rodam em ordem (1 → 7) e dividem as mesmas variáveis globais.
// ================= v10: motor de áudio do microfone =================
// mic (getUserMedia) → [RNNoise IA ou DeepFilterNet] → [portão de ruído] → micTap → ganho/mudo → destino fixo (vai pras chamadas)
let outDest = null, micTap = null, micTapAnalyser = null;
let screenDest = null, screenOutStream = null, compatDest = null;   // som da tela: faixa de áudio própria (a voz vai em outra), para quem ouve controlar o volume de cada uma
let micTrack = null, micSourceNode = null, rawAnalyser = null, rnnoiseNode = null, dfnNode = null, gateNode = null;
let rnnoiseAssets = null, rnnoisePromise = null, rnnoiseFailed = false;
let dfnAssets = null, dfnPromise = null, dfnFailed = false, dfnProgress = -1, dfnMem = 0, dfnGen = 0, dfnCacheOk = false;
let rnnoiseModuleReady = null, dfnModuleReady = null, gateModuleReady = null;
let micState = 'ok';          // 'ok' | 'lost' | 'nosignal'
let chainLock = Promise.resolve();
let monitorOn = false, monitorSrc = 'processed', monitorDest = null, monitorGain = null, monitorAudio = null, monitorTom = null;

function workletSupported() {
  return !!(window.AudioWorkletNode && window.WebAssembly && (window.AudioContext || window.webkitAudioContext));
}

function ensureAudioGraph() {
  if (outDest) return;
  const ctx = getAudioCtx();
  outDest = ctx.createMediaStreamDestination();
  // Mantém o motor de áudio preso ao relógio da placa de som. Sem nada tocando no alto-falante, o navegador passa a
  // processar o microfone por um temporizador comum, e com a janela minimizada o Windows deixa esse temporizador
  // impreciso: a voz sai em rajadas e chega picotada/robótica. Um sinal inaudível (-140 dB) na saída evita a troca.
  try { const keep = ctx.createConstantSource(); keep.offset.value = 1e-7; keep.connect(ctx.destination); keep.start(); } catch (e) {}
  micGainNode = ctx.createGain();
  micGainNode.gain.value = micOn ? micVolumePercent / 100 : 0;
  micTap = ctx.createGain();                       // saída do processamento, ANTES do mudo: alimenta o medidor e o teste
  micTap.connect(micGainNode);
  micTapAnalyser = ctx.createAnalyser();
  micTapAnalyser.fftSize = 1024; micTapAnalyser.smoothingTimeConstant = 0;
  micTap.connect(micTapAnalyser);
  micOutputStream = outDest.stream;
  screenDest = ctx.createMediaStreamDestination();
  screenOutStream = screenDest.stream;
  // voz + som da tela misturados, só para quem ainda está numa versão antiga do app (ela não separa as duas faixas)
  compatDest = ctx.createMediaStreamDestination();
  wireDyn();
}

// ---- compressor + limitador (opcional): ficam DEPOIS do ganho, para o limitador segurar também o ganho acima de 100% ----
let micComp = null, micLim = null, micClip = null, dynWired = null, micPitch = null, pitchWired = 0;
let minhaVozTom = 0;   // tom da MINHA voz (semitons), só nesta sessão: não é salvo
function setMinhaVozTom(v) { minhaVozTom = Math.max(-12, Math.min(12, Math.round(+v || 0))); wireDyn(); if (monitorTom && minhaVozTom) monitorTom.set(minhaVozTom); else if (monitorOn) connectMonitor(); }
function wireDyn() {
  if (!micGainNode || !outDest) return;
  const ctx = getAudioCtx();
  const on = !!prefs.dyn, tom = Math.max(-12, Math.min(12, Math.round(minhaVozTom || 0)));   // tom da MINHA voz, que todos ouvem (mixer dos Extras)
  if (dynWired === on && !!pitchWired === !!tom) { if (tom && micPitch) micPitch.set(tom); pitchWired = tom; return; }
  // só desliga os destinos desta cadeia: o medidor local também ouve o micGainNode
  [outDest, compatDest, micComp].forEach((d) => { try { if (d) micGainNode.disconnect(d); } catch (e) {} });
  try { if (micPitch) micGainNode.disconnect(micPitch.input); } catch (e) {}
  try { if (micClip) micClip.disconnect(); if (micLim) micLim.disconnect(); if (micComp) micComp.disconnect(); } catch (e) {}
  if (micPitch) { micPitch.stop(); micPitch = null; }
  if (on) {
    if (!micComp) {
      micComp = ctx.createDynamicsCompressor();   // deixa a voz mais uniforme (fala baixa sobe, fala alta não salta)
      micComp.threshold.value = -26; micComp.knee.value = 24; micComp.ratio.value = 3; micComp.attack.value = 0.005; micComp.release.value = 0.18;
      micLim = ctx.createDynamicsCompressor();    // limitador: nunca passa de ~-3 dBFS (grito/ganho alto não estoura)
      micLim.threshold.value = -6; micLim.knee.value = 0; micLim.ratio.value = 20; micLim.attack.value = 0.001; micLim.release.value = 0.1;
      // o compressor do navegador só reduz, não é um limitador "de parede": o último estágio arredonda o que sobrar e nunca deixa passar de 0,9 (sem estalo de corte)
      micClip = ctx.createWaveShaper();
      const curve = new Float32Array(2049);
      for (let i = 0; i < curve.length; i++) { const x = (i / 1024) - 1; curve[i] = 0.9 * Math.tanh(x / 0.9); }
      micClip.curve = curve; micClip.oversample = '2x';
    }
    micGainNode.connect(micComp); micComp.connect(micLim); micLim.connect(micClip);
  }
  const ult = on ? micClip : micGainNode;   // o último estágio antes de sair
  if (tom) {
    try { micPitch = makePitchShifter(ctx, tom); ult.connect(micPitch.input); micPitch.output.connect(outDest); micPitch.output.connect(compatDest); }
    catch (e) { micPitch = null; ult.connect(outDest); ult.connect(compatDest); }
  } else { ult.connect(outDest); ult.connect(compatDest); }
  dynWired = on; pitchWired = micPitch ? tom : 0;
}

// ---- intensidade do filtro de IA (RNNoise): mistura o som filtrado com o original ----
// O RNNoise atrasa o som 991 amostras (20,6 ms, medido); o caminho do original recebe o mesmo atraso, para os dois somarem sem eco.
const RNN_LATENCY_S = 991 / 48000;
const LEVEL_DRY = { off: 1, low: 0.5, medium: 0.2, high: 0 };    // quanto do som ORIGINAL entra na mistura (0 = só o filtrado)
const LEVEL_NAMES = { off: 'Desligado', low: 'Leve', medium: 'Média', high: 'Alta' };
let rnnoiseWet = null, rnnoiseDry = null, rnnoiseDelay = null, rnnoiseMix = null, micHp = null;
let autoLevel = 'high', autoFloor = null, autoSince = 0;
function currentLevel() { return prefs.nlevel === 'auto' ? autoLevel : (LEVEL_DRY[prefs.nlevel] !== undefined ? prefs.nlevel : 'high'); }
function applyLevel() {
  if (!rnnoiseWet || !rnnoiseDry) return;
  const dry = LEVEL_DRY[currentLevel()], t = getAudioCtx().currentTime;
  try { rnnoiseDry.gain.setTargetAtTime(dry, t, 0.05); rnnoiseWet.gain.setTargetAtTime(1 - dry, t, 0.05); }
  catch (e) { rnnoiseDry.gain.value = dry; rnnoiseWet.gain.value = 1 - dry; }
}
// Automática: acompanha o ruído de fundo do microfone original (o nível mais baixo que ele atinge entre as falas)
function autoTick() {
  if (prefs.nlevel !== 'auto' || !rawAnalyser || !rnnoiseWet || !hasMic) return;
  const buf = new Float32Array(rawAnalyser.fftSize);
  rawAnalyser.getFloatTimeDomainData(buf);
  let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  const db = Math.max(-90, 10 * Math.log10(s / buf.length + 1e-12));
  if (autoFloor === null) autoFloor = db;
  else if (db < autoFloor) autoFloor += (db - autoFloor) * 0.3;     // desce rápido
  else autoFloor += (db - autoFloor) * 0.01;                        // sobe devagar (a fala não conta como ruído)
  const f = autoFloor, cur = autoLevel;
  let next = cur;
  if (cur === 'low' && f > -52) next = 'medium';
  else if (cur === 'medium' && f > -42) next = 'high';
  else if (cur === 'high' && f < -48) next = 'medium';
  else if (cur === 'medium' && f < -58) next = 'low';
  const now = performance.now();
  if (next !== cur && now - autoSince > 4000) { autoLevel = next; autoSince = now; applyLevel(); }
  const el = $('noiseLevelInfo');
  if (el) el.textContent = 'Automática: agora em ' + LEVEL_NAMES[autoLevel].toLowerCase() + ' (ruído de fundo ' + Math.round(autoFloor) + ' dB).';
}
setInterval(autoTick, 250);

function simdSupported() {
  try { return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); }
  catch (e) { return false; }
}

// Baixa (uma vez) o processador do RNNoise e o binário WebAssembly (~220 KB) de um CDN; se um falhar, tenta o outro
function loadRnnoiseAssets() {
  if (rnnoiseAssets) return Promise.resolve(rnnoiseAssets);
  if (rnnoisePromise) return rnnoisePromise;
  rnnoisePromise = (async () => {
    let lastErr;
    for (const base of NS_BASES) {
      try {
        const [jsRes, wasmRes] = await Promise.all([
          fetch(base + 'rnnoise/workletProcessor.js'),
          fetch(base + (simdSupported() ? 'rnnoise_simd.wasm' : 'rnnoise.wasm'))
        ]);
        if (!jsRes.ok || !wasmRes.ok) throw new Error('HTTP ' + jsRes.status + '/' + wasmRes.status);
        const [js, wasm] = await Promise.all([jsRes.text(), wasmRes.arrayBuffer()]);
        rnnoiseAssets = { js, wasm };
        return rnnoiseAssets;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('indisponível');
  })();
  rnnoisePromise.catch(() => { rnnoisePromise = null; });
  return rnnoisePromise;
}

// ---- Filtro forte (DeepFilterNet3) ----
// Só existe na memória enquanto "IA forte" estiver escolhida. Os arquivos ficam guardados no cache do aparelho
// (baixa uma vez só); trocar de modo solta o WebAssembly compilado e a instância do AudioWorklet.
function dfnSupported() { return workletSupported() && !!window.DecompressionStream; }
async function dfnRead(res, onBytes) {
  if (!res.body || !res.body.getReader) { const b = await res.arrayBuffer(); onBytes(b.byteLength); return b; }
  const rd = res.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); n += value.length; onBytes(value.length);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}
async function dfnFetch(file, onBytes) {
  let cache = null, lastErr;
  try { cache = await caches.open(DFN_CACHE); dfnCacheOk = true; } catch (e) {}
  for (const base of DFN_BASES) {
    try {
      const url = new URL(base + file, location.href).href;
      let hit = null;
      try { hit = cache && await cache.match(url); } catch (e) {}
      if (hit) return await dfnRead(hit, onBytes);
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await dfnRead(res, onBytes);
      if (cache) cache.put(url, new Response(buf)).catch(() => {});
      return buf;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('indisponível');
}
function loadDfnAssets() {
  if (dfnAssets) return Promise.resolve(dfnAssets);
  if (dfnPromise) return dfnPromise;
  const gen = dfnGen, total = 4333875 + 7983136;
  let got = 0;
  dfnProgress = 0;
  const tick = (b) => {
    got += b;
    const pc = Math.min(99, Math.floor(got * 100 / total));
    if (pc !== dfnProgress && gen === dfnGen) { dfnProgress = pc; refreshNoiseHint(); }
  };
  const p = (async () => {
    if (!dfnSupported()) throw new Error('sem suporte');
    const [glue, gz, model] = await Promise.all([
      dfnFetch('dfn-worklet.js', () => {}), dfnFetch('df_bg.wasm.gz', tick), dfnFetch('DeepFilterNet3_onnx.tar.gz', tick)
    ]);
    const wasmBuf = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const module = await WebAssembly.compile(wasmBuf);
    if (gen !== dfnGen) throw new Error('cancelado');   // trocaram de modo no meio do download
    // Com cache no aparelho, o modelo (8 MB) não fica parado na memória: é relido do disco quando o filtro liga
    dfnAssets = { js: new TextDecoder().decode(glue), module, model: dfnCacheOk ? null : model };
    dfnProgress = 100; refreshNoiseHint();
    return dfnAssets;
  })();
  dfnPromise = p;
  p.catch(() => { if (dfnPromise === p) { dfnPromise = null; dfnProgress = -1; } });
  return p;
}
function releaseDfn() {
  dfnGen++; dfnAssets = null; dfnPromise = null; dfnFailed = false; dfnProgress = -1; dfnMem = 0;
}

function ensureDfnModule() {
  if (!dfnModuleReady) dfnModuleReady = addWorkletSource(dfnAssets.js).catch((e) => { dfnModuleReady = null; throw e; });
  return dfnModuleReady;
}
async function makeDfnNode(ctx) {
  const assets = dfnAssets;
  await ensureDfnModule();
  const model = assets.model || await dfnFetch('DeepFilterNet3_onnx.tar.gz', () => {});
  const node = new AudioWorkletNode(ctx, 'cz-dfn', {
    processorOptions: { module: assets.module, model, lim: DFN_LIM, bypass: !micOn },
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit'
  });
  try {
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('demorou')), 15000);
      node.port.onmessage = (e) => {
        const d = e.data || {};
        if (d.ready) { clearTimeout(t); dfnMem = d.mem || 0; res(); }
        else if (d.error) { clearTimeout(t); rej(new Error(d.error)); }
      };
      node.onprocessorerror = () => { clearTimeout(t); rej(new Error('erro no processador')); };
    });
  } catch (e) {
    try { node.port.postMessage({ destroy: true }); } catch (_) {}
    throw e;
  }
  node.port.onmessage = (e) => {
    const d = e.data || {};
    if (d.mem) dfnMem = d.mem;
    if (d.error && node === dfnNode) {
      console.warn('dfn', d.error);
      dfnFailed = true; toast('O filtro forte parou; voltando para o filtro de IA normal.');
      applyMicSettings();
    }
  };
  node.onprocessorerror = null;
  return node;
}
// No mudo a IA forte não roda: o processador só copia o som (o medidor de "falando no mudo" continua funcionando)
function syncDfnBypass() {
  if (dfnNode) { try { dfnNode.port.postMessage({ bypass: !micOn }); } catch (e) {} }
}

async function prepareNoise(timeoutMs, dfnWaitMs) {
  const late = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
  try {
    await Promise.race([loadRnnoiseAssets(), late(timeoutMs)]);
    rnnoiseFailed = false;
  } catch (e) {
    rnnoiseFailed = true;
    // Se a internet só estava lenta, quando o filtro chegar ele entra sozinho
    loadRnnoiseAssets().then(() => { rnnoiseFailed = false; if (hasMic && (prefs.noise === 'ai' || (prefs.noise === 'dfn' && !dfnAssets))) applyMicSettings(); }).catch(() => {});
  }
  if (prefs.noise === 'dfn' && dfnSupported() && !dfnFailed) {
    // Na primeira vez são ~12 MB: enquanto baixa, o RNNoise segura as pontas e o forte entra sozinho ao terminar
    const job = loadDfnAssets();
    try { await Promise.race([job, late(dfnWaitMs || 2500)]); }
    catch (e) {
      if (e.message !== 'timeout') dfnFailed = true;
      else job.then(() => { if (hasMic && prefs.noise === 'dfn' && !dfnNode) applyMicSettings(); })
        .catch((err) => { if (err.message !== 'cancelado' && prefs.noise === 'dfn') { dfnFailed = true; refreshNoiseHint(); } });
    }
  }
  refreshNoiseHint();
}

// Modo realmente em uso (pode diferir do escolhido se o navegador não suporta ou o filtro não carregou)
function effectiveNoise() {
  const rateOk = !audioCtx || audioCtx.sampleRate === 48000; // RNNoise e DeepFilterNet só funcionam em 48 kHz
  const rnOk = workletSupported() && rateOk && rnnoiseAssets && !rnnoiseFailed;
  if (prefs.noise === 'dfn') {
    if (dfnSupported() && rateOk && dfnAssets && !dfnFailed) return 'dfn';
    return rnOk ? 'ai' : 'browser';   // enquanto o forte baixa (ou se falhar), o RNNoise segura
  }
  if (prefs.noise === 'ai') return rnOk ? 'ai' : 'browser';
  return prefs.noise === 'off' ? 'off' : 'browser';
}

async function addWorkletSource(source, ctx = getAudioCtx()) {
  const url = URL.createObjectURL(new Blob([source], { type: 'application/javascript' }));
  try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
}
function ensureRnnoiseModule() {
  if (!rnnoiseModuleReady) rnnoiseModuleReady = addWorkletSource(rnnoiseAssets.js).catch((e) => { rnnoiseModuleReady = null; throw e; });
  return rnnoiseModuleReady;
}
// Portão de ruído próprio (pequeno): abre acima do limiar, segura 180 ms, fecha com rampa suave (sem estalo).
// Antes dele, no mesmo processador, o nivelador (só com IA + ganho automático): com o filtro do navegador desligado, o ganho
// automático do navegador sobe menos e a voz saía até 9 dB mais baixa. Aqui a voz já limpa sobe até uns -20 dB (no máximo +12 dB).
// Ele só aprende com a fala: no silêncio o ganho fica parado, então não vai subindo o ruído. O teto em 0,89 evita estourar.
const GATE_SRC = [
  "class CzGate extends AudioWorkletProcessor {",
  "  constructor() {",
  "    super(); this.thr = -200; this.g = 1; this.hold = 0;",
  "    this.lv = false; this.st = 0; this.lt = null; this.heard = 0; this.up = 0; this.lg = 1; this.lim = 1;",
  "    this.port.onmessage = (e) => { const d = e.data || {}; if (typeof d.thr === 'number') this.thr = d.thr; if (typeof d.lv === 'boolean') this.lv = d.lv; };",
  "  }",
  "  level(x, n, s) {",                                                  // devolve o ganho no fim do bloco
  "    const dt = n / sampleRate;",
  "    this.st += (s / n - this.st) * Math.min(1, dt / 0.03);",          // nível dos últimos ~30 ms
  "    const db = 10 * Math.log10(this.st + 1e-12);",
  "    if (db > -55) {",
  "      if (this.lt === null) this.lt = this.st;",
  "      const lt = 10 * Math.log10(this.lt);",
  "      if (db > lt - 15) { this.heard += dt; this.lt += (this.st - this.lt) * dt / Math.min(3, 0.3 + this.heard); }",
  "      else this.lt *= Math.pow(10, -0.02 * dt);",                     // bem abaixo da voz: só cede 0,2 dB por segundo
  "    }",
  "    const want = this.lt === null || this.heard < 0.3 ? 0 : Math.max(0, Math.min(12, -20 - 10 * Math.log10(this.lt)));",
  "    this.up += Math.max(-20 * dt, Math.min(6 * dt, want - this.up));",
  "    const g = Math.pow(10, this.up / 20);",
  "    let pk = 0; for (let k = 0; k < n; k++) { const a = Math.abs(x[k]); if (a > pk) pk = a; }",
  "    const top = pk * g > 0.89 ? Math.max(0.89 / (pk * g), 1 / g) : 1;",   // nunca abaixa além do som original
  "    this.lim = top < this.lim ? top : this.lim + (top - this.lim) * Math.min(1, dt / 0.1);",
  "    return g * this.lim;",
  "  }",
  "  process(inputs, outputs) {",
  "    const i = inputs[0], o = outputs[0];",
  "    if (!i || !i.length || !i[0]) return true;",
  "    const n = i[0].length; let s = 0;",
  "    for (let k = 0; k < n; k++) { const v = i[0][k]; s += v * v; }",
  "    const a = this.lg, b = this.lv ? this.level(i[0], n, s) : 1; this.lg = b;",
  "    const db = 10 * Math.log10(s / n * b * b + 1e-12);",
  "    let target = 1;",
  "    if (this.thr > -150) { if (db > this.thr) this.hold = Math.ceil(0.18 * sampleRate / n); else if (this.hold > 0) this.hold--; else target = 0; }",
  "    const start = this.g, end = start + (target - start) * (target > start ? 0.35 : 0.04); this.g = end;",
  "    for (let c = 0; c < o.length; c++) { const src = i[c] || i[0]; for (let k = 0; k < n; k++) o[c][k] = src[k] * (start + (end - start) * (k / n)) * (a + (b - a) * (k / n)); }",
  "    return true;",
  "  }",
  "}",
  "registerProcessor('cz-gate', CzGate);"
].join('\n');
function ensureGateModule() {
  if (!gateModuleReady) gateModuleReady = addWorkletSource(GATE_SRC).catch((e) => { gateModuleReady = null; throw e; });
  return gateModuleReady;
}
function sendGate() {
  if (gateNode) { try { gateNode.port.postMessage({ thr: prefs.gateOn ? Number(prefs.gateThr) : -200 }); } catch (e) {} }
}

function micConstraints(useDevice) {
  const a = {
    channelCount: { ideal: 1 }, sampleRate: { ideal: 48000 },
    echoCancellation: !!prefs.echo,
    noiseSuppression: effectiveNoise() === 'browser',   // com RNNoise ligado, o filtro do navegador fica desligado (filtrar duas vezes deixa a voz metálica)
    autoGainControl: !!prefs.agc
  };
  if (useDevice && prefs.micDevice) a.deviceId = { exact: prefs.micDevice };
  return { audio: a };
}
async function acquireMicStream() {
  try { return await navigator.mediaDevices.getUserMedia(micConstraints(true)); }
  catch (e) {
    if (prefs.micDevice && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
      toast('O microfone salvo não está conectado; usando o padrão do sistema.');
      return await navigator.mediaDevices.getUserMedia(micConstraints(false));
    }
    throw e;
  }
}
const MIC_ERRORS = {
  NotAllowedError: "Permissão negada. Clique no cadeado 🔒 ao lado do endereço e permita o microfone.",
  NotFoundError: "Nenhum microfone foi encontrado pelo navegador.",
  NotReadableError: "Outro programa está usando o microfone agora."
};
function micErrorText(e) { return MIC_ERRORS[e && e.name] || "Não consegui ativar o microfone."; }

function teardownChain() {
  try { if (micTrack) { micTrack.onended = null; micTrack.onmute = null; micTrack.onunmute = null; } } catch (e) {}
  disconnectMonitor();
  [micSourceNode, rawAnalyser, rnnoiseNode, dfnNode, gateNode, rnnoiseWet, rnnoiseDry, rnnoiseDelay, rnnoiseMix, micHp].forEach((n) => { try { if (n) n.disconnect(); } catch (e) {} });
  try { if (rnnoiseNode) rnnoiseNode.port.postMessage('destroy'); } catch (e) {}
  try { if (dfnNode) { dfnNode.port.onmessage = null; dfnNode.port.postMessage({ destroy: true }); } } catch (e) {}
  micSourceNode = rawAnalyser = rnnoiseNode = dfnNode = gateNode = null;
  rnnoiseWet = rnnoiseDry = rnnoiseDelay = rnnoiseMix = micHp = null;
}

function attachMicTrack(track) {
  chainLock = chainLock.then(() => doAttachMic(track)).catch((e) => { console.warn('mic chain', e); });
  return chainLock;
}
async function doAttachMic(track) {
  ensureAudioGraph();
  const ctx = getAudioCtx();
  teardownChain();
  micTrack = track;
  micSourceNode = ctx.createMediaStreamSource(new MediaStream([track]));
  rawAnalyser = ctx.createAnalyser();
  rawAnalyser.fftSize = 1024; rawAnalyser.smoothingTimeConstant = 0;
  micSourceNode.connect(rawAnalyser);
  let node = micSourceNode, reacquire = false;
  if (workletSupported()) {
    let mode = effectiveNoise();
    if (mode === 'dfn') {
      try {
        dfnNode = await makeDfnNode(ctx);
        node.connect(dfnNode); node = dfnNode;
      } catch (e) {
        console.warn('dfn', e);
        dfnNode = null; dfnFailed = true;
        mode = effectiveNoise();          // cai pro RNNoise (mesma captura) ou, sem ele, pro filtro do navegador
        if (mode === 'browser') reacquire = true;
        toast('O filtro forte não funcionou neste aparelho; usando o filtro de IA normal.');
      }
    }
    if (mode === 'ai') {
      try {
        await ensureRnnoiseModule();
        rnnoiseNode = new AudioWorkletNode(ctx, '@sapphi-red/web-noise-suppressor/rnnoise', {
          processorOptions: { maxChannels: 1, wasmBinary: rnnoiseAssets.wasm },
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit'
        });
        // filtro de graves: corta o "tum" de pancada em mesa, cadeira e ventilador (a voz humana não tem nada abaixo de ~85 Hz)
        micHp = ctx.createBiquadFilter(); micHp.type = 'highpass'; micHp.frequency.value = 90; micHp.Q.value = 0.707;
        node.connect(micHp); node = micHp;
        // original (com o mesmo atraso) + filtrado, na proporção da intensidade escolhida
        rnnoiseMix = ctx.createGain(); rnnoiseWet = ctx.createGain(); rnnoiseDry = ctx.createGain();
        rnnoiseDelay = ctx.createDelay(0.1); rnnoiseDelay.delayTime.value = RNN_LATENCY_S;
        const dry0 = LEVEL_DRY[currentLevel()];
        rnnoiseDry.gain.value = dry0; rnnoiseWet.gain.value = 1 - dry0;
        node.connect(rnnoiseNode); rnnoiseNode.connect(rnnoiseWet); rnnoiseWet.connect(rnnoiseMix);
        node.connect(rnnoiseDelay); rnnoiseDelay.connect(rnnoiseDry); rnnoiseDry.connect(rnnoiseMix);
        node = rnnoiseMix;
      } catch (e) {
        rnnoiseNode = null; rnnoiseFailed = true; reacquire = true;   // refaz a captura com o filtro do navegador ligado
        toast('Filtro de ruído por IA indisponível; usando o do navegador.');
      }
    }
    try {
      await ensureGateModule();
      gateNode = new AudioWorkletNode(ctx, 'cz-gate', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' });
      gateNode.port.postMessage({ lv: !!prefs.agc && !!(rnnoiseNode || dfnNode) });
      node.connect(gateNode); node = gateNode; sendGate();
    } catch (e) { gateNode = null; }
  }
  node.connect(micTap);
  if (monitorOn) connectMonitor();
  track.onended = () => onMicEnded(track);
  track.onmute = () => updateMicAlert();
  track.onunmute = () => updateMicAlert();
  micState = 'ok'; noSignalCount = 0;
  updateMicAlert(); refreshMicInfo(); refreshNoiseHint(); renderBadges('local');
  if (reacquire) setTimeout(applyMicSettings, 0);
}

// Reaplica as configurações de captura (dispositivo, eco, AGC, modo de ruído): refaz só o microfone, nunca as chamadas
async function applyMicSettings() {
  if (!hasMic) { refreshMicInfo(); return; }
  const old = localStream;
  if (old) old.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
  try {
    const stream = await acquireMicStream();
    localStream = stream;
    await attachMicTrack(stream.getAudioTracks()[0]);
    refreshDevices();
  } catch (e) {
    micState = 'lost'; updateMicAlert();
    toast(micErrorText(e));
  }
}

function onMicEnded(track) {
  if (track !== micTrack) return;
  micState = 'lost';
  updateMicAlert();   // o pop-up do microfone já avisa; não repete no canto
}

// Sem sinal: faixa "ao vivo" entregando silêncio digital absoluto por 5 s (mudo no aparelho/sistema, dispositivo travado)
let noSignalCount = 0;
function checkNoSignal() {
  if (!hasMic || !micTrack || micTrack.readyState !== 'live' || !rawAnalyser || !audioCtx || audioCtx.state !== 'running') { noSignalCount = 0; return; }
  const buf = new Float32Array(rawAnalyser.fftSize);
  rawAnalyser.getFloatTimeDomainData(buf);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > peak) peak = a; }
  // só conta silêncio digital (< -100 dBFS) por 12 s seguidos: microfone real, mesmo em sala quieta, sempre tem algum ruído
  noSignalCount = peak < 1e-5 ? noSignalCount + 1 : 0;
  const next = noSignalCount >= 12 ? 'nosignal' : (micState === 'nosignal' ? 'ok' : micState);
  if (next !== micState) { micState = next; updateMicAlert(); }
}
setInterval(checkNoSignal, 1000);

function updateMicAlert() {
  const box = $('micAlert');
  if (!box) return;
  // Pop-up acima da barra: vermelho = microfone caiu; amarelo (warn) = mudo no aparelho ou sem captar som
  let msg = '', sub = '', label = '', fn = null, warn = false;
  if (hasMic) {
    if (micState === 'lost') { msg = 'Microfone desconectado'; sub = 'Ele parou de responder.'; label = 'Tentar de novo'; fn = () => applyMicSettings(); }
    else if (micTrack && micTrack.muted) { msg = 'Microfone mudo no aparelho'; sub = 'Confira o mudo do aparelho ou do sistema.'; warn = true; }
    else if (micState === 'nosignal' && micOn) { msg = 'Seu microfone não está captando som'; sub = 'Confira o mudo do aparelho ou troque de microfone.'; label = 'Configurações'; fn = openSettings; warn = true; }
  }
  box.classList.toggle('show', !!msg);
  box.classList.toggle('warn', warn);
  $('micAlertText').textContent = msg;
  $('micAlertSub').textContent = sub;
  const b = $('micAlertBtn');
  b.style.display = label ? '' : 'none';
  b.textContent = label;
  b.onclick = fn;
}

// ---- Dispositivos de áudio ----
async function refreshDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  let list = [];
  try { list = await navigator.mediaDevices.enumerateDevices(); } catch (e) { return; }
  const ins = list.filter((d) => d.kind === 'audioinput'), outs = list.filter((d) => d.kind === 'audiooutput');
  const cur = (micTrack && micTrack.getSettings && micTrack.getSettings().deviceId) || prefs.micDevice || 'default';
  const fill = (sel, devs, val, what) => {
    sel.textContent = '';
    devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || (what + ' ' + (i + 1)); sel.appendChild(o); });
    if ([...sel.options].some((o) => o.value === val)) sel.value = val;
  };
  fill($('setMicDevice'), ins, cur, 'Microfone');
  fill($('setOutDevice'), outs, prefs.outDevice || 'default', 'Saída');
  $('outDeviceRow').style.display = (HTMLMediaElement.prototype.setSinkId && outs.length) ? '' : 'none';
}
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    refreshDevices();
    if (typeof refreshCameraDevices === 'function') refreshCameraDevices();
    if (hasMic && (micState === 'lost' || (micTrack && micTrack.readyState === 'ended'))) applyMicSettings(); // plugou de volta: recupera sozinho
  });
}
function applySink(media) {
  if (prefs.outDevice && media && media.setSinkId) media.setSinkId(prefs.outDevice).catch(() => {});
}
function applySinkAll() {
  document.querySelectorAll('.tile video, .tile audio').forEach(applySink);
  applyBoostSink();
  applyCtxSink();
  if (monitorAudio) applySink(monitorAudio);
}

// ---- Teste do microfone: ouvir a si mesmo (processado ou original) ----
function disconnectMonitor() {
  try { if (micTap && monitorGain) micTap.disconnect(monitorGain); } catch (e) {}
  try { if (micSourceNode && monitorGain) micSourceNode.disconnect(monitorGain); } catch (e) {}
  try { if (monitorGain) monitorGain.disconnect(); } catch (e) {}
  if (monitorTom) { monitorTom.stop(); monitorTom = null; }
  if (monitorAudio) { try { monitorAudio.pause(); } catch (e) {} monitorAudio.srcObject = null; }
  monitorGain = monitorDest = null;
}
function connectMonitor() {
  disconnectMonitor();
  const src = monitorSrc === 'raw' ? micSourceNode : micTap;
  if (!src) return;
  const ctx = getAudioCtx();
  monitorDest = ctx.createMediaStreamDestination();
  monitorGain = ctx.createGain();
  src.connect(monitorGain);
  if (minhaVozTom && monitorSrc !== 'raw') {   // com o tom do mixer: você se ouve como os outros ouvem, mesmo no mudo
    monitorTom = makePitchShifter(ctx, minhaVozTom); monitorGain.connect(monitorTom.input); monitorTom.output.connect(monitorDest);
  } else monitorGain.connect(monitorDest);
  if (!monitorAudio) { monitorAudio = new Audio(); monitorAudio.autoplay = true; }
  monitorAudio.srcObject = monitorDest.stream;
  applySink(monitorAudio);
  monitorAudio.play().catch(() => {});
}
function toggleMonitor(force) {
  monitorOn = typeof force === 'boolean' ? force : !monitorOn;
  if (monitorOn && !hasMic) { monitorOn = false; toast('Ative o microfone primeiro.'); }
  if (monitorOn) connectMonitor(); else disconnectMonitor();
  $('monitorBtn').textContent = monitorOn ? 'Parar' : 'Testar';
  $('monitorBtn').classList.toggle('on', monitorOn);
  $('monitorSrcRow').style.display = monitorOn ? '' : 'none';
}

// Teste opcional na tela inicial. As faixas são interrompidas ao fechar o painel, entrar na sala ou ocultar a página.
const deviceCheck = $('deviceCheck'), preMicDevice = $('preMicDevice');
let preMicStream = null, preMicSource = null, preMicAnalyser = null, preflightCtx = null, preMicRaf = 0, preMicEpoch = 0;
let preCamStream = null, preCamEpoch = 0;
async function refreshPreMicDevices() {
  if (!preMicDevice || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  let list = [];
  try { list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput'); } catch (e) { return; }
  const auto = document.createElement('option'); auto.value = ''; auto.textContent = 'Automático';
  preMicDevice.replaceChildren(auto);
  list.forEach((d, i) => { if (!d.deviceId) return; const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'Microfone ' + (i + 1); preMicDevice.appendChild(o); });
  preMicDevice.value = [...preMicDevice.options].some((o) => o.value === prefs.micDevice) ? prefs.micDevice : '';
}
function stopPreflightMic() {
  preMicEpoch++;
  if (preMicRaf) cancelAnimationFrame(preMicRaf); preMicRaf = 0;
  try { if (preMicSource) preMicSource.disconnect(); } catch (e) {}
  try { if (preMicAnalyser) preMicAnalyser.disconnect(); } catch (e) {}
  preMicSource = preMicAnalyser = null;
  if (preflightCtx) { const ctx = preflightCtx; preflightCtx = null; try { if (ctx.state !== 'closed') ctx.close(); } catch (e) {} }
  if (preMicStream) { preMicStream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); preMicStream = null; }
  const level = $('preMicLevel'), meter = $('preMicMeter');
  if (level) level.style.width = '0%';
  if (meter) meter.setAttribute('aria-valuenow', '0');
  if ($('preMicBtn')) $('preMicBtn').textContent = 'Testar microfone';
  if ($('preMicStatus')) $('preMicStatus').textContent = 'Fale para conferir o nível.';
}
async function startPreflightMic() {
  stopPreflightMic();
  const epoch = ++preMicEpoch, btn = $('preMicBtn'), status = $('preMicStatus');
  btn.disabled = true; status.textContent = 'Abrindo microfone…';
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Este navegador não oferece acesso ao microfone.');
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: false };
    if (preMicDevice.value) audio.deviceId = { exact: preMicDevice.value };
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio, video: false }); }
    catch (e) {
      if (!preMicDevice.value || !['OverconstrainedError', 'NotFoundError'].includes(e.name)) throw e;
      prefs.micDevice = ''; savePrefs(); preMicDevice.value = '';
      const fallbackAudio = Object.assign({}, audio); delete fallbackAudio.deviceId;
      stream = await navigator.mediaDevices.getUserMedia({ audio: fallbackAudio, video: false });
      status.textContent = 'Microfone salvo indisponível; testando o padrão.';
    }
    if (epoch !== preMicEpoch || !deviceCheck.open) { stream.getTracks().forEach((t) => t.stop()); return; }
    preMicStream = stream;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('O navegador não oferece medidor de áudio.');
    const ctx = preflightCtx = new AudioCtx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') await ctx.resume();
    if (epoch !== preMicEpoch || !deviceCheck.open) { stream.getTracks().forEach((t) => t.stop()); return; }
    preMicSource = ctx.createMediaStreamSource(stream); preMicAnalyser = ctx.createAnalyser();
    preMicAnalyser.fftSize = 512; preMicSource.connect(preMicAnalyser);
    const data = new Uint8Array(preMicAnalyser.fftSize), meter = $('preMicMeter');
    btn.textContent = 'Parar teste';
    if (status.textContent !== 'Microfone salvo indisponível; testando o padrão.') status.textContent = 'Fale para conferir o nível.';
    await refreshPreMicDevices();
    const draw = () => {
      if (epoch !== preMicEpoch || !deviceCheck.open || !preMicAnalyser) return;
      preMicAnalyser.getByteTimeDomainData(data);
      let sum = 0; for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
      const value = Math.min(100, Math.round(Math.sqrt(sum / data.length) * 500));
      $('preMicLevel').style.width = value + '%'; meter.setAttribute('aria-valuenow', String(value));
      preMicRaf = requestAnimationFrame(draw);
    };
    draw();
  } catch (e) {
    if (epoch === preMicEpoch) {
      const message = e && e.name === 'NotAllowedError' ? 'Permita o microfone no navegador para testar.' : (e.message || 'Não consegui abrir o microfone.');
      stopPreflightMic(); btn.disabled = false; status.textContent = message;
    }
  }
  finally { if (epoch === preMicEpoch) btn.disabled = false; }
}
function stopPreflightCamera() {
  preCamEpoch++;
  if (preCamStream) { preCamStream.getTracks().forEach((t) => { t.onended = null; t.stop(); }); preCamStream = null; }
  const video = $('preCamVideo'); if (video) video.srcObject = null;
  if ($('preCamEmpty')) { $('preCamEmpty').textContent = 'Prévia da webcam desligada'; $('preCamEmpty').hidden = false; }
  if ($('preCamBtn')) { $('preCamBtn').textContent = 'Ver prévia da webcam'; $('preCamBtn').disabled = false; }
}
async function startPreflightCamera() {
  const epoch = ++preCamEpoch, btn = $('preCamBtn'); btn.disabled = true;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Este navegador não oferece acesso à webcam.');
    const video = prefs.cameraDevice ? { deviceId: { exact: prefs.cameraDevice } } : true;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video });
    if (epoch !== preCamEpoch || !deviceCheck.open) { stream.getTracks().forEach((t) => t.stop()); return; }
    preCamStream = stream; $('preCamVideo').srcObject = stream; $('preCamEmpty').hidden = true;
    btn.textContent = 'Parar prévia'; btn.disabled = false;
    stream.getVideoTracks()[0].onended = stopPreflightCamera;
  } catch (e) {
    if (epoch === preCamEpoch) { $('preCamEmpty').textContent = e && e.name === 'NotAllowedError' ? 'Permita a webcam no navegador para testar.' : (e.message || 'Não consegui abrir a webcam.'); $('preCamEmpty').hidden = false; btn.disabled = false; }
  }
}
function stopLobbyDeviceChecks() { stopPreflightMic(); stopPreflightCamera(); }
if (deviceCheck) deviceCheck.addEventListener('toggle', () => { if (deviceCheck.open) refreshPreMicDevices(); else stopLobbyDeviceChecks(); });
if ($('preMicBtn')) $('preMicBtn').onclick = () => preMicStream ? stopPreflightMic() : startPreflightMic();
if (preMicDevice) preMicDevice.onchange = () => { prefs.micDevice = preMicDevice.value; savePrefs(); if (preMicStream) startPreflightMic(); };
if ($('preCamBtn')) $('preCamBtn').onclick = () => preCamStream ? stopPreflightCamera() : startPreflightCamera();
document.addEventListener('visibilitychange', () => { if (document.hidden && $('joinScreen').style.display !== 'none') stopLobbyDeviceChecks(); });
window.addEventListener('pagehide', stopLobbyDeviceChecks);

// ---- Avisos discretos (entrada/saída etc.) ----
function notify(msg, important, action) {
  if (!prefs.notices && !important) return;
  const box = $('notices');
  const d = document.createElement('div');
  d.className = 'notice';
  if (action && typeof action.run === 'function') {
    d.classList.add('notice-action');
    const text = document.createElement('span'); text.className = 'notice-msg'; text.textContent = msg;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'notice-act-btn'; btn.textContent = action.label || 'Abrir';
    btn.onclick = () => { d.remove(); box.classList.toggle('has-action', !!box.querySelector('.notice-action')); try { Promise.resolve(action.run()).catch(() => {}); } catch (e) {} };
    d.append(text, btn); box.classList.add('has-action');
  } else d.textContent = msg;
  box.appendChild(d);
  while (box.children.length > 4) box.firstChild.remove();
  box.classList.toggle('has-action', !!box.querySelector('.notice-action'));
  setTimeout(() => { d.remove(); box.classList.toggle('has-action', !!box.querySelector('.notice-action')); }, action ? 12000 : 3500);
}
