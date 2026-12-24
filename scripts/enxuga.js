// Tira comentários e recuos do que vai para o app (só na cópia de www/): no aparelho de quem usa eles só pesam.
// As linhas ficam no lugar, então o número da linha num erro é o mesmo do repositório.
// Letras fora do alfabeto comum (emoji, travessão, setas) viram \uXXXX no JavaScript e \XXXX no CSS: com uma só delas
// no arquivo, o navegador guarda o texto inteiro com o dobro do tamanho na memória.
// Conferir se nada mudou no código: node --expose-internals scripts/enxuga.js (o npm test também faz isso)
const fs = require('fs');
const path = require('path');

const escapa = (s) => s.replace(/[\u0100-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const PALAVRA = /[\w$\u0080-\uffff]/, ANTES_DE_REGEX = /^(?:return|typeof|case|in|of|delete|void|throw|new|do|else|instanceof|yield|await)$/;
const linhas = (s) => '\n'.repeat(s.split('\n').length - 1);

function js(t) {
  t = t.replace(/\r\n/g, '\n');
  let s = '', i = 0, ult = '', depoisDeSe = false;                 // ult: último pedaço de código (diz se a barra é divisão ou expressão regular)
  const chaves = [], par = [], n = t.length;
  const passa = () => { let c = t[i++]; if (c === '\\') { const d = t[i++]; c = d > '\u00ff' ? escapa(d) : c + d; } else c = escapa(c); s += c; };
  const texto = (q) => { s += t[i++]; while (i < n && t[i] !== q) passa(); s += t[i++]; ult = 'x'; };
  const modelo = () => { while (i < n && t[i] !== '`' && !(t[i] === '$' && t[i + 1] === '{')) passa(); if (t[i] === '`') { s += t[i++]; ult = 'x'; } else { s += '${'; i += 2; chaves.push('$'); ult = '{'; } };
  const regex = () => { s += t[i++]; for (let classe = false; i < n && (classe || t[i] !== '/'); passa()) { if (t[i] === '[') classe = true; else if (t[i] === ']') classe = false; } s += t[i++]; ult = 'x'; };
  while (i < n) {
    const c = t[i], d = t[i + 1];
    if (c === '/' && d === '/') { while (i < n && t[i] !== '\n') i++; } else if (c === '/' && d === '*') { const f = t.indexOf('*/', i + 2) + 2; s += linhas(t.slice(i, f)) || ' '; i = f; }
    else if (c === '\n') { s = s.replace(/[ \t]+$/, '') + '\n'; i++; while (t[i] === ' ' || t[i] === '\t') i++; }
    else if (c === ' ' || c === '\t') { s += c; i++; } else if (c === '"' || c === "'") texto(c);
    else if (c === '`') { s += c; i++; modelo(); }
    else if (c === '/' && (ult === ')' ? depoisDeSe : ult === '' || ANTES_DE_REGEX.test(ult) || !/^(?:\]|\+\+|--|[\w$\u0080-\uffff]+)$/.test(ult))) regex();
    else if (PALAVRA.test(c)) { let p = ''; while (i < n && PALAVRA.test(t[i])) p += t[i++]; s += p; ult = ult === '.' ? 'x' : p; }
    else {
      if (c === '(') par.push(/^(?:if|while|for|with)$/.test(ult)); if (c === ')') depoisDeSe = par.pop();
      if (c === '{') chaves.push('{');
      s += c; i++; ult = (c === '+' || c === '-') && t[i - 2] === c && ult === c ? c + c : c;
      if (c === '}' && chaves.pop() === '$') modelo();
    }
  }
  return s;
}

function css(t) {
  return t.replace(/\r\n/g, '\n').replace(/"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|\/\*[^]*?\*\//g, (m, p, tudo) => (m[0] !== '/' ? m.replace(/[^\0-\xff]/gu, (c) => '\\' + c.codePointAt(0).toString(16) + ' ') : linhas(m) || (/\w/.test(tudo[p - 1] || '') && /\w/.test(tudo[p + m.length] || '') ? ' ' : '')))
    .replace(/^[ \t]+|[ \t]+$/gm, '');
}

// Todos os arquivos de código de uma pasta. O Stockfish (analise/motor/) fica de fora: ele é distribuído exatamente como foi publicado.
const lista = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (f.name === 'motor' ? [] : lista(path.join(d, f.name))) : /\.(js|css)$/.test(f.name) ? [path.join(d, f.name)] : []));
function pasta(d) {
  let antes = 0, depois = 0;
  for (const f of lista(d)) {
    const t = fs.readFileSync(f, 'utf8'), r = (f.endsWith('.js') ? js : css)(t);
    antes += Buffer.byteLength(t); depois += Buffer.byteLength(r); fs.writeFileSync(f, r);
  }
  return [antes, depois];
}

// Prova: lê o arquivo original e o enxuto com o leitor de JavaScript do próprio Node e compara as duas árvores do código
function confere(raiz, pastas) {
  const acorn = require('internal/deps/acorn/acorn/dist/acorn');
  const le = (t) => acorn.parse(t, { ecmaVersion: 'latest', sourceType: /^(?:import|export)\b/m.test(t) ? 'module' : 'script' });
  const arvore = (t) => JSON.stringify(le(t), (k, v) => {
    if (k === 'start' || k === 'end' || k === 'raw') return undefined;
    if (v instanceof RegExp) return undefined;
    if (k === 'pattern') return escapa(v.replace(/\\(?=[\u0100-\uffff])/g, ''));
    return typeof v === 'bigint' ? String(v) : v;
  });
  const ruins = [];
  let n = 0;
  for (const f of pastas.flatMap((p) => (fs.statSync(path.join(raiz, p)).isDirectory() ? lista(path.join(raiz, p)) : [path.join(raiz, p)])).filter((f) => f.endsWith('.js'))) {
    const t = fs.readFileSync(f, 'utf8'), r = js(t); n++;
    if (arvore(t) !== arvore(r) || /[\u0100-\uffff]/.test(r) || t.split('\n').length !== r.split('\n').length) ruins.push(path.relative(raiz, f));
  }
  return { n, ruins };
}

module.exports = { js, css, pasta };
if (require.main === module) {
  const { n, ruins } = confere(path.join(__dirname, '..'), ['app', 'extras', 'analise', 'sw.js', 'yt-noads.js']);
  console.log(ruins.length ? 'mudou o código de: ' + ruins.join(', ') : n + ' arquivos iguais');
  process.exit(ruins.length ? 1 : 0);
}
