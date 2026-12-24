// Teste automático do CallZinha: roda antes de gerar os apps (e dá para rodar na mão: npm test).
// Abre duas pessoas em dois Chromes separados (microfone falso), entra numa sala aleatória e confere:
//   - a versão está igual em app/7-chat-extras.js, no ?v= do index.html, no package.json, no build.gradle e na tag;
//   - as duas se conectam e o áudio chega dos dois lados, sem picotar;
//   - os filtros de ruído (IA e IA forte) ligam;
//   - a busca de música pula servidor fora do ar (com servidores de mentira, sem depender dos de verdade);
//   - o xadrez abre para as duas, e o analisador analisa uma partida curta (com a versão e a lista de arquivos dele em dia);
//   - nenhum erro de JavaScript apareceu na página;
//   - o código que vai para o app (www/, sem comentários) é o mesmo do repositório. A Ana usa o do site e o Beto o do app.
// Usa o servidor público do PeerJS, então precisa de internet. Se a sala falhar por instabilidade, tenta de novo.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const falhas = [];
const ok = (msg) => console.log('  ok  ' + msg);
const falha = (msg) => { console.log('  FALHOU  ' + msg); falhas.push(msg); };

function acharChrome() {
  const c = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  const achado = c.find((p) => fs.existsSync(p));
  if (!achado) throw new Error('Chrome não encontrado (defina CHROME_PATH)');
  return achado;
}

// Servidor de arquivos simples (só a pasta do projeto, só leitura)
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.txt': 'text/plain; charset=utf-8' };
function servir(raiz) {
  return new Promise((res) => {
    const srv = http.createServer((req, resp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(raiz, p));
      if (!f.startsWith(raiz) || /node_modules|\.git/.test(f) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { resp.writeHead(404); resp.end(); return; }
      resp.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(resp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

// Cliente mínimo do protocolo de depuração do Chrome (WebSocket nativo do Node 22)
async function conectar(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pend = new Map(), erros = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') erros.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const avaliar = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout: 60000 });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, avaliar, erros, fechar: () => ws.close() };
}

async function abrirChrome(chrome, url, perfil, pronto = "typeof $ === 'function' && !!$('joinBtn')") {
  const porta = 9500 + Math.floor(Math.random() * 400);
  const args = ['--headless=new', '--remote-debugging-port=' + porta, '--remote-allow-origins=*', '--disable-gpu', '--user-data-dir=' + perfil, '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'];
  if (process.env.CI) args.unshift('--no-sandbox');
  const proc = spawn(chrome, args, { stdio: 'ignore' });
  let launchError = '', exitInfo = '';
  proc.on('error', (e) => { launchError = e.message; });
  proc.on('exit', (code, signal) => { exitInfo = 'código ' + code + (signal ? ', sinal ' + signal : ''); });
  let versao = null;
  for (let i = 0; i < 100 && !versao; i++) { try { versao = await (await fetch('http://127.0.0.1:' + porta + '/json/version')).json(); } catch (e) { await sleep(200); } }
  if (!versao) { proc.kill(); await sleep(100); throw new Error('o Chrome não abriu' + (launchError ? ': ' + launchError : '') + (exitInfo ? ' (' + exitInfo + ')' : '')); }
  const alvo = await (await fetch('http://127.0.0.1:' + porta + '/json/new?' + encodeURIComponent(url), { method: 'PUT' })).json();
  const pg = await conectar(alvo.webSocketDebuggerUrl);
  await pg.send('Runtime.enable');
  for (let i = 0; i < 60; i++) { try { if (await pg.avaliar("location.href.startsWith('http') && " + pronto)) break; } catch (e) {} await sleep(250); }
  return { proc, pg };
}

function conferirVersao() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const html = (/const APP_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'app', '7-chat-extras.js'), 'utf8')) || [])[1];
  // os arquivos de app/ levam ?v=versão no index.html: assim ninguém fica com um pedaço velho no cache do navegador
  const vs = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/app\/[\w.-]+\?v=([\w.-]+)/g)].map((m) => m[1]);
  if (vs.length >= 8 && vs.every((v) => v === pkg)) ok('index.html carrega os ' + vs.length + ' arquivos de app/ com ?v=' + pkg);
  else falha('?v= dos arquivos de app/ no index.html não bate com a versão ' + pkg + ': ' + [...new Set(vs)].join(', '));
  const gradle = (/versionName "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8')) || [])[1];
  if (pkg === html && pkg === gradle) ok('versão ' + pkg + ' igual no app, no package.json e no build.gradle');
  else falha('versões diferentes: package.json ' + pkg + ', app ' + html + ', build.gradle ' + gradle);
  const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : null;
  if (tag) { if (tag === 'v' + pkg) ok('tag ' + tag + ' bate com a versão'); else falha('a tag ' + tag + ' não bate com a versão ' + pkg); }
}

// Analisador de xadrez (pasta analise/): os aparelhos só pegam a versão nova se o nome dela mudar no sw.js, e só abrem sem internet o que está na lista
function conferirAnalise() {
  const v = require('./versao-analise.js'), faltam = v.faltando();
  if (v.atual() === v.calcula()) ok('analise/sw.js com a versão certa (' + v.atual() + ')'); else falha('analise/ mudou e a versão do sw.js não: rode npm run build:web');
  if (!faltam.length) ok('analise/sw.js guarda todos os arquivos do analisador'); else falha('faltam na lista do analise/sw.js: ' + faltam.join(', '));
}

// O app leva uma cópia do código sem comentários nem recuos: monta essa cópia e prova que o código é o mesmo
function conferirCopia() {
  require('./build-web.js');
  try { ok('código do app igual ao do repositório (' + execFileSync(process.execPath, ['--expose-internals', path.join(__dirname, 'enxuga.js')]).toString().trim() + ')'); } catch (e) { falha('cópia do código para o app: ' + String(e.stdout || e.message).trim()); }
}

async function testarAnalise(chrome, base) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cz-teste-'));
  let p;
  try {
    p = await abrirChrome(chrome, base + 'analise/index.html', path.join(tmp, 'analise'), "!!document.getElementById('pgn')");
    await p.pg.avaliar(`document.getElementById('pgn').value = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0'; [...document.querySelectorAll('button')].find((b) => b.textContent === 'Analisar partida').click(); true`);
    let pronta = false;
    for (let i = 0; i < 240 && !pronta; i++) { pronta = await p.pg.avaliar("!!document.querySelector('.resumo')"); if (!pronta) await sleep(250); }
    const notas = pronta ? await p.pg.avaliar("[...document.querySelectorAll('.resumo tbody td')].reduce((a, x) => a + Number(x.textContent), 0)") : 0;
    if (notas === 7 && !p.pg.erros.length) ok('analisador de xadrez: partida de 7 lances analisada'); else falha('analisador de xadrez: ' + (pronta ? notas + ' de 7 lances com nota' : 'a análise não terminou em 60 s') + ' ' + p.pg.erros.slice(0, 3).join(' | '));
  } finally {
    if (p) { try { p.pg.fechar(); } catch (e) {} try { p.proc.kill(); } catch (e) {} }
    await sleep(500);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  }
}

async function testarSala(chrome, site, app) {
  const sala = 'teste-ci-' + Math.floor(1000 + Math.random() * 9000);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cz-teste-'));
  const pessoas = [];
  try {
    for (const nome of ['Ana', 'Beto']) {
      const base = nome === 'Ana' ? site : app, p = await abrirChrome(chrome, base + '?room=' + sala, path.join(tmp, nome));
      await p.pg.send('Browser.grantPermissions', { origin: base, permissions: ['audioCapture', 'videoCapture'] });
      pessoas.push(p);
      await p.pg.avaliar(`$('nameInput').value='${nome}'; $('joinBtn').click(); true`);
      await sleep(nome === 'Ana' ? 4000 : 500);
    }
    const estado = `(() => { const c = Object.values(calls)[0]; const pc = c && c.peerConnection;
      return { ice: pc ? pc.iceConnectionState : 'nenhuma', stream: !!(c && c._gotStream), tiles: document.querySelectorAll('#grid .tile').length }; })()`;
    let conectou = false;
    for (let i = 0; i < 60 && !conectou; i++) {
      const st = await Promise.all(pessoas.map((p) => p.pg.avaliar(estado)));
      conectou = st.every((s) => s.stream && ['connected', 'completed'].includes(s.ice) && s.tiles === 2);
      if (!conectou) await sleep(1000);
    }
    if (!conectou) return { tentarDeNovo: true, motivo: 'as duas pessoas não se conectaram em 60 s' };
    ok('duas pessoas conectadas na sala ' + sala);
    const photoSent = await pessoas[0].pg.avaliar(`(async () => { const c=document.createElement('canvas'); c.width=320; c.height=320; const x=c.getContext('2d'), im=x.createImageData(320,320); let n=1234567; for(let i=0;i<im.data.length;i+=4){n=(n*16807)%2147483647; im.data[i]=n&255; im.data[i+1]=(n>>>8)&255; im.data[i+2]=(n>>>16)&255; im.data[i+3]=255;} x.putImageData(im,0,0); const b=await new Promise(r=>c.toBlob(r,'image/png')); const f=new File([b],'teste.png',{type:'image/png'}), d=new DataTransfer(); d.items.add(f); const e=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}); $('chatInput').dispatchEvent(e); return e.defaultPrevented; })()`);
    let photoReceived = false;
    for (let i = 0; i < 30 && !photoReceived; i++) { photoReceived = await pessoas[1].pg.avaliar("chatLog.some(m => !!m.imageUrl)"); if (!photoReceived) await sleep(250); }
    if (photoSent && photoReceived) ok('foto colada com Ctrl+V e recebida no chat'); else falha('foto colada não chegou ao chat remoto');
    let uploadProgress = false;
    for (let i = 0; i < 30 && !uploadProgress; i++) { uploadProgress = await pessoas[0].pg.avaliar("$('chatImageProgressText').textContent === 'Foto enviada'"); if (!uploadProgress) await sleep(100); }
    if (uploadProgress) ok('progresso do envio da foto mostrado'); else falha('progresso do envio da foto não terminou');
    const previewOk = await pessoas[0].pg.avaliar(`(async () => { openSettings(); await refreshCameraDevices(); $('cameraPreviewBtn').click(); for(let i=0;i<20&&!cameraPreviewStream;i++) await new Promise(r=>setTimeout(r,100)); const stream=!!cameraPreviewStream, dev=[...$('setCameraDevice').options].find(o=>o.value); let selected=!dev; if(dev){await selectCameraDevice(dev.value); selected=prefs.cameraDevice===dev.value&&!!cameraPreviewStream;} $('setCameraMirror').checked=false; $('setCameraMirror').dispatchEvent(new Event('change')); const unmirrored=!$('cameraPreview').classList.contains('mirror'); $('setCameraMirror').checked=true; $('setCameraMirror').dispatchEvent(new Event('change')); const mirrored=$('cameraPreview').classList.contains('mirror'); closeSettings(); return stream&&selected&&unmirrored&&mirrored&&!cameraPreviewStream; })()`);
    if (previewOk) ok('prévia, espelhamento e encerramento da webcam nos Ajustes'); else falha('prévia ou espelhamento da webcam não funcionou');
    await pessoas[0].pg.avaliar("document.getElementById('webcamBtn').click(); true");
    let webcamOn = false, webcamReceived = false;
    for (let i = 0; i < 20 && !(webcamOn && webcamReceived); i++) {
      webcamOn = await pessoas[0].pg.avaliar("sharingScreen && sharingKind === 'webcam' && !!screenStream?.getVideoTracks()[0]");
      webcamReceived = await pessoas[1].pg.avaliar("(() => { const v=document.querySelector('#grid .tile:not(#tile-local) video'); return !!(peerStates[Object.keys(peerStates)[0]]?.screen && v && v.srcObject && v.srcObject.getVideoTracks().some(t=>t.readyState==='live')); })()");
      if (!webcamReceived) await sleep(500);
    }
    if (webcamOn && webcamReceived) ok('webcam transmitida para o outro participante');
    else {
      const webcamDebug = await Promise.all([
        pessoas[0].pg.avaliar("({api:!!navigator.mediaDevices?.getUserMedia,button:!!document.getElementById('webcamBtn')?.onclick,err:window.__czWebcamError,active:sharingScreen,kind:sharingKind,tracks:screenStream?.getVideoTracks().map(t=>({state:t.readyState,settings:t.getSettings()})),senders:Object.values(calls)[0]?.peerConnection?.getSenders().map(s=>({kind:s.track?.kind,state:s.track?.readyState}))})"),
        pessoas[1].pg.avaliar("({videos:[...document.querySelectorAll('#grid video')].map(v=>({id:v.parentElement?.id,tracks:v.srcObject?.getTracks().map(t=>({kind:t.kind,state:t.readyState}))})),states:peerStates})")
      ]);
      falha('webcam não chegou ao outro participante: ' + JSON.stringify({webcamOn,webcamReceived,webcamDebug}));
    }
    await pessoas[0].pg.avaliar("document.getElementById('webcamBtn').click(); true");
    for (let i = 0; i < 10 && await pessoas[0].pg.avaliar('sharingScreen'); i++) await sleep(300);
    if (!(await pessoas[0].pg.avaliar('sharingScreen'))) ok('webcam encerrada pelo botão'); else falha('webcam não encerrou pelo botão');
    const liveShareControls = await pessoas[0].pg.avaliar(`(async () => {
      const md=navigator.mediaDevices, desc=Object.getOwnPropertyDescriptor(md,'getDisplayMedia');
      const c=document.createElement('canvas'); c.width=1920; c.height=1080;
      const testAudioStream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      const testAudio=testAudioStream.getAudioTracks()[0];
      Object.defineProperty(md,'getDisplayMedia',{configurable:true,writable:true,value:async (opts) => { const s=c.captureStream(30); if(opts.audio) s.addTrack(testAudio.clone()); return s; }});
      let result;
      try {
        await startScreenShare();
        const button=document.querySelector('#tile-local .act-share'), shown=button?.classList.contains('show');
        toggleShareTunePanel(); const panel=!$('shareTunePanel').hidden;
        await setShareQuality('480:15'); await new Promise(r=>setTimeout(r,500));
        const sender=Object.values(calls)[0]?.peerConnection?.getSenders().find(s=>s.track?.kind==='video');
        const enc=sender?.getParameters().encodings?.[0]||{};
        const height=screenStream.getVideoTracks()[0].getSettings().height||1080;
        const reduced=prefs.res===480&&prefs.fps===15&&(height<=480||Number(enc.scaleResolutionDownBy)>=2)&&(!Number(enc.maxFramerate)||Number(enc.maxFramerate)===15);
        await toggleScreenAudioLive(); await new Promise(r=>setTimeout(r,400));
        const audioOn=!!screenAudioSrc&&screenStream.getAudioTracks().some(t=>t.readyState==='live');
        await toggleScreenAudioLive(); await new Promise(r=>setTimeout(r,300));
        const audioOff=!screenAudioSrc&&!screenStream.getAudioTracks().some(t=>t.readyState==='live');
        result={shown,panel,reduced,audioOn,audioOff};
      } finally {
        if(sharingScreen) await stopScreenShare();
        if(desc) Object.defineProperty(md,'getDisplayMedia',desc); else delete md.getDisplayMedia;
        testAudioStream.getTracks().forEach(t=>t.stop()); $('shareTunePanel').hidden=true;
      }
      return result;
    })()`);
    if (liveShareControls.shown && liveShareControls.panel && liveShareControls.reduced && liveShareControls.audioOn && liveShareControls.audioOff) ok('qualidade reduzida e áudio da tela alternados durante a transmissão');
    else falha('controles ao vivo da transmissão: ' + JSON.stringify(liveShareControls));
    await sleep(6000);
    const audio = `(async () => { let bytes = 0, conc = 0, total = 0; const pc = Object.values(calls)[0].peerConnection;
      const voice = pc.getTransceivers().filter(t=>t.receiver?.track?.kind==='audio').sort((a,b)=>Number(a.mid)-Number(b.mid))[0]?.receiver.track;
      if(!voice) return {bytes:0,reconstruida:100}; const r = await pc.getStats(voice);
      r.forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'audio') { bytes += x.bytesReceived || 0; conc += x.concealedSamples || 0; total += x.totalSamplesReceived || 0; } });
      return { bytes, reconstruida: total ? 100 * conc / total : 100 }; })()`;
    const a = await Promise.all(pessoas.map((p) => p.pg.avaliar(audio)));
    a.forEach((x, i) => {
      if (x.bytes > 10000 && x.reconstruida < 20) ok('áudio chegando para ' + ['Ana', 'Beto'][i] + ' (' + Math.round(x.bytes / 1024) + ' KB, ' + x.reconstruida.toFixed(1) + '% reconstruída)');
      else falha('áudio ruim para ' + ['Ana', 'Beto'][i] + ': ' + JSON.stringify(x));
    });
    // Filtros de ruído: troca nos Ajustes e confere se o processador certo entrou
    for (const [modo, no] of [['ai', 'rnnoiseNode'], ['dfn', 'dfnNode']]) {
      await pessoas[0].pg.avaliar(`(() => { const s = $('setNoise'); s.value = '${modo}'; s.dispatchEvent(new Event('change')); return true; })()`);
      let ligou = false;
      for (let i = 0; i < 40 && !ligou; i++) { ligou = await pessoas[0].pg.avaliar(`effectiveNoise() === '${modo}' && !!${no}`); if (!ligou) await sleep(500); }
      if (ligou) ok('filtro de ruído "' + modo + '" ligou'); else falha('filtro de ruído "' + modo + '" não ligou (' + await pessoas[0].pg.avaliar('effectiveNoise()') + ')');
    }
    const diag = await pessoas[0].pg.avaliar('buildDiagText()');
    if (/Ligações \(1\)/.test(diag)) ok('diagnóstico gerado'); else falha('diagnóstico sem a ligação: ' + diag.slice(0, 200));
    // Busca de música: cada letra diz como um servidor se comporta (p = não responde, c = fora do ar, v = não achou, a = achou, l = lista oficial com um servidor novo)
    const busca = await pessoas[1].pg.avaliar(`(async () => {
      const real = window.fetch, json = (d) => Promise.resolve(new Response(JSON.stringify(d))), res = [];
      for (const modo of ['pca', 'cccc', 'vvvl', 'cccl']) {
        let soltos = 0;
        localStorage.removeItem(MIRROR_KEY);
        window.fetch = (u, o) => {
          const base = String(u).split('/').slice(0, 3).join('/'), i = base === 'https://api.invidious.io' ? 3 : MIRRORS.findIndex((m) => m.base === base), m = base === 'https://novo.teste' ? 'a' : modo[i];
          if (!m) return real(u, o);
          if (m === 'p') return new Promise((r, no) => o.signal.addEventListener('abort', () => { soltos++; no(new Error('cancelado')); }));
          if (m === 'c') return Promise.reject(new Error('fora do ar'));
          if (m === 'l') return json([['a', { api: false, cors: true, uri: 'https://sem.api' }], ['b', { api: true, cors: true, uri: 'https://novo.teste' }]]);
          if (MIRRORS[i] && MIRRORS[i].kind === 'piped') return json({ items: m === 'a' ? [{ type: 'stream', url: '/watch?v=aaaaaaaaaaa', title: 'Certa', uploaderName: 'Banda' }] : [] });
          return json(m === 'a' ? [{ type: 'video', videoId: 'aaaaaaaaaaa', title: 'Certa', author: 'Banda' }] : []);
        };
        try { const r = await searchMusic('x', 5); res.push((r ? r.map((x) => x.title).join() || 'nada' : 'fora') + soltos); } finally { window.fetch = real; }
      }
      return res.join(' ');
    })()`);
    if (busca === 'Certa1 fora0 nada0 Certa0') ok('busca de música pula servidor fora do ar'); else falha('busca de música: ' + busca);
    // Xadrez: uma pessoa abre pela lista de jogos e aparece para as duas
    await pessoas[0].pg.avaliar("$('gamesBtn').click(); true");
    let clicou = false, xadrez = false;
    for (let i = 0; i < 40 && !xadrez; i++) {
      if (!clicou) clicou = await pessoas[0].pg.avaliar("(() => { const b = [...document.querySelectorAll('.jg-item')].find((x) => /Xadrez/.test(x.textContent)); if (b) b.click(); return !!b; })()");
      xadrez = (await Promise.all(pessoas.map((p) => p.pg.avaliar("!!document.querySelector('.cz-xad .cad')")))).every(Boolean);
      if (!xadrez) await sleep(250);
    }
    if (xadrez) ok('xadrez abriu para as duas pessoas'); else falha('xadrez não abriu para as duas pessoas');
    pessoas.forEach((p, i) => { if (p.pg.erros.length) falha('erros de JavaScript em ' + ['Ana', 'Beto'][i] + ': ' + p.pg.erros.slice(0, 3).join(' | ')); });
    if (pessoas.every((p) => !p.pg.erros.length)) ok('nenhum erro de JavaScript na página');
    return { tentarDeNovo: false };
  } finally {
    // sai da sala sem o botão Sair (ele pede confirmação) e fecha o Chrome
    for (const p of pessoas) {
      await Promise.race([p.pg.avaliar('try { peer && peer.destroy() } catch (e) {} true').catch(() => {}), sleep(2000)]);
      try { p.pg.fechar(); } catch (e) {}
      try { p.proc.kill(); } catch (e) {}
    }
    await sleep(500);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  }
}

setTimeout(() => { console.error('Teste passou de 8 minutos: abortado.'); process.exit(1); }, 8 * 60e3).unref();
function annotationText(s) { return String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/:/g, '%3A').replace(/,/g, '%2C'); }
(async () => {
  console.log('Teste do CallZinha');
  conferirVersao();
  conferirAnalise();
  conferirCopia();
  const srvs = await Promise.all([servir(ROOT), servir(path.join(ROOT, 'www'))]);
  const [site, app] = srvs.map((s) => 'http://127.0.0.1:' + s.address().port + '/');
  const chrome = acharChrome();
  try {
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      const r = await testarSala(chrome, site, app);
      if (!r.tentarDeNovo) break;
      console.log('  ...  ' + r.motivo + (tentativa < 3 ? ', tentando de novo' : ''));
      if (tentativa === 3) falha(r.motivo);
    }
    await testarAnalise(chrome, app);
  } finally { srvs.forEach((s) => s.close()); }
  if (falhas.length) {
    console.log('\n' + falhas.length + ' problema(s). Os apps NÃO foram gerados.');
    if (process.env.GITHUB_ACTIONS) falhas.forEach((m) => console.log('::error title=Teste do CallZinha::' + annotationText(m)));
    process.exit(1);
  }
  console.log('\nTudo certo.');
  process.exit(0);
})().catch((e) => {
  console.error('Erro no teste:', e);
  if (process.env.GITHUB_ACTIONS) console.log('::error title=Erro no teste do CallZinha::' + annotationText(e && (e.stack || e.message) || e));
  process.exit(1);
});
