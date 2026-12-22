// Guarda tudo no próprio aparelho (IndexedDB): partidas, análises, estatísticas e ajustes. Continua lá depois de fechar o navegador.
const LOJAS = ['partidas', 'analises', 'estatisticas', 'ajustes'];
let abrindo = null;
function abre() {
  return abrindo || (abrindo = new Promise((ok, no) => {
    const r = indexedDB.open('analise-xadrez', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('partidas', { keyPath: 'id', autoIncrement: true }).createIndex('chave', 'chave', { unique: true });
      d.createObjectStore('analises', { keyPath: 'id' }); d.createObjectStore('estatisticas', { keyPath: 'id' }); d.createObjectStore('ajustes');
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); abrindo = null; }; r.result.onclose = () => { abrindo = null; }; ok(r.result); };
    r.onerror = () => { abrindo = null; no(r.error); };
  }));
}
// Roda f com as gavetas pedidas e só responde depois de tudo estar gravado no disco
async function mexe(lojas, modo, f) {
  const d = await abre();
  return new Promise((ok, no) => {
    const t = d.transaction(lojas, modo, { durability: 'strict' }); let v;
    t.oncomplete = () => ok(v && 'result' in v ? v.result : v); t.onabort = t.onerror = () => no(t.error || new Error('Não consegui salvar no aparelho.'));
    v = f(...[].concat(lojas).map((l) => t.objectStore(l)));
  });
}
export const chaveDe = (g) => [g.fen0, g.uci.join(' '), g.tags.White || '', g.tags.Black || '', g.tags.Date || g.tags.UTCDate || '', g.tags.UTCTime || g.tags.Round || ''].join('|');

export const partidas = () => mexe('partidas', 'readonly', (p) => p.getAll());
export const partida = (id) => mexe('partidas', 'readonly', (p) => p.get(id));
export const analise = (id) => mexe('analises', 'readonly', (a) => a.get(id));
export const estatisticas = () => mexe('estatisticas', 'readonly', (e) => e.getAll());
export function guarda(gs) {   // guarda várias de uma vez; devolve, para cada uma, [número da partida, já existia?]
  return mexe('partidas', 'readwrite', (p) => {
    const r = [];
    gs.forEach((g, i) => { const q = p.index('chave').getKey(g.chave); q.onsuccess = () => { if (q.result) r[i] = [q.result, true]; else p.add(g).onsuccess = (e) => { r[i] = [e.target.result, false]; }; }; });
    return r;
  });
}
export const atualiza = (g) => mexe('partidas', 'readwrite', (p) => { p.put(g); });
export const guardaAnalise = (g, a, e) => mexe(['partidas', 'analises', 'estatisticas'], 'readwrite', (p, an, es) => { p.put(g); an.put(a); es.put(e); });
export const apaga = (id) => mexe(['partidas', 'analises', 'estatisticas'], 'readwrite', (...l) => { l.forEach((x) => x.delete(id)); });
export const apagaTudo = () => mexe(LOJAS, 'readwrite', (...l) => { l.forEach((x) => x.clear()); });

export async function ajustes() { const r = {}; await mexe('ajustes', 'readonly', (a) => { a.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { r[c.key] = c.value; c.continue(); } }; }); return r; }
export const ajusta = (k, v) => mexe('ajustes', 'readwrite', (a) => { a.put(v, k); });

// Cópia de segurança: um arquivo com tudo, para levar para outro aparelho
export async function exporta() {
  const r = { formato: 'analise-xadrez', versao: 1, ajustes: await ajustes() };
  await mexe(['partidas', 'analises', 'estatisticas'], 'readonly', (...l) => { l.forEach((x) => { x.getAll().onsuccess = (e) => { r[x.name] = e.target.result; }; }); });
  return r;
}
export async function importa(r) {   // junta com o que já existe; partida repetida é ignorada
  if (!r || r.formato !== 'analise-xadrez' || !Array.isArray(r.partidas)) throw new Error('Esse arquivo não é uma cópia de segurança do analisador.');
  let novas = 0;
  await mexe(['partidas', 'analises', 'estatisticas'], 'readwrite', (p, an, es) => {
    for (const g of r.partidas) {
      if (!g || typeof g.chave !== 'string' || !Array.isArray(g.uci)) continue;
      const q = p.index('chave').getKey(g.chave);
      q.onsuccess = () => {
        if (q.result) return;
        const { id: velho, ...resto } = g, a = p.add(resto); novas++;
        a.onsuccess = () => { const muda = (l, loja) => { const x = (l || []).find((y) => y && y.id === velho); if (x) loja.put({ ...x, id: a.result }); }; muda(r.analises, an); muda(r.estatisticas, es); };
      };
    }
  });
  return novas;
}
// Pede ao navegador para não limpar esses dados quando faltar espaço
export async function protege() { try { return !!(navigator.storage && navigator.storage.persist && (await navigator.storage.persisted() || await navigator.storage.persist())); } catch (e) { return false; } }
