// Roda no começo de cada frame (a página do CallZinha e os players do YouTube dentro dela).
// Só age dentro do YouTube: põe o limpador de anúncios (yt-noads.js) antes de o código do YouTube rodar.
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Página do CallZinha: atalhos dos sons que funcionam com a janela em segundo plano (ver cz-teclas no main.js)
if (location.protocol === 'app:') {
  contextBridge.exposeInMainWorld('czTeclas', {
    definir: (lista) => ipcRenderer.invoke('cz-teclas', lista),
    aoApertar: (cb) => { ipcRenderer.on('cz-tecla', (e, acc) => cb(acc)); },
    mouse: (lista) => ipcRenderer.invoke('cz-mouse', lista),
    aoMouse: (cb) => { ipcRenderer.on('cz-mouse-btn', (e, btn) => cb(btn)); },
  });
  // Versão nova baixada: a página mostra o pop-up e, se a pessoa quiser, pede para reiniciar
  contextBridge.exposeInMainWorld('czUpdate', {
    aoPronto: (cb) => {
      ipcRenderer.on('cz-update', (e, v) => cb(v));
      ipcRenderer.invoke('cz-update-get').then((v) => { if (v) cb(v); }).catch(() => {});
    },
    reiniciar: () => ipcRenderer.invoke('cz-update-install'),
  });
  // Devolve ao Windows/Linux a memória que a página já soltou e o Chromium ainda segura (depois de entrar na sala, ao fechar um jogo ou a análise)
  contextBridge.exposeInMainWorld('czLimpa', () => webFrame.clearCache());
}

if (/(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname)) {
  const src = ipcRenderer.sendSync('cz-noads');
  if (src) {
    try { contextBridge.executeInMainWorld({ func: new Function(src) }); }
    catch (e) { webFrame.executeJavaScript(src).catch(() => {}); }
  }
}
