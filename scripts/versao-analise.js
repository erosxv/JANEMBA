// O analisador de xadrez (pasta analise/) guarda os próprios arquivos no aparelho para abrir sem internet.
// Quem avisa o aparelho de que há coisa nova é o nome da versão, dentro do analise/sw.js. Ele sai do conteúdo dos arquivos:
// mudou qualquer um, muda o nome. O build grava (npm run build:web) e o teste confere.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PASTA = path.join(__dirname, '..', 'analise'), SW = path.join(PASTA, 'sw.js'), NOME = /const VERSAO = '([^']*)'/;
const TEXTO = /\.(js|css|html|txt|webmanifest)$/;
const lista = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? lista(path.join(d, f.name)) : [path.join(d, f.name)]));

function calcula() {
  const h = crypto.createHash('sha256');
  for (const f of lista(PASTA).map((f) => path.relative(PASTA, f).replace(/\\/g, '/')).sort()) {
    let b = fs.readFileSync(path.join(PASTA, f));
    if (TEXTO.test(f)) b = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'));   // Windows e Linux dão o mesmo resultado
    if (f === 'sw.js') b = Buffer.from(b.toString('utf8').replace(NOME, ''));          // o próprio nome não entra na conta
    h.update(f + '\0').update(b).update('\0');
  }
  return 'analise-xadrez-' + h.digest('hex').slice(0, 10);
}
const atual = () => (NOME.exec(fs.readFileSync(SW, 'utf8')) || [])[1];
function grava() {
  const v = calcula();
  if (v !== atual()) { fs.writeFileSync(SW, fs.readFileSync(SW, 'utf8').replace(NOME, () => "const VERSAO = '" + v + "'")); console.log('analise/sw.js: versão nova ' + v); }
  return v;
}
// Todo arquivo da pasta precisa estar na lista do sw.js, senão ele falta quando a pessoa estiver sem internet
function faltando() {
  const sw = fs.readFileSync(SW, 'utf8'), tem = new Set([...sw.matchAll(/'([^'\n]+\.[a-z]+|\.\/)'/g)].map((m) => m[1]));
  return lista(PASTA).map((f) => path.relative(PASTA, f).replace(/\\/g, '/')).filter((f) => f !== 'sw.js' && !(f === 'index.html' ? tem.has('./') : tem.has(f)));
}
module.exports = { calcula, atual, grava, faltando };
