// Aberturas mais jogadas, com o nome em português. Lista escrita para o CallZinha: não vem de nenhum banco de dados de fora.
import { inicio, faz, lerSan, chave } from './regras.js';

const LINHAS = `
Abertura do Peão do Rei|e4
Abertura do Peão do Rei|e4 e5
Abertura Italiana|e4 e5 Nf3 Nc6 Bc4
Italiana: Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5
Italiana: Giuoco Pianissimo|e4 e5 Nf3 Nc6 Bc4 Bc5 d3
Italiana: Giuoco Pianissimo|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O
Italiana: linha principal|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+
Gambito Evans|e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4
Defesa dos Dois Cavalos|e4 e5 Nf3 Nc6 Bc4 Nf6
Dois Cavalos: ataque em f7|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5
Dois Cavalos: ataque Fegatello|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7
Defesa Húngara|e4 e5 Nf3 Nc6 Bc4 Be7
Abertura Espanhola|e4 e5 Nf3 Nc6 Bb5
Espanhola: defesa Morphy|e4 e5 Nf3 Nc6 Bb5 a6
Espanhola: variante das Trocas|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6
Espanhola: variante Fechada|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3
Espanhola: variante Aberta|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5
Espanhola: ataque Marshall|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5
Espanhola: defesa Berlinense|e4 e5 Nf3 Nc6 Bb5 Nf6
Espanhola: muro de Berlim|e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8
Espanhola: defesa Steinitz|e4 e5 Nf3 Nc6 Bb5 d6
Espanhola: defesa Clássica|e4 e5 Nf3 Nc6 Bb5 Bc5
Espanhola: gambito Schliemann|e4 e5 Nf3 Nc6 Bb5 f5
Espanhola: defesa Bird|e4 e5 Nf3 Nc6 Bb5 Nd4
Abertura Escocesa|e4 e5 Nf3 Nc6 d4 exd4 Nxd4
Escocesa: variante Clássica|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5
Escocesa: variante Schmidt|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6
Gambito Escocês|e4 e5 Nf3 Nc6 d4 exd4 Bc4
Abertura dos Três Cavalos|e4 e5 Nf3 Nc6 Nc3
Abertura dos Quatro Cavalos|e4 e5 Nf3 Nc6 Nc3 Nf6
Quatro Cavalos: variante Espanhola|e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5
Quatro Cavalos: variante Escocesa|e4 e5 Nf3 Nc6 Nc3 Nf6 d4
Abertura Ponziani|e4 e5 Nf3 Nc6 c3
Defesa Petrov|e4 e5 Nf3 Nf6
Petrov: variante Clássica|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5
Petrov: ataque Stafford|e4 e5 Nf3 Nf6 Nxe5 Nc6
Defesa Philidor|e4 e5 Nf3 d6
Philidor: variante das Trocas|e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3
Gambito Letão|e4 e5 Nf3 f5
Gambito Elefante|e4 e5 Nf3 d5
Defesa Damiano|e4 e5 Nf3 f6
Abertura do Bispo|e4 e5 Bc4
Abertura Vienense|e4 e5 Nc3
Gambito Vienense|e4 e5 Nc3 Nf6 f4
Gambito do Rei|e4 e5 f4
Gambito do Rei Aceito|e4 e5 f4 exf4
Gambito do Rei: gambito do Cavalo|e4 e5 f4 exf4 Nf3
Gambito do Rei: gambito do Bispo|e4 e5 f4 exf4 Bc4
Gambito do Rei Recusado|e4 e5 f4 Bc5
Contragambito Falkbeer|e4 e5 f4 d5
Abertura do Centro|e4 e5 d4 exd4 Qxd4
Gambito Dinamarquês|e4 e5 d4 exd4 c3
Ataque Parham (dama em h5)|e4 e5 Qh5
Defesa Siciliana|e4 c5
Siciliana: variante Aberta|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3
Siciliana: variante Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Siciliana: variante do Dragão|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
Siciliana: Dragão, ataque Iugoslavo|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6
Siciliana: variante Clássica|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6
Siciliana: variante Scheveningen|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6
Siciliana: variante Francesa|e4 c5 Nf3 e6
Siciliana: variante Taimanov|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6
Siciliana: variante Kan|e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6
Siciliana: variante dos Quatro Cavalos|e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6
Siciliana: variante Sveshnikov|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6
Siciliana: Dragão Acelerado|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6
Siciliana: ataque Rossolimo|e4 c5 Nf3 Nc6 Bb5
Siciliana: variante Moscou|e4 c5 Nf3 d6 Bb5+
Siciliana: variante Alapin|e4 c5 c3
Siciliana: variante Fechada|e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3
Siciliana: ataque Grand Prix|e4 c5 Nc3 Nc6 f4
Siciliana: gambito Smith-Morra|e4 c5 d4 cxd4 c3
Siciliana: gambito da Ala|e4 c5 b4
Siciliana: ataque Bowdler|e4 c5 Bc4
Defesa Francesa|e4 e6
Defesa Francesa|e4 e6 d4 d5
Francesa: variante do Avanço|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3
Francesa: variante das Trocas|e4 e6 d4 d5 exd5 exd5
Francesa: variante Tarrasch|e4 e6 d4 d5 Nd2
Francesa: variante Winawer|e4 e6 d4 d5 Nc3 Bb4
Francesa: variante Clássica|e4 e6 d4 d5 Nc3 Nf6
Francesa: variante Rubinstein|e4 e6 d4 d5 Nc3 dxe4 Nxe4
Defesa Caro-Kann|e4 c6
Defesa Caro-Kann|e4 c6 d4 d5
Caro-Kann: variante do Avanço|e4 c6 d4 d5 e5 Bf5
Caro-Kann: variante das Trocas|e4 c6 d4 d5 exd5 cxd5
Caro-Kann: ataque Panov|e4 c6 d4 d5 exd5 cxd5 c4
Caro-Kann: variante Clássica|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5
Caro-Kann: variante Karpov|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7
Caro-Kann: variante Fantasia|e4 c6 d4 d5 f3
Caro-Kann: variante dos Dois Cavalos|e4 c6 Nc3 d5 Nf3
Defesa Escandinava|e4 d5
Escandinava: linha principal|e4 d5 exd5 Qxd5 Nc3 Qa5
Escandinava: variante Moderna|e4 d5 exd5 Nf6
Defesa Pirc|e4 d6 d4 Nf6 Nc3 g6
Pirc: ataque Austríaco|e4 d6 d4 Nf6 Nc3 g6 f4
Defesa Moderna|e4 g6
Defesa Moderna|e4 g6 d4 Bg7
Defesa Alekhine|e4 Nf6
Alekhine: variante Moderna|e4 Nf6 e5 Nd5 d4 d6 Nf3
Defesa Nimzowitsch|e4 Nc6
Defesa Owen|e4 b6
Defesa São Jorge|e4 a6
Abertura do Peão da Dama|d4
Abertura do Peão da Dama|d4 d5
Gambito da Dama|d4 d5 c4
Gambito da Dama Aceito|d4 d5 c4 dxc4
Gambito da Dama Recusado|d4 d5 c4 e6
Gambito da Dama Recusado|d4 d5 c4 e6 Nc3 Nf6
Gambito da Dama Recusado: variante Ortodoxa|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O
Gambito da Dama Recusado: variante das Trocas|d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5
Defesa Tarrasch|d4 d5 c4 e6 Nc3 c5
Defesa Eslava|d4 d5 c4 c6
Eslava: linha principal|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5
Eslava: variante das Trocas|d4 d5 c4 c6 cxd5 cxd5
Defesa Semieslava|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6
Contragambito Albin|d4 d5 c4 e5
Defesa Chigorin|d4 d5 c4 Nc6
Abertura Catalã|d4 Nf6 c4 e6 g3
Sistema Londres|d4 d5 Bf4
Sistema Londres|d4 Nf6 Bf4
Sistema Londres|d4 d5 Nf3 Nf6 Bf4 e6 e3
Sistema Colle|d4 d5 Nf3 Nf6 e3
Ataque Trompowsky|d4 Nf6 Bg5
Ataque Torre|d4 Nf6 Nf3 e6 Bg5
Ataque Veresov|d4 d5 Nc3 Nf6 Bg5
Londres: ataque Jobava|d4 d5 Nc3 Nf6 Bf4
Gambito Blackmar-Diemer|d4 d5 e4 dxe4 Nc3
Defesa Índia|d4 Nf6
Defesa Índia|d4 Nf6 c4
Defesa Índia do Rei|d4 Nf6 c4 g6
Defesa Índia do Rei|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
Índia do Rei: variante Clássica|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5
Índia do Rei: variante Sämisch|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3
Índia do Rei: ataque dos Quatro Peões|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4
Defesa Grünfeld|d4 Nf6 c4 g6 Nc3 d5
Grünfeld: variante das Trocas|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7
Defesa Nimzo-Índia|d4 Nf6 c4 e6 Nc3 Bb4
Nimzo-Índia: variante Clássica|d4 Nf6 c4 e6 Nc3 Bb4 Qc2
Nimzo-Índia: variante Rubinstein|d4 Nf6 c4 e6 Nc3 Bb4 e3
Defesa Índia da Dama|d4 Nf6 c4 e6 Nf3 b6
Defesa Bogo-Índia|d4 Nf6 c4 e6 Nf3 Bb4+
Benoni Moderna|d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6
Gambito Benko|d4 Nf6 c4 c5 d5 b5
Gambito Budapeste|d4 Nf6 c4 e5
Defesa Índia Antiga|d4 Nf6 c4 d6
Defesa Holandesa|d4 f5
Holandesa: variante Leningrado|d4 f5 g3 Nf6 Bg2 g6
Holandesa: variante Stonewall|d4 f5 c4 Nf6 g3 e6 Bg2 d5
Gambito Englund|d4 e5
Defesa Benoni|d4 c5
Abertura Inglesa|c4
Inglesa: variante Simétrica|c4 c5
Inglesa: Siciliana Invertida|c4 e5
Abertura Zukertort|Nf3
Abertura Réti|Nf3 d5 c4
Ataque Índio do Rei|Nf3 d5 g3
Abertura Bird|f4
Bird: gambito From|f4 e5
Abertura Larsen|b3
Abertura Polonesa|b4
Abertura Benko|g3
Abertura Grob|g4
Abertura Van Geet|Nc3
Abertura Van't Kruijs|e3
Abertura Saragossa|c3
Abertura Mieses|d3
Abertura Anderssen|a3`;

let livro = null;
export function aberturas() {   // posição -> nome da abertura ('' = posição de passagem). Só é montado quando alguém analisa
  if (livro) return livro;
  livro = new Map();
  for (const l of LINHAS.trim().split('\n')) {
    const [nome, lances] = l.split('|'), p = inicio(), ts = lances.split(' ');
    ts.forEach((t, i) => {
      const m = lerSan(p, t); if (!m) throw new Error('abertura errada: ' + l);
      faz(p, m); p.u.length = 0;
      const c = chave(p); if (i === ts.length - 1) livro.set(c, nome); else if (!livro.has(c)) livro.set(c, '');
    });
  }
  return livro;
}
