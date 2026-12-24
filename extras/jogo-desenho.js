// Jogo "Desenha e adivinha", no estilo do Gartic: na sua vez, cada um escolhe 1 de 3 palavras e desenha; os outros chutam.
// Acertar antes vale mais (10, 9, 8... até 5). Quem desenha ganha 10 no primeiro acerto e 1 em cada um dos seguintes.
//
// Quem abriu o jogo é o mestre: decide a ordem, cronometra e conta os pontos. Só quem desenha conhece a palavra: é o aparelho dele que
// confere os chutes, dá as dicas de letras e conta a palavra no fim da vez.
// Mensagens, em pacotes (veja "fila" em jogo-kit.js):
//   do mestre: mesa (escolhas da entrada), conta (3, 2, 1), turn, go, hit, stop, res, final; sync e syncops, para quem chegou no meio
//   de quem desenha: chosen, seg (pedaço de traço), fill (balde), undo, clear, skip, hint, verdict e reveal. Dos outros: oi e guess, e quero, para quem
//   perdeu um pedaço do desenho (ficou sem internet): quem desenha manda tudo de novo, em syncops
(function () {
  'use strict';

  const W = 800, H = 600, BRANCO = 1, PINCEIS = [4, 10, 22, 44], ESCOLHE = 15, REVELA = 6;   // a borracha é um pincel branco; tempos em segundos
  // o número da cor é o que vai na mensagem: cor nova só no fim da lista
  const CORES = [['#000000', 'Preto'], ['#ffffff', 'Branco'], ['#7f8c8d', 'Cinza'], ['#c0392b', 'Vinho'], ['#ff5a5f', 'Vermelho'], ['#e67e22', 'Laranja'], ['#f1c40f', 'Amarelo'], ['#2ecc71', 'Verde'],
    ['#1e8449', 'Verde-escuro'], ['#5dade2', 'Azul-claro'], ['#2e86c1', 'Azul'], ['#1f3a93', 'Azul-escuro'], ['#8e44ad', 'Roxo'], ['#ff8fc8', 'Rosa'], ['#8d5524', 'Marrom'], ['#f5cba7', 'Bege']];
  const NA_TELA = [0, 1, 2, 14, 4, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15];

  // até 20 letras cada, para caber no botão de escolher no celular
  const PALAVRAS = {
    animais: 'cachorro|gato|elefante|girafa|leão|tigre|macaco|cobra|tartaruga|peixe|tubarão|baleia|polvo|caranguejo|borboleta|abelha|aranha|formiga|joaninha|sapo|coelho|rato|cavalo|vaca|porco|galinha|pato|coruja|pinguim|papagaio|jacaré|canguru|zebra|camelo|urso|lobo|raposa|morcego|caracol|flamingo|golfinho|minhoca|dinossauro|unicórnio|lagosta|ovelha|rinoceronte|hipopótamo|gorila|bicho-preguiça|tamanduá|tatu|capivara|ornitorrinco|camaleão|lagartixa|barata|mosca|pernilongo|grilo|escorpião|águia|tucano|pombo|pavão|avestruz|cisne|foca|água-viva|estrela-do-mar|cavalo-marinho|arraia|esquilo|castor|porco-espinho|bode|burro|hamster|panda|coala|dragão|pica-pau|beija-flor|lula|girino',
    comidas: 'pizza|hambúrguer|cachorro-quente|sorvete|bolo|pipoca|banana|maçã|abacaxi|melancia|uva|morango|cenoura|milho|ovo frito|pão|queijo|brigadeiro|coxinha|pastel|sushi|macarrão|batata frita|chocolate|pirulito|rosquinha|café|laranja|limão|tomate|pimenta|coco|sanduíche|panqueca|pudim|picolé|feijão|arroz|feijoada|cereja|abacate|churrasco|açaí|pão de queijo|cupcake|algodão-doce|lasanha|esfiha|empada|espetinho|tapioca|farofa|bacon|salsicha|camarão|sopa|salada|alface|brócolis|cebola|alho|berinjela|abóbora|pera|mamão|manga|maracujá|kiwi|jabuticaba|paçoca|bala|chiclete|biscoito|gelatina|leite|suco|refrigerante|croissant|waffle|mel|milk-shake|ovo de Páscoa|caldo de cana|marmita|cogumelo',
    objetos: 'cadeira|guarda-chuva|óculos|relógio|celular|televisão|computador|chave|tesoura|lâmpada|vela|livro|lápis|mochila|sapato|chapéu|bola|violão|escova de dentes|espelho|garrafa|xícara|garfo|panela|geladeira|ventilador|cama|sofá|escada|bicicleta|carro|avião|navio|foguete|trem|skate|balão|pipa|guitarra|microfone|fone de ouvido|câmera|martelo|ímã|presente|coroa|anel|tênis|videogame|cadeado|mesa|porta|janela|tapete|travesseiro|vassoura|balde|torneira|chuveiro|vaso sanitário|papel higiênico|pente|secador de cabelo|batom|perfume|brinco|colar|cinto|gravata|camisa|calça|meia|luva|cachecol|biquíni|mala|carteira|moeda|cofre|caneta|régua|envelope|jornal|bússola|mapa|lanterna|lupa|telescópio|microscópio|binóculo|termômetro|seringa|algemas|espada|escudo|arco e flecha|âncora|paraquedas|helicóptero|submarino|ônibus|caminhão|moto|patins|ambulância|trator|tambor|piano|flauta|dado|baralho|quebra-cabeça|ioiô|pião|controle remoto|teclado|mouse|liquidificador|micro-ondas|máquina de lavar|fogão|faca|colher|prato|canudo|cabide|agulha|botão|corda|prego|serrote|furadeira|chave de fenda|regador|extintor|semáforo|cone|bandeira|troféu|medalha|apito|raquete|haltere|gaiola|aquário|ninho|sino|árvore de Natal|ampulheta|dentadura|berço|rede|churrasqueira|pendrive|drone',
    lugares: 'praia|montanha|vulcão|ilha|castelo|hospital|escola|cinema|estádio|piscina|floresta|deserto|cachoeira|ponte|farol|fazenda|circo|parque|aeroporto|sol|lua|estrela|nuvem|chuva|arco-íris|raio|boneco de neve|árvore|flor|cacto|fogueira|tornado|planeta|pirâmide|pôr do sol|Cristo Redentor|Torre Eiffel|iglu|barraca|igreja|museu|supermercado|restaurante|padaria|farmácia|posto de gasolina|prisão|cemitério|biblioteca|teatro|zoológico|roda-gigante|montanha-russa|caverna|lago|rio|onda|pântano|horta|jardim|cidade|prédio|casa|casa na árvore|cabana|túnel|estrada|ponto de ônibus|elevador|varanda|banheiro|cozinha|sala de aula|campo de futebol|palco|granizo|eclipse|cometa|lua cheia|Saturno|raiz|folha|girassol|rosa|coqueiro|bambu|pedra|diamante|Pão de Açúcar|Muralha da China|lixeira|labirinto|oásis|enchente|mangue|metrô',
    pessoas: 'médico|bombeiro|policial|professor|cozinheiro|palhaço|astronauta|pirata|mágico|pintor|jogador de futebol|cantor|dentista|carteiro|pescador|piloto|mergulhador|ninja|rei|princesa|fantasma|vampiro|zumbi|bruxa|robô|super-herói|padeiro|goleiro|sereia|alienígena|cowboy|detetive|Papai Noel|anjo|esqueleto|enfermeira|juiz|motorista|garçom|barbeiro|costureira|jardineiro|mecânico|eletricista|pedreiro|encanador|bailarina|fotógrafo|cientista|soldado|salva-vidas|surfista|lutador|árbitro|noiva|bebê|vovó|gêmeos|rainha|príncipe|cavaleiro|viking|gladiador|múmia|lobisomem|Frankenstein|fada|duende|gigante|saci|curupira|mula sem cabeça|Chapeuzinho Vermelho|Branca de Neve|Pinóquio|Cinderela|Peter Pan|Coelho da Páscoa|espantalho|ladrão|homem das cavernas|faraó|samurai|monstro|gênio da lâmpada|maestro|cupido|boneca',
    acoes: 'dormir|correr|nadar|dançar|cantar|chorar|rir|pular|voar|pescar|cozinhar|ler|pintar|dirigir|surfar|espirrar|bocejar|abraçar|tomar banho|escovar os dentes|jogar bola|andar de bicicleta|tirar foto|fazer careta|acampar|patinar|mergulhar|tocar violão|regar plantas|empinar pipa|comer|beber|escrever|varrer|lavar a louça|passar roupa|pentear o cabelo|fazer a barba|amarrar o cadarço|subir escada|escalar|andar a cavalo|andar de skate|remar|pular corda|fazer bolo|soprar a vela|abrir presente|tossir|roncar|sonhar|pensar|gritar|beijar|dar tchau|bater palma|empurrar|puxar|cair|escorregar|tropeçar|digitar|falar no celular|tirar selfie|jogar videogame|assistir televisão|tocar bateria|meditar|levantar peso|chutar|pedir carona|plantar bananeira|jogar boliche|contar dinheiro|trocar a lâmpada|sentir frio|brindar|se esconder',
  };
  const TEMAS = [['geral', 'Tudo junto'], ['animais', 'Animais'], ['comidas', 'Comidas'], ['objetos', 'Objetos'], ['lugares', 'Lugares'], ['pessoas', 'Personagens'], ['acoes', 'Ações']];
  const lista = (k) => [...new Set((PALAVRAS[k] || Object.values(PALAVRAS).join('|')).split('|'))];

  function start(ctx) {
    const { el, api, body, me } = ctx, C = window.CZKit(ctx), { pixel, icone, limpos, perto, mascara, abre } = window.CZKit;
    const cfg = { theme: 'geral', rounds: 2, limit: 80 };
    const S = { fase: 'entrada', n: 0, pts: {}, usadas: new Set(), ferr: 'pen', cor: 0, tam: 1, risco: 0, gk: 0 }, M = { n: 0, sumiu: new Set() };   // S: o que está na minha tela; M: o que só o mestre sabe
    let U = null, g = null;   // U: as partes da tela do jogo; g: onde se desenha
    const { manda, chega, falou, todos, mestre } = C.fila(trata, true, (u, a, d) => u[0] === a && (a === 'seg' ? u[1].i === d.i && u[1].n === d.n && u[1].p.length < 600 && u[1].p.push(...d.p) : a === 'mesa' && (u[1] = d)),
      (de) => { if (de === S.vez) quero(); if (de === ctx.master) manda('oi', {}); });
    const espero = C.pede(() => manda('oi', {}));
    const texto = (t, n) => api.cleanText(t == null ? '' : t).slice(0, n), nome = (id) => ctx.nameOf(id) || 'Alguém', aqui = (id) => ctx.people().includes(id);
    const desenho = () => S.vez === me && S.fase === 'draw';   // posso desenhar agora?

    // ---------------- mestre ----------------
    const daqui = (fn, ms) => { clearTimeout(M.t); M.t = C.depois(fn, ms); };
    function comeca() {
      const o = ctx.shuffle(ctx.people()); if (o.length < 2 || M.fase === 'conta') return;   // já está começando: segurar o Enter não recomeça a contagem
      Object.assign(M, { fase: 'conta', n: 0, pts: {}, ordem: o, foram: new Set(), cfg: Object.assign({}, cfg), voltas: Array.from({ length: cfg.rounds }, () => o.slice()) }); o.forEach((id) => { M.pts[id] = 0; });
      todos('conta', {}); daqui(proxima, 2200);
    }
    function proxima() {   // voltas: quem ainda vai desenhar em cada uma. Quem chega depois entra no fim delas, quem saiu fica de fora
      const p = ctx.people(), nova = () => { if (M.voltas.length && !M.voltas[0].length) { M.voltas.shift(); M.foram.clear(); nova(); } }; nova();
      p.forEach((id) => { if (M.ordem.includes(id)) return; if (!(id in M.pts)) M.pts[id] = 0; M.voltas.forEach((v, i) => { if (i || !M.foram.has(id)) v.push(id); }); });
      M.ordem = p; M.voltas = M.voltas.map((v) => v.filter((id) => p.includes(id))); nova();
      if (p.length < 2 || !M.voltas.length) { M.fase = 'final'; todos('final', { scores: M.pts }); return; }
      M.vez = M.voltas[0].shift(); M.foram.add(M.vez); M.n++; M.fase = 'pick'; M.hits = []; M.ganhos = {}; M.mask = ''; prazo(); todos('turn', vezDe());
    }
    function prazo() { M.t0 = Date.now(); daqui(() => { M.sumiu.add(M.vez); para('nopick'); }, M.sumiu.has(M.vez) ? 8000 : 25000); }   // quem já deixou passar uma vez sem escolher a palavra ganha só 8 s, até dar sinal de vida
    const vezDe = () => ({ n: M.n, total: M.n + M.voltas.reduce((s, v) => s + v.length, 0), drawer: M.vez, round: M.cfg.rounds - M.voltas.length + 1, rounds: M.cfg.rounds, theme: M.cfg.theme, limit: M.cfg.limit, scores: M.pts });
    function para(motivo) { if (M.fase !== 'pick' && M.fase !== 'draw') return; M.fase = 'stop'; daqui(() => resultado(''), 3000); todos('stop', { n: M.n, reason: motivo }); }
    function resultado(p) { if (M.fase !== 'stop') return; M.fase = 'result'; daqui(proxima, REVELA * 1000); todos('res', M.res = { n: M.n, word: p || null, scores: M.pts, gains: M.ganhos }); }
    function soma(id, n) { M.pts[id] = (M.pts[id] || 0) + n; M.ganhos[id] = (M.ganhos[id] || 0) + n; }
    function doMestre(de, a, d) {
      if (M.sumiu.delete(de) && M.fase === 'pick' && de === M.vez) prazo(); if (a === 'oi') { reenvia(); return; }
      if (d.n !== M.n || de !== M.vez) return;
      if (a === 'chosen' && M.fase === 'pick') { M.fase = 'draw'; M.t0 = Date.now(); M.mask = texto(d.mask, 40); daqui(() => para('time'), M.cfg.limit * 1000); todos('go', { n: M.n, mask: M.mask, limit: M.cfg.limit }); }
      else if (a === 'hint') M.mask = texto(d.mask, 40);
      else if (a === 'skip') para('skip');
      else if (a === 'reveal') resultado(texto(d.word, 40));
      else if (a === 'verdict' && d.ok && M.fase === 'draw') {
        const q = String(d.who || ''); if (!q || q === M.vez || M.hits.includes(q)) return;
        const k = M.hits.push(q) - 1, pts = Math.max(5, 10 - k), dpts = k ? 1 : 10; soma(q, pts); soma(M.vez, dpts); todos('hit', { n: M.n, who: q, pts, dpts, scores: M.pts });
        if (ctx.people().every((id) => id === M.vez || M.hits.includes(id) || (M.n > 1 && !falou.has(id)))) para('all');   // não espera quem está na sala mas nem abriu o jogo
      }
    }
    if (ctx.isMaster) C.cada(() => { if (/^(pick|draw)$/.test(M.fase) && !aqui(M.vez)) para('left'); }, 1000);
    function reenvia() {   // para quem chegou no meio: a vez e o desenho até aqui
      if (C.avisa()) return; if (M.fase === 'final') { manda('final', { scores: M.pts }); return; }
      manda('sync', Object.assign(vezDe(), { phase: M.fase, mask: M.mask, rest: Math.max(3, (M.fase === 'pick' ? ESCOLHE : M.cfg.limit) - (Date.now() - M.t0) / 1000), hits: M.hits, count: S.ops.length }));
      desenhoTodo(); if (M.fase === 'result') manda('res', M.res);
    }

    // ---------------- quem desenha ----------------
    const quero = () => { if (S.vez !== me && !S.furo) { S.furo = true; S.todo = []; manda('quero', { n: S.n }); } };   // perdi um pedaço do desenho
    function desenhoTodo() {
      termina(); let l = [], n = 0; const vai = (last) => { manda('syncops', { n: S.n, ops: l, last }); l = []; n = 0; }, poe = (x) => { const z = JSON.stringify(x).length; if (l.length && n + z > 4500) vai(false); l.push(x); n += z; };
      const tudo = desde(), muito = tudo.reduce((s, o) => s + (o.p ? o.p.length : 0), 0) > 3e4;   // desenho enorme: vai um ponto sim, outro não
      tudo.forEach((o) => { if (!o.p) { poe({ t: 'f', x: o.x, y: o.y, c: o.c }); return; } const p = muito && o.p.length > 800 ? o.p.filter((v, k) => k % 4 < 2) : o.p; for (let k = 0; k < p.length; k += 900) poe({ t: 's', i: o.i, c: o.c, w: o.w, p: p.slice(k, k + 900) }); });   // traço comprido vai em pedaços: a sala joga fora mensagem com mais de 8000 letras
      vai(true);
    }
    function sorteia() { const l = lista(S.tema), v = l.filter((p) => !S.usadas.has(ctx.norm(p)) && !(S.opcoes || []).includes(p)); return ctx.shuffle(v.length > 2 ? v : l).slice(0, 3); }
    function escolhe(p) { if (S.fase !== 'pick' || S.vez !== me || S.palavra) return; S.palavra = p; S.usadas.add(ctx.norm(p)); C.som('ok'); todos('chosen', { n: S.n, mask: mascara(p) }); pinta(); }
    function dicas() {   // letras que vão aparecendo: até quatro nas palavras compridas, sempre com duas ou mais escondidas
      const p = S.palavra, n = S.n, L = p.replace(/[^\p{L}]/gu, '').length, a = new Set();
      const da = () => { if (S.n !== n || !desenho()) return; const q = a.size; abre(p, a, 1); if (a.size > q) todos('hint', { n, mask: mascara(p, a) }); };
      [[.5, 4], [.75, 6], [.62, 10], [.87, 10]].forEach(([k, min]) => { if (L >= min) C.depois(da, S.lim * k * 1000); });
    }
    function confere(de, t, k) {
      const c = ctx.norm(t), w = ctx.norm(S.palavra); if (!c || de === me || S.certos.has(de)) return;
      const ok = (' ' + c + ' ').includes(' ' + w + ' '), close = !ok && perto(c, w);
      if (!ok) diz(close ? 'perto' : '', nome(de) + ': ' + t + (close ? '  (quase)' : ''));
      todos('verdict', { n: S.n, who: de, ok, close, k: Number.isInteger(k) ? k : 0, t: ok || close ? '' : t });   // o quase certo não vai escrito para a sala: seria dica para os outros
    }

    // ---------------- desenho ----------------
    function risca(o, de) {   // desenha o traço a partir do ponto "de", com curvas que passam pelo meio de cada pedaço. Um ponto de cada vez: chegue ele em quantos pedaços for, sai igual em todo mundo (o balde depende disso)
      const p = o.p, mx = (k) => (p[k] + p[k - 2]) / 2; if (!g) return; g.strokeStyle = g.fillStyle = CORES[o.c][0]; g.lineWidth = o.w; g.lineCap = g.lineJoin = 'round';
      for (let k = de * 2; k < p.length; k += 2) {
        g.beginPath(); if (!k) { g.arc(p[0], p[1], o.w / 2, 0, 7); g.fill(); continue; }
        if (k > 2) { g.moveTo(mx(k - 2), mx(k - 1)); g.quadraticCurveTo(p[k - 2], p[k - 1], mx(k), mx(k + 1)); } else g.moveTo(p[0], p[1]); g.lineTo(p[k], p[k + 1]); g.stroke();
      }
    }
    function balde(x, y, c) {
      x = Math.round(x); y = Math.round(y); if (!g || !(x >= 0 && y >= 0 && x < W && y < H)) return;
      const im = g.getImageData(0, 0, W, H), d = im.data, h = parseInt(CORES[c][0].slice(1), 16), N = [h >> 16, h >> 8 & 255, h & 255], i0 = (y * W + x) * 4, A = [d[i0], d[i0 + 1], d[i0 + 2]];
      const longe = (k) => Math.abs(d[k * 4] - A[0]) + Math.abs(d[k * 4 + 1] - A[1]) + Math.abs(d[k * 4 + 2] - A[2]); if (N.every((v, k) => Math.abs(v - A[k]) < 4)) return;
      const vi = new Uint8Array(W * H), igual = (k) => !vi[k] && longe(k) <= 60, pilha = [y * W + x];
      while (pilha.length) {
        let k = pilha.pop(); if (!igual(k)) continue; const ini = k - k % W, fim = ini + W; while (k > ini && igual(k - 1)) k--;
        for (let a = false, b = false; k < fim && igual(k); k++) { vi[k] = 1; const cima = k >= W && igual(k - W), baixo = k < W * (H - 1) && igual(k + W); if (cima && !a) pilha.push(k - W); if (baixo && !b) pilha.push(k + W); a = cima; b = baixo; }
      }
      // na beirada, o ponto é uma mistura da cor antiga com a do traço: troca só a parte antiga, e o contorno não fica com uma franja clara
      for (let v = 1, k = W + 1; v < H - 1; v++, k += 2) for (let u = 1; u < W - 1; u++, k++) {
        if (vi[k]) continue; const p = vi[k - 1] ? 1 : vi[k + 1] ? -1 : vi[k - W] ? W : vi[k + W] ? -W : 0; if (!p || vi[k + p]) continue;
        const q = longe(k), r = longe(k + p); if (q < r * .95) for (let j = 0; j < 3; j++) d[k * 4 + j] = N[j] + (d[(k + p) * 4 + j] - N[j]) * q / r;
      }
      for (let k = 0; k < vi.length; k++) if (vi[k]) { d[k * 4] = N[0]; d[k * 4 + 1] = N[1]; d[k * 4 + 2] = N[2]; }
      g.putImageData(im, 0, 0);
    }
    const desde = () => S.ops.slice(S.ops.map((o) => o.t).lastIndexOf('c') + 1);   // o que está à vista: depois da última limpeza
    function refaz() { if (!g) return; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); desde().forEach((o) => { if (o.t === 's') risca(o, 0); else balde(o.x, o.y, o.c); }); }
    const cor = (c) => (Number.isInteger(c) && CORES[c] ? c : 0);
    function aplica(a, d) {
      if (a === 'seg') {
        if (!Number.isInteger(d.i) || !Array.isArray(d.p)) return; const p = d.p.slice(0, 2400).map((v, k) => Math.max(0, Math.min(k % 2 ? H : W, Math.round(Number(v) || 0)))); if (p.length % 2) p.pop();
        let o = S.riscos.get(d.i); if (!o) { S.riscos.set(d.i, o = { t: 's', i: d.i, c: cor(d.c), w: PINCEIS.includes(d.w) ? d.w : PINCEIS[1], p: [] }); S.ops.push(o); }
        const de = o.p.length / 2; o.p.push(...p); risca(o, de);
      } else if (a === 'fill') { const o = { t: 'f', x: Number(d.x) || 0, y: Number(d.y) || 0, c: cor(d.c) }; S.ops.push(o); balde(o.x, o.y, o.c); }
      else if (a === 'clear') { S.ops.push({ t: 'c' }); refaz(); }
      else { const o = S.ops.pop(); if (o && o.t === 's') S.riscos.delete(o.i); refaz(); }
    }
    // O traço dos outros chega em pedaços: cada quadro da tela desenha um pouco, e a linha corre em vez de pular
    let quadro = 0; const passo = (a, d) => { S.passos.push([a, d]); if (document.hidden || C.minimizado()) termina(); else if (!quadro) quadro = requestAnimationFrame(corre); };
    function termina() { cancelAnimationFrame(quadro); quadro = 0; S.passos.splice(0).forEach((x) => aplica(x[0], x[1])); }
    function corre() {
      quadro = 0; const l = S.passos; let n = Math.max(2, Math.ceil(l.reduce((s, x) => s + (x[1].p ? x[1].p.length / 2 : 1), 0) / 6));
      while (l.length && n > 0) { const [a, d] = l[0]; if (a === 'seg' && Array.isArray(d.p) && d.p.length > 2 * n) { aplica(a, Object.assign({}, d, { p: d.p.slice(0, 2 * n) })); l[0] = [a, Object.assign({}, d, { p: d.p.slice(2 * n) })]; n = 0; } else { l.shift(); aplica(a, d); n -= d.p ? d.p.length / 2 : 1; } }
      if (l.length) quadro = requestAnimationFrame(corre);
    }
    C.aoFim(() => { cancelAnimationFrame(quadro); if (g) g.canvas.width = 0; });
    const desfaz = () => { if (desenho() && S.ops.length) todos('undo', { n: S.n }); };

    function liga(cv) {   // mouse, caneta e dedo
      let t = null, x = 0, y = 0;
      const onde = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)]; };
      const parte = (p) => { for (let k = 0; k < p.length; k += 600) { const d = { n: S.n, i: t.i, c: t.c, w: t.w, p: p.slice(k, k + 600) }; aplica('seg', d); manda('seg', d); } };
      const anel = (e) => {   // o tamanho e a cor do pincel, em volta do mouse
        const r = cv.getBoundingClientRect(), d = Math.round(PINCEIS[S.tam] * r.width / W), s = U.anel.style; U.anel.hidden = !desenho() || e.pointerType === 'touch' || S.ferr === 'fill' || d < 6;
        s.width = s.height = d + 'px'; s.transform = 'translate(' + Math.round(e.clientX - r.left - d / 2) + 'px,' + Math.round(e.clientY - r.top - d / 2) + 'px)'; s.borderColor = S.ferr === 'eraser' || (t && t.c === BRANCO) ? '#8a919b' : CORES[S.cor][0];
      };
      cv.oncontextmenu = (e) => { if (S.vez === me) e.preventDefault(); };
      cv.onpointerdown = (e) => {
        if (!desenho() || t || (e.button && e.button !== 2)) return; e.preventDefault(); if (document.activeElement) document.activeElement.blur();
        const p = onde(e), apaga = e.button === 2 || S.ferr === 'eraser'; if (S.ferr === 'fill' && !apaga) { todos('fill', { n: S.n, x: p[0], y: p[1], c: S.cor }); return; }
        try { cv.setPointerCapture(e.pointerId); } catch (x) {} t = { i: ++S.risco, c: apaga ? BRANCO : S.cor, w: PINCEIS[S.tam], q: e.pointerId }; [x, y] = p; parte(p); anel(e);
      };
      cv.onpointermove = (e) => {
        anel(e); if (!t || e.pointerId !== t.q || !desenho()) return; const l = [], v = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        (v.length ? v : [e]).forEach((k) => { const p = onde(k); if (Math.abs(p[0] - x) + Math.abs(p[1] - y) > 2) { l.push(...p); [x, y] = p; } }); if (l.length) parte(l);
      };
      cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = (e) => { if (t && e.pointerId === t.q) t = null; }; cv.onpointerleave = () => { if (!t) U.anel.hidden = true; };
      cv.addEventListener('wheel', (e) => { if (!desenho()) return; e.preventDefault(); S.tam = Math.max(0, Math.min(3, S.tam + (e.deltaY > 0 ? -1 : 1))); U.fer(); anel(e); }, { passive: false });
    }
    const tecla = (e) => {
      if (!U || !desenho() || C.minimizado() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return; const k = e.key.toLowerCase(), f = { b: 'pen', e: 'eraser', g: 'fill' }[k];
      if (e.ctrlKey || e.metaKey) { if (k === 'z') { e.preventDefault(); desfaz(); } } else if (f && !e.altKey) { S.ferr = f; U.fer(); }
    };
    document.addEventListener('keydown', tecla); C.aoFim(() => document.removeEventListener('keydown', tecla));

    // ---------------- telas ----------------
    function entrada() {
      S.fase = 'entrada'; S.n = 0; U = g = null; M.fase = ''; clearTimeout(M.t);
      const lg = el('div', 'dz-logo'), k = C.logo('Desenha', 9).getAttribute('width') / 41, sub = pixel('e adivinha', 3), CS = [['#ff5a5f', '#8f2328'], ['#ff9f43', '#8f5013'], ['#f5c000', '#7f6300'], ['#3ddc97', '#1a7a50'], ['#5dade2', '#28628a'], ['#b388ff', '#5f3fa3'], ['#ff8fc8', '#97456f']];
      [...'Desenha'].forEach((c, i) => { const x = pixel(c, k); x.style.color = CS[i][0]; x.style.setProperty('--kz2', CS[i][1]); lg.append(x); }); lg.style.cssText = 'display:flex;gap:' + k + 'px'; sub.classList.add('menor');
      C.entrada({ id: 'desenho', nome: 'Desenha e adivinha', logo: [lg, sub], cfg, avisa: (c) => manda('mesa', c), comeca,
        ops: [{ k: 'theme', n: 'Tema', v: TEMAS, menu: 2 }, { k: 'rounds', n: 'Rodadas', v: [[1, '1'], [2, '2'], [3, '3']] }, { k: 'limit', n: 'Tempo', v: [60, 80, 100, 120].map((n) => [n, n + ' s']) }],
        falta: () => (ctx.people().length < 2 ? 'Falta gente' : ''), dica: 'Em cada rodada, todo mundo desenha uma vez. Os outros chutam, e quem acerta antes ganha mais.' });
    }
    function tela() {
      const r = el('div', 'dz'), h = C.placa(), cx = el('div', 'dz-tela'), cv = el('canvas'), anel = el('i', 'dz-anel'), sobre = el('div', 'dz-sobre'), faixa = el('p', 'dz-faixa'), lado = el('div', 'dz-lado'), pts = el('div'), f = C.falas(80, true), fer = el('div', 'dz-fer');
      const ch = C.chute('Qual é o desenho?', (t) => { if (S.fase !== 'draw') return false; if (S.vez === me || S.certos.has(me)) return; S.meus[++S.gk] = S.chute = t; manda('guess', { n: S.n, t, k: S.gk }); });
      cv.width = W; cv.height = H; g = cv.getContext('2d', { willReadFrequently: true }); anel.hidden = sobre.hidden = faixa.hidden = true; faixa.setAttribute('role', 'status'); cx.append(cv, anel, sobre, faixa); lado.append(pts, f.el); r.append(h.el, fer, cx, lado, ch.el);
      U = { r, h, anel, sobre, faixa, pts, falas: f, ch, fer: ferramentas(fer) }; liga(cv); C.janela('calc(min(540px, 100dvh - var(--sobra) - 140px) * 4 / 3 + 372px)'); body.replaceChildren(r); body.scrollTop = 0;
    }
    function ferramentas(r) {   // devolve a função que marca o que está escolhido
      const l = [], b = (cls, rot, fn, on) => { const x = el('button', cls); x.type = 'button'; x.title = rot; x.setAttribute('aria-label', rot); x.onclick = () => { fn(); marca(); }; if (on) l.push([x, on]); return x; };
      const grupo = (cls, ...n) => { const d = el('div', cls); d.append(...n); r.append(d); }, ic = (i, rot, fn, on) => { const x = b('dz-b', rot, fn, on); x.append(icone(i)); return x; }, usa = (f) => () => { S.ferr = f; }, uso = (f) => () => S.ferr === f;
      const marca = () => l.forEach(([x, on]) => { x.classList.toggle('on', on()); x.setAttribute('aria-pressed', String(on())); });
      let certeza = 0; const pula = C.bt('Pular', 'q', () => { if (Date.now() - certeza < 3000) { todos('skip', { n: S.n }); certeza = 0; } else certeza = Date.now(); vePula(); C.depois(vePula, 3050); }); pula.title = 'Pular a sua vez: ninguém ganha pontos';
      const vePula = () => { const c = Date.now() - certeza < 3000; pula.textContent = c ? 'Certeza?' : 'Pular'; pula.classList.toggle('certeza', c); };
      grupo('dz-fs', ic('lapis', 'Lápis (B)', usa('pen'), uso('pen')), ic('borracha', 'Borracha (E, ou o botão direito)', usa('eraser'), uso('eraser')), ic('balde', 'Balde de tinta (G)', usa('fill'), uso('fill')), ic('desfaz', 'Desfazer (Ctrl+Z)', desfaz));
      grupo('dz-ts', ...PINCEIS.map((p, i) => { const x = b('dz-b', 'Pincel ' + ['fino', 'médio', 'grosso', 'gigante'][i], () => { S.tam = i; }, () => S.tam === i), d = el('i'); d.style.width = d.style.height = [4, 8, 13, 19][i] + 'px'; x.append(d); return x; }));
      grupo('dz-cs', ...NA_TELA.map((i) => { const x = b('dz-c', CORES[i][1], () => { S.cor = i; if (S.ferr === 'eraser') S.ferr = 'pen'; }, () => S.cor === i); x.style.background = CORES[i][0]; return x; }));
      grupo('dz-q', C.bt('Limpar', 'q', () => { if (desenho() && desde().length) todos('clear', { n: S.n }); }), pula); marca(); return marca;
    }
    const diz = (cls, t) => { if (U) U.falas.diz(cls, t); };
    const MOTIVO = { time: () => 'Acabou o tempo', all: () => 'Todo mundo acertou!', skip: () => nome(S.vez) + ' pulou a vez', left: () => 'Quem desenhava saiu da sala', nopick: () => nome(S.vez) + ' não escolheu a palavra' };

    function pinta() {
      if (!U) return; const eu = S.vez === me, f = S.fase, sim = S.certos.has(me), muda = (k, ...v) => { const c = v.join('|'); if (U['_' + k] === c) return false; U['_' + k] = c; return true; };
      U.r.classList.toggle('eu', eu); U.r.classList.toggle('pode', desenho()); ctx.setStatus('vez ' + S.n + '/' + S.total + ' · ' + (eu ? 'você desenha' : nome(S.vez) + ' desenha'), eu ? /^(pick|draw)$/.test(f) : f === 'draw' && !sim);
      if (muda('onde', S.n, f, S.mask, S.palavra, S.era, sim)) {
        const l = document.createDocumentFragment(), casas = (t, cls) => { const x = C.letras(t); if (cls) x.classList.add(cls); l.append(x); };
        if (S.era) casas(S.era.toUpperCase(), sim || eu ? 'sim' : 'era'); else if (eu && S.palavra) { const w = el('b'); C.escreve(w, S.palavra, innerWidth < 720 && S.palavra.length > 9 ? 2 : 3); l.append(el('span', 'm', 'Desenhe'), w); } else if (sim && S.chute) casas(S.chute.toUpperCase(), 'sim');
        else if (f === 'pick') l.append(el('span', 'm', eu ? 'Escolha o que você vai desenhar' : 'Prepare o chute')); else if (S.mask) casas(S.mask); U.h.onde(l);
      }
      if (muda('sobre', S.n, f, S.palavra, S.opcoes)) {
        const s = U.sobre; s.hidden = f !== 'pick' || (eu && !!S.palavra); s.replaceChildren();
        if (!s.hidden && eu) s.append(pixel('Sua vez!', 5), C.linhaBt(...S.opcoes.map((p) => C.bt(p, '', () => escolhe(p)))), S.trocou ? '' : C.bt('Outras palavras', 'q', () => { S.trocou = true; S.opcoes = sorteia(); C.som('anda'); pinta(); }));
        else if (!s.hidden) { const i = icone('lapis', 5); i.classList.add('dz-espera'); s.append(i, el('b', '', nome(S.vez)), el('span', '', 'está escolhendo a palavra')); }
      }
      U.faixa.hidden = f !== 'stop' && f !== 'result'; U.faixa.textContent = (MOTIVO[S.motivo] || (() => 'Fim da vez'))(); if (!desenho()) U.anel.hidden = true; U.ch.certo(sim && f !== 'pick');
      const p = Object.assign({}, S.pts), marca = (id) => { const i = id === S.vez ? 'lapis' : S.certos.has(id) && 'certo'; if (!i) return null; const x = icone(i); x.classList.add(i === 'certo' ? 'sim' : 'vez'); return x; }; ctx.people().forEach((id) => { p[id] = p[id] || 0; });
      if (muda('pts', JSON.stringify(p), JSON.stringify(S.ganhos), S.vez, [...S.certos])) { U.pts.className = 'dz-pts' + (Object.keys(p).length > 5 ? ' m' : ''); U.pts.replaceChildren(C.placar(p, S.ganhos, marca)); }
    }
    C.cada(() => {
      if (!U) return; const s = (Date.now() - S.t0) / 1000;
      if (S.fase === 'pick') { U.h.tempo(Math.max(0, ESCOLHE - s), ESCOLHE, S.vez === me); if (s >= ESCOLHE && S.vez === me && !S.palavra) escolhe(S.opcoes[0]); } else if (S.fase === 'draw') U.h.tempo(Math.max(0, S.lim - s), S.lim, true); else if (S.fase === 'result') U.h.tempo(Math.max(0, REVELA - s), REVELA);
    }, 200);
    C.cada(pinta, 1500);   // gente que entrou ou saiu

    // ---------------- mensagens ----------------
    function zera(d) {
      termina(); Object.assign(S, { n: d.n, total: Number(d.total) || 1, vez: String(d.drawer || ''), tema: String(d.theme || ''), lim: Math.max(10, Math.min(300, Number(d.limit) || 80)), pts: limpos(d.scores), certos: new Set(), ganhos: {}, mask: '', palavra: '', era: '', motivo: '',
        ops: [], riscos: new Map(), passos: [], todo: [], furo: false, opcoes: null, trocou: false, meus: {}, chute: '', quero: false, t0: Date.now() });
      if (S.vez === me) S.opcoes = sorteia(); if (!U) tela(); refaz();   // vale também para quem entra no jogo bem na sua vez
    }
    S.ops = []; S.passos = []; S.certos = new Set();
    function trata(de, a, d, velha = 0) {   // velha: há quantos ms a mensagem saiu, se chegou atrasada
      if (ctx.isMaster) doMestre(de, a, d);
      if (de === ctx.master && doJogo(a, d, velha)) return;
      if (a === 'quero') { if (S.vez === me && d.n === S.n && !S.mando) S.mando = C.depois(() => { S.mando = 0; if (S.vez === me) desenhoTodo(); }, 120); return; }
      if (a === 'syncops') { recebeTudo(de, d); return; }
      if (a === 'guess') { if (desenho() && d.n === S.n) confere(de, texto(d.t, 60), d.k); return; }
      if (de !== S.vez || d.n !== S.n || !U) { if (d.n > S.n && /^(seg|fill)$/.test(a)) S.adiante = d.n; return; } const eu = de === me;   // adiante: traço de uma vez que ainda não me contaram
      if (/^(seg|fill|undo|clear)$/.test(a)) { if (eu) aplica(a, d); else passo(a, d); }
      else if (a === 'hint') { S.mask = texto(d.mask, 40); diz('sis', eu ? 'Os outros ganharam uma letra' : 'Apareceu uma letra'); pinta(); }
      else if (a === 'verdict') {
        const q = String(d.who || ''), meu = q === me, t = texto(d.t, 60);
        if (d.ok) { if (meu) { S.certos.add(me); pinta(); } } else if (eu) return; else if (d.close) { diz('perto', meu ? 'Você: ' + (S.meus[d.k] || S.chute) + '  (quase!)' : nome(q) + ' está quase'); if (meu) C.som('quase'); } else diz('', nome(q) + ': ' + t);
        if (meu && !d.ok) U.ch.treme();
      } else if (a === 'reveal' && d.word) S.sei = texto(d.word, 40);
    }
    function recebeTudo(de, d) {   // o desenho até aqui: do mestre, para quem chegou no meio; de quem desenha, para quem perdeu um pedaço
      if (!(S.furo ? de === S.vez : S.quero && de === ctx.master) || d.n !== S.n || !U || !Array.isArray(d.ops)) return; S.todo.push(...d.ops.slice(0, 400)); if (!d.last) return;
      const tudo = S.furo; S.furo = S.quero = false; termina(); if (tudo) { S.ops = []; S.riscos = new Map(); refaz(); }
      S.todo.splice(0).forEach((o) => { if (o && o.t === 's') aplica('seg', { i: !Number.isInteger(o.i) ? -1 - S.ops.length : tudo ? o.i : -1e6 - o.i, c: o.c, w: o.w, p: o.p }); else if (o && o.t === 'f') aplica('fill', o); });
    }
    function doJogo(a, d, velha) {   // o que vem do mestre; devolve se era com ele
      const nesta = d.n === S.n && U;
      if (a === 'mesa') { espero(0); if (S.fase !== 'entrada') entrada(); C.recebe(d); }
      else if (a === 'conta') { S.fase = 'conta'; S.n = 0; U = null; espero(5000); ctx.setStatus('vai começar', true); C.contagem(3); }
      else if (a === 'turn') {
        if (!Number.isInteger(d.n) || nesta) return true; zera(d); S.t0 -= velha; S.fase = 'pick'; espero(34000); const eu = S.vez === me; if (S.adiante === S.n) { S.adiante = 0; quero(); } C.som(eu ? 'vez' : 'anda'); diz('sis', (eu ? 'Sua vez de desenhar' : 'Vez de ' + nome(S.vez))); pinta(); if (!eu) U.ch.foca();
      } else if (a === 'go') {
        if (!nesta || S.fase !== 'pick') return true; S.fase = 'draw'; S.lim = Math.max(10, Math.min(300, Number(d.limit) || S.lim)); S.t0 = Date.now() - velha; S.mask = texto(d.mask, 40); espero(S.lim * 1000 + 8000); if (S.vez === me) dicas(); else C.som('vai'); pinta(); if (S.vez !== me) U.ch.foca();
      } else if (a === 'hit') {
        if (!nesta) return true; const q = String(d.who || ''), p = Number(d.pts) || 0; S.pts = limpos(d.scores); S.certos.add(q); S.ganhos[q] = p; S.ganhos[S.vez] = (S.ganhos[S.vez] || 0) + (Number(d.dpts) || 0); diz('bom', nome(q) + ' acertou  +' + p); C.som(q === me || S.vez === me ? 'certo' : 'outro'); pinta();
      } else if (a === 'stop') {
        if (!nesta || S.fase === 'result') return true; termina(); S.fase = 'stop'; S.motivo = String(d.reason || ''); U.h.semTempo(); espero(8000); C.som(S.motivo === 'all' ? 'ok' : 'para'); pinta(); if (S.vez === me) todos('reveal', { n: S.n, word: S.palavra });
      } else if (a === 'res') {
        if (!nesta || S.fase === 'result') return true; termina(); S.fase = 'result'; S.t0 = Date.now(); S.pts = limpos(d.scores); S.ganhos = limpos(d.gains); S.era = texto(d.word, 40); if (S.era) { S.usadas.add(ctx.norm(S.era)); diz('sis', 'Era ' + S.era); } espero((REVELA + 6) * 1000); pinta();
      } else if (a === 'final') { if (S.fase === 'final') return true; termina(); S.fase = 'final'; espero(0); U = g = null; S.pts = limpos(d.scores); C.podio(S.pts, { nome: '✏️ Desenha e adivinha', denovo: entrada }); }
      else if (a === 'sync') {   // cheguei no meio, ou perdi o fio
        if (ctx.isMaster || !Number.isInteger(d.n)) return true; const novo = !nesta; if (novo) { zera(d); S.quero = true; } else S.quero = !S.ops.length && S.vez !== me && d.count > 0;
        S.fase = ['pick', 'draw', 'stop', 'result'].includes(d.phase) ? d.phase : 'pick'; const T = S.fase === 'pick' ? ESCOLHE : S.lim; if (/^(pick|draw)$/.test(S.fase)) S.t0 = Date.now() - velha - (T - Math.min(T, Number(d.rest) || T)) * 1000; if (S.vez !== me) S.mask = texto(d.mask, 40); (Array.isArray(d.hits) ? d.hits : []).forEach((id) => S.certos.add(String(id))); espero(S.lim * 1000 + 8000); pinta();
      } else return false;
      return true;
    }

    ctx.state = { chega, reenvia, fim: C.desliga };
    entrada(); if (!ctx.isMaster) { mestre('oi', {}); espero(1500); }
  }

  window.CZJogoDesenho = { start, onMsg: (ctx, de, a, d) => ctx.state.chega(de, a, d), resync: (ctx) => ctx.state.reenvia(), destroy: (ctx) => ctx.state.fim() };
})();
