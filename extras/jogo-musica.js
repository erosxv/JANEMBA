// Jogo "Adivinhe a música": toca um trecho e quem digitar o nome primeiro ganha mais pontos.
//
// Quem abriu é o mestre: sorteia as músicas, cronometra, confere os chutes e conta os pontos. O nome só vai para os outros no fim da rodada.
// Cada aparelho toca o vídeo no próprio player do YouTube, escondido. A lista já traz o vídeo de cada música, então o jogo não depende
// de nenhum serviço de busca; se um vídeo sair do ar, o mestre passa para a próxima.
// Mensagens do mestre: mesa (escolhas da entrada), conta (3, 2, 1), round, hint, hit, miss, reveal e final. Dos outros: oi e guess.
(function () {
  'use strict';

  // cada linha: música|quem canta|vídeo|outros nomes que valem
  const LISTA = {
    br: `Envolver|Anitta|hFCjGiawJi4
Show das Poderosas|Anitta|YWFCcltlH4U
Vai Malandra|Anitta|kDhptBT_-VI
Trem-Bala|Ana Vilela|sWhy1VcvvgY
Ainda Bem|Marisa Monte|t7M89YJAPhM
Garota de Ipanema|Tom Jobim|ZUy58vm8GqY|The Girl from Ipanema
Aquarela|Toquinho|FH-8ydKbc08
País Tropical|Jorge Ben Jor|efVH5sMcO1A
Mas Que Nada|Jorge Ben Jor|hg0XftC43Zo
Tempo Perdido|Legião Urbana|LqmRIG1plVU
Que País É Este|Legião Urbana|kFpkyT_KPpc
Pais e Filhos|Legião Urbana|bvIMBVBRpJU
Faroeste Caboclo|Legião Urbana|eL6zdEwRKws
Deixa Acontecer|Grupo Revelação|wo4pWZApd2Y
Ousadia e Alegria|Thiaguinho|x99goMBV47M
Ela Vai Voltar|Charlie Brown Jr|KgAZWXqK7Ac|Todos os Defeitos de uma Mulher Perfeita
Zóio de Lula|Charlie Brown Jr|aa8BTdr4x48
Só os Loucos Sabem|Charlie Brown Jr|P3fzWuwVB5s
Céu Azul|Charlie Brown Jr|DzhwydXmtH4
Proibida pra Mim|Charlie Brown Jr|TJRIZS4Z7Mw|Grazon
Dias de Luta, Dias de Glória|Charlie Brown Jr|p0-NFoGWTdI
Lugar ao Sol|Charlie Brown Jr|xDiuHDnppf4
Velha Infância|Tribalistas|zwqrmEMB0wc
Já Sei Namorar|Tribalistas|lHpOgOX41gE
Asa Branca|Luiz Gonzaga|zIy3EwyBBI0
Oceano|Djavan|MWh78SM5G7k
Sozinho|Caetano Veloso|j9UbE1slI-Q
Anna Júlia|Los Hermanos|97hee9msbEs|Ana Julia
Pro Dia Nascer Feliz|Barão Vermelho|sQzT4VObtZs
Exagerado|Cazuza|szts-5Zs5_8
Whisky a Go Go|Roupa Nova|-YHMDNki67s
Mulher de Fases|Raimundos|x52cIFOupJY
A Mais Pedida|Raimundos|gYsOkI0swck
Eva|Banda Eva|llIX1ed1-uo
Festa|Ivete Sangalo|h2xU3E6kePw
Sorte Grande|Ivete Sangalo|ZEaI-ZQ9yMs|Poeira
Lança Perfume|Rita Lee|zFIqVUrh3zw
Ovelha Negra|Rita Lee|AWMDqcDCAgc
Me Adora|Pitty|66PrK9b_WD8
Equalize|Pitty|x7WHL-o5tMo
Vou Festejar|Beth Carvalho|KmUe9VYxJYQ
Deixa a Vida Me Levar|Zeca Pagodinho|oTREAvZbmME
Cheia de Manias|Raça Negra|Db3Zzd5D-E8
É Tarde Demais|Raça Negra|mZK0m7jMlZA
Burguesinha|Seu Jorge|bWSn9jL1g7I
Primeiros Erros|Capital Inicial|qiU_XXucYBE|Chove
À Sua Maneira|Capital Inicial|bzh6nH0RBZ0
Natasha|Capital Inicial|fQEWIPp0m_o
Vamos Fugir|Skank|XLpdc_uVSgY
Vou Deixar|Skank|j9tAJ3ZyLMY
Garota Nacional|Skank|Q2gAomSRKPI
Epitáfio|Titãs|7TunQUJdy1E
Malandragem|Cássia Eller|TlGZai-wge4
Cedo ou Tarde|NX Zero|XdglM81b4g8
Razões e Emoções|NX Zero|NSq30B-kuMc
Fácil|Jota Quest|_iCGDVwcS08
Do Seu Lado|Jota Quest|2ixMA1-Okb8
Amei Te Ver|Tiago Iorc|W62-ZG9tPpI
Anunciação|Alceu Valença|YHMJec1lyPM
Ragatanga|Rouge|QsG8gMARRyw|Asereje`,
    funk: `Baile de Favela|MC João|kzOkza_u3Z8
Bum Bum Tam Tam|MC Fioti|_P7S2lKif-A
Olha a Explosão|MC Kevinho|P3L4zWcbFPI
Deu Onda|MC G15|2EuExm2A5Jo
Vai Embrazando|MC Zaac|Nk7S7D0CQOY
Que Tiro Foi Esse|Jojo Maronttinni|6OaziH3Z2AM
Ela é do Tipo|Kevin O Chris|B_GrvIc0dak
Vamos pra Gaiola|Kevin O Chris|0R6zBcV9JiY
Evoluiu|Kevin O Chris|_4datNzTy1o
Tudo de Bom|MC Livinho|rc3UlzUyb_U
Fazer Falta|MC Livinho|bUeuvDCrqr0
Cheia de Marra|MC Livinho|c2qOxKSnOaw
Malandramente|Dennis DJ|vu5xpM4OtMQ
Hoje|Ludmilla|Rvq7R9dwJ3U
Cheguei|Ludmilla|RNVLCr-Y7rQ
Rainha da Favela|Ludmilla|DWH349RfD7E
Parado no Bailão|MC L da Vinte|2g-N-ej5OlY
Sentadão|Pedro Sampaio|xHhQ9nVKra0
Dançarina|Pedro Sampaio|aDS7vrsr340
Rave de Favela|MC Lan|K95651TuGR8
Agora Vai Sentar|MC Jhowzinho e MC Kadinho|Um3fBC6HBeE
Tchutchuca|Bonde do Tigrão|D5bxuACADQU
Cerol na Mão|Bonde do Tigrão|10YzTRCDqaQ
Rap da Felicidade|Cidinho e Doca|7pD8k2zaLqk|Eu Só Quero É Ser Feliz
Tá Tranquilo Tá Favorável|MC Bin Laden|hPIF6mbbONA
Glamurosa|MC Marcinho|am3U2a_wpV4
Dança do Créu|MC Créu|vdvlU4cjLc8|Créu
Rabiola|MC Kevinho|9kHopAWWE-g
O Grave Bater|MC Kevinho|D-nNSzVZaS4
Oh Juliana|MC Niack|R_lAUaXE-Bs
Na Raba Toma Tapão|MC Niack|dJIUewCj2Jo
Só Quer Vrau|MC MM|6z-J3peRI2w
Envolvimento|MC Loma e as Gêmeas Lacração|pOpyq-T4fnQ
Amar, Amei|MC Don Juan|_Qub7jfzYQw
Beijinho no Ombro|Valesca Popozuda|HaU3Wfq-OD8
Plaquê de 100|MC Guimê|gyXkaO0DxB8
País do Futebol|MC Guimê|8537U3Q5k1U
Bola Rebola|Anitta e MC Zaac|MIXVQT4bmo4
Nosso Sonho|Claudinho e Buchecha|pB_9IHBT2U8
Só Love|Claudinho e Buchecha|2uMZpMAeAZA
Boladona|Tati Quebra Barraco|i6LnUOw26eU
Ela Só Pensa em Beijar|MC Leozinho|ekg_x8EwCnc|Se Ela Dança Eu Danço
Vermelho|Gloria Groove|p4aPlYN6x1Q
Tubarão Te Amo|DJ LK da Escócia|tBdx1b40rfU
Ai Preto|L7NNON|NbB6qMA2lts
Desenrola Bate Joga de Ladin|L7NNON|273pasBKH18
Vou Desafiar Você|MC Sapão|W6f8jlqRXB4`,
    sertanejo: `Evidências|Chitãozinho e Xororó|ePjtnSPFWK8
Fio de Cabelo|Chitãozinho e Xororó|N8G7cAPmx0Q
Infiel|Marília Mendonça|eCyMh-mZ1B0
Supera|Marília Mendonça|7fMttPxpcmg
Todo Mundo Vai Sofrer|Marília Mendonça|ILADw1aretk
Sentimento Louco|Marília Mendonça|mdiX9gfiBjU
Ciumeira|Marília Mendonça|KbRtA_brCQ0
Eu Sei de Cor|Marília Mendonça|2QTCKfVN1ZE
Amante Não Tem Lar|Marília Mendonça|OT7PpQEz7rc
Leão|Marília Mendonça|tI55Zu9uZEM
Notificação Preferida|Zé Neto e Cristiano|rYKOuKaWEjg
Largado às Traças|Zé Neto e Cristiano|WcTRQXtXJPs
Seu Polícia|Zé Neto e Cristiano|u2C2UU0UpZc
Camaro Amarelo|Munhoz e Mariano|ZnS0aG1xrUM
Ai Se Eu Te Pego|Michel Teló|hcm55lU9knw
Fugidinha|Michel Teló|PJkZo-kS6wk
Cuida Bem Dela|Henrique e Juliano|2Q6eFRuYa2w
Liberdade Provisória|Henrique e Juliano|ff3r10rCKFs
Vidinha de Balada|Henrique e Juliano|PnAMEe0GGG8
Até Você Voltar|Henrique e Juliano|S6JpneypYvc
Medo Bobo|Maiara e Maraisa|EQx0-ebx9ag
10%|Maiara e Maraisa|ZsLD-3lP0oU|Dez por Cento|10 por cento
Seu Astral|Jorge e Mateus|fANtA8K3ugM
Logo Eu|Jorge e Mateus|4gmR2XfjztA
Propaganda|Jorge e Mateus|mQr7XemLs8s
Amo Noite e Dia|Jorge e Mateus|v1zKuQQKCkg
Os Anjos Cantam|Jorge e Mateus|ICS6uKC93w0
Sosseguei|Jorge e Mateus|vZcjAmfkemk
Fui Fiel|Gusttavo Lima|nAuM26tkKZY
Balada|Gusttavo Lima|5NNi4JIwsCo|Balada Boa|Tchê Tcherere
Apelido Carinhoso|Gusttavo Lima|B9Mi1-qn_PQ
Bloqueado|Gusttavo Lima|14C28JSO-sg
Coração Cachorro|Ávine Vinny|pGttcnBBzW4
Batom de Cereja|Israel e Rodolffo|3vYeQLJ2as4
Meteoro|Luan Santana|MKY9bmNrSP0
Te Vivo|Luan Santana|dWpGsK8Md28
Escreve Aí|Luan Santana|b0jsquSI7lc
Chuva de Arroz|Luan Santana|rTsbSY04s1Y
É o Amor|Zezé di Camargo e Luciano|Be6ROem9ms8
No Dia em Que Eu Saí de Casa|Zezé di Camargo e Luciano|5ukX7atxjeI
Pense em Mim|Leandro e Leonardo|VD5RrI3w9Ws
Entre Tapas e Beijos|Leandro e Leonardo|bSl8qASavmE
Boate Azul|Bruno e Marrone|8HVLFySv1yQ
Dormi na Praça|Bruno e Marrone|Jxg7vJbVKDQ
Regime Fechado|Simone e Simaria|b_cNrFAVMTo
Loka|Simone e Simaria|UrT0zCmsN8c
Erro Gostoso|Simone Mendes|mr09lDl_Tfk
Jenifer|Gabriel Diniz|D2rG7pXd2LY
Nosso Quadro|Ana Castela|r9GrcxTGNWg
Pipoco|Ana Castela|69JAoslGYI8`,
    pop: `Umbrella|Rihanna|CvBfHwUxHIk
Diamonds|Rihanna|kOGBIbqXwYE
We Found Love|Rihanna|GchEVSx9XEA
Shape of You|Ed Sheeran|JGwWNGJdvx8
Perfect|Ed Sheeran|2Vv-BfVoq4g
Blinding Lights|The Weeknd|fHI8X4OXluQ
Save Your Tears|The Weeknd|XXYlFuWEuKI
Starboy|The Weeknd|Rif-RTvmmss
Bad Guy|Billie Eilish|DyDfgMOUjCI
Birds of a Feather|Billie Eilish|V9PVRfjEBTI
Shake It Off|Taylor Swift|k4iLtp2y1ts
Blank Space|Taylor Swift|gir8BEqAutk
Love Story|Taylor Swift|aXzVF3XeS8M
Rolling in the Deep|Adele|rYEDA3JcQqw
Someone Like You|Adele|hLQl3WQQoQ0
Hello|Adele|T1tl66trXTQ
Uptown Funk|Bruno Mars|OPf0YbXqDm0
Just the Way You Are|Bruno Mars|LjhCEhWiKXk
The Lazy Song|Bruno Mars|fLexgOxsZu0
Treasure|Bruno Mars|nPvuNsRccVw
Levitating|Dua Lipa|TUVcZfQe-Kw
New Rules|Dua Lipa|k2qgadSvNyU
Don't Start Now|Dua Lipa|oygrmJFKYZY
Despacito|Luis Fonsi|kJQP7kiw5Fk
Poker Face|Lady Gaga|bESGLojNYSo
Bad Romance|Lady Gaga|qrO4YZeyl0I
Shallow|Lady Gaga|bo_efYhYU2A
Die With a Smile|Lady Gaga e Bruno Mars|kPa7bsKwL-c
APT|ROSÉ e Bruno Mars|ekr2nIex040
Baby|Justin Bieber|kffacxfA7G4
Sorry|Justin Bieber|x3Y4aSXJNQ0
Love Yourself|Justin Bieber|pb4hWWMlFYg
Happy|Pharrell Williams|ZbZSe6N_BXs
Firework|Katy Perry|QGJuMBdaqIw
Roar|Katy Perry|CevxZvSJLk8
Dark Horse|Katy Perry|0KSOMA3QBU0
Halo|Beyoncé|bnVUHWCynig
Flowers|Miley Cyrus|G7KNmW9a75Y
Wrecking Ball|Miley Cyrus|My2FRPA3Gf8
Party in the USA|Miley Cyrus|-AJVcPpGuig
As It Was|Harry Styles|H5v3kku4y6Q
Watermelon Sugar|Harry Styles|E07s5ZYygMg
Gangnam Style|PSY|9bZkp7q19f0
Espresso|Sabrina Carpenter|51zjlMhdSTE
Believer|Imagine Dragons|7wtfhZwyrcc
Radioactive|Imagine Dragons|w3viBe2Q0P8
Demons|Imagine Dragons|mWRsgZuwf_8
Thunder|Imagine Dragons|fKopy74weus
Sugar|Maroon 5|Slnoeztfg68
Moves Like Jagger|Maroon 5|suRsxpoAc5w
Counting Stars|OneRepublic|hT_nvWreIhg
Dance Monkey|Tones and I|q0hyYWKXF0Q
Old Town Road|Lil Nas X|r7qovpFAGrQ
What Makes You Beautiful|One Direction|QJO3ROT-A4E
Thriller|Michael Jackson|4V90AmXnguw
Billie Jean|Michael Jackson|Zi_XLOBDo_Y
Beat It|Michael Jackson|oRdxUFDoQe0
Waka Waka|Shakira|pRpeEdMmmQ0|This Time for Africa
Wake Me Up|Avicii|IcrbM1l_BoI
Titanium|David Guetta|JRfuAukYTKg
Call Me Maybe|Carly Rae Jepsen|fWNaR-rxAic
Cheap Thrills|Sia|J1b22l1kFKY
Chandelier|Sia|2vjPBrBU-TM
See You Again|Wiz Khalifa|RgKAFK5djSk
Take On Me|a-ha|djV11Xbc914`,
    rock: `Bohemian Rhapsody|Queen|fJ9rUzIMcZQ
We Will Rock You|Queen|-tJYN-eG1zk
Don't Stop Me Now|Queen|HgzGwKwLmgM
Another One Bites the Dust|Queen|rY0WxgSXdEE
Smells Like Teen Spirit|Nirvana|hTWKbfoikeg
Come as You Are|Nirvana|vabnZ9-ex7o
Sweet Child O' Mine|Guns N' Roses|1w7OgIMMRc4
November Rain|Guns N' Roses|8SbUC-UaAxE
Welcome to the Jungle|Guns N' Roses|o1tj2zJ2Wvg
Back in Black|AC/DC|pAgnJDJN4VA
Highway to Hell|AC/DC|l482T0yNkeo
Thunderstruck|AC/DC|v2AC41dglnM
Hotel California|Eagles|dLl4PZtxia8
Stairway to Heaven|Led Zeppelin|QkF3oxziUI4
Livin' on a Prayer|Bon Jovi|lDK9QqIzhwk
It's My Life|Bon Jovi|vx2u5uUu3DE
In the End|Linkin Park|eVTXPUF4Oz4
Numb|Linkin Park|kXYiU_JCYtU
What I've Done|Linkin Park|8sgycukafqQ
Seven Nation Army|The White Stripes|0J2QdDbelmY
Mr. Brightside|The Killers|gGdGFtwCNBE
Wonderwall|Oasis|bx1Bh8ZvH84
Basket Case|Green Day|NUTGr5t3MoY
Boulevard of Broken Dreams|Green Day|Soa3gO7tL-c
American Idiot|Green Day|Ee_uujKuJMI
Californication|Red Hot Chili Peppers|YlUKcNNmywk
Under the Bridge|Red Hot Chili Peppers|GLvohMXgcBo
Can't Stop|Red Hot Chili Peppers|8DyziWtkfBw
Enter Sandman|Metallica|CD-E-LDc384
Nothing Else Matters|Metallica|tAGnKpE4NCI
Zombie|The Cranberries|6Ejga4kJUts
Creep|Radiohead|XFkzRNyygfk
Do I Wanna Know|Arctic Monkeys|bpOSxM0rNPM
Chop Suey|System of a Down|CSvFpBOe8eY
Toxicity|System of a Down|iywaBOMvYLI
The Pretender|Foo Fighters|SBjQ9tuuTJQ
Everlong|Foo Fighters|eBG7P-K-r1Y
Dream On|Aerosmith|89dGC8de0CA
I Don't Want to Miss a Thing|Aerosmith|JkK8g6FMEXE
Eye of the Tiger|Survivor|btPJPFnesV4
The Final Countdown|Europe|9jK-NcRmVcw
Bring Me to Life|Evanescence|3YxaaGgTQYM
Iris|Goo Goo Dolls|NdYWuo9OFAw
Losing My Religion|R.E.M.|xwtdhWltSIg
Last Resort|Papa Roach|j0lSpNtjPM8
Kryptonite|3 Doors Down|xPU8OAjjS4k
How You Remind Me|Nickelback|1cQh1ccqu8M
Paint It Black|The Rolling Stones|O4irXQhgMqg
Feel Good Inc|Gorillaz|HyHNuVaZJ-k
Fear of the Dark|Iron Maiden|CZH9Wd-liAo
The Trooper|Iron Maiden|X4bgXH3sJ2Q
Rock You Like a Hurricane|Scorpions|6yP1tcy9a10
Wind of Change|Scorpions|n4RjJKxsamQ
Every Breath You Take|The Police|OMOGaugKpzs
Mulher de Fases|Raimundos|x52cIFOupJY`,
    anos2000: `Crazy in Love|Beyoncé|ViwtNLUqkMY
Single Ladies|Beyoncé|4m1EFMoRFvY|Put a Ring on It
Hips Don't Lie|Shakira|DUT5rEU6pqM
Whenever, Wherever|Shakira|weRHyjj34ZE
Toxic|Britney Spears|LOZuxwVk7TU
Gimme More|Britney Spears|elueA2rofoo
Hey Ya|OutKast|-7XnDlYY9qw
In Da Club|50 Cent|z8BYGMdHDQ0
Candy Shop|50 Cent|c4Z2Ft-JIp8
Yeah|Usher|GxBSyx85Kp8
Complicated|Avril Lavigne|5NPBIwQyPWE
Sk8er Boi|Avril Lavigne|TIy3n2b7V9k|Skater Boy
Girlfriend|Avril Lavigne|Bg59q4puhmg
Since U Been Gone|Kelly Clarkson|R7UrFYvl5TE|Since You Been Gone
Umbrella|Rihanna|CvBfHwUxHIk
I Gotta Feeling|Black Eyed Peas|uSD4vsh1zDA
Where Is the Love|Black Eyed Peas|WpYeekQkAdc
Pump It|Black Eyed Peas|ZaI2IlHwmgQ
Boulevard of Broken Dreams|Green Day|Soa3gO7tL-c
Mr. Brightside|The Killers|gGdGFtwCNBE
Hey There Delilah|Plain White T's|SrIxz9wHUX8
Viva la Vida|Coldplay|dvgZkm1xWPE
Clocks|Coldplay|d020hcWA_Wg
Beautiful Day|U2|co6WMzDOh1o
Promiscuous|Nelly Furtado|0J3vgcE5i2o
Bleeding Love|Leona Lewis|Vzo-EL_62fQ
Lose Yourself|Eminem|7YuAzR2XVAM
Without Me|Eminem|YVkUvmDQ3HY
The Real Slim Shady|Eminem|eJO5HU_7_1w
Bring Me to Life|Evanescence|3YxaaGgTQYM
SexyBack|Justin Timberlake|3gOHvDP_vCs
Low|Flo Rida|U2waT9TxPU0
Apologize|OneRepublic|-rKUT6zugJ0
Hot N Cold|Katy Perry|K9udREBvMdE
I Kissed a Girl|Katy Perry|tAp9BKosZXs
Don't Cha|The Pussycat Dolls|YNSxNsr4wmA
Buttons|The Pussycat Dolls|VCLxJd1d84s
Big Girls Don't Cry|Fergie|R_vAx6pm1n0
Smack That|Akon|bKDdT_nyP54
Lonely|Akon|6EEW-9NDM5k
Bad Day|Daniel Powter|gH476CxJxfg
You're Beautiful|James Blunt|oofSnsGkops
I'm Yours|Jason Mraz|EkHTsc9PU2A
Welcome to the Black Parade|My Chemical Romance|RRKJiM9Njr8
Stronger|Kanye West|PsO6ZnUZI0g
Hung Up|Madonna|EDwb9jOVRtU
Can't Get You Out of My Head|Kylie Minogue|c18441Eh_WE
A Thousand Miles|Vanessa Carlton|Cwkej79U3ek
All the Small Things|blink-182|9Ht5RZpzPqw
The Reason|Hoobastank|fV4DiAyExN0
Just Dance|Lady Gaga|2Abk1jAONjw
Poker Face|Lady Gaga|bESGLojNYSo
This Love|Maroon 5|XPpTgCho5ZA
She Will Be Loved|Maroon 5|nIjVuRTm-dc
In the End|Linkin Park|eVTXPUF4Oz4
Numb|Linkin Park|kXYiU_JCYtU`,
  };
  const TEMAS = [['mix', 'Tudo junto'], ['br', 'Brasil'], ['funk', 'Funk'], ['sertanejo', 'Sertanejo'], ['pop', 'Pop gringo'], ['rock', 'Rock'], ['anos2000', 'Anos 2000']];
  const SEGS = 25, ARTISTA = 10, LETRAS = [15, 18, 21], REVELA = 7;   // em segundos
  const ALTURAS = [4, 8, 6, 10, 7, 3, 9, 5, 7];   // por onde cada barrinha passa enquanto a música toca

  function start(ctx) {
    const { el, api, body } = ctx, C = window.CZKit(ctx), { pixel, icone, limpos, distancia, perto, mascara, abre } = window.CZKit;
    const cfg = { theme: 'mix', total: 10 };
    const S = { fase: 'entrada', pts: {}, got: {} }, M = { n: 0, usadas: new Set() };   // S: o que está na minha tela; M: o que só o mestre sabe
    const { manda, chega, falou, todos, mestre } = C.fila(trata, false, (u, a, d) => u[0] === a && a === 'mesa' && ((u[1] = d), true));
    const espero = C.pede(() => manda('oi', {}));
    const limpo = (t, n) => api.cleanText(t == null ? '' : t).slice(0, n), nome = (id) => ctx.nameOf(id) || 'Saiu';

    // ---------------- player escondido ----------------
    let vivo = true, pl = null, pronto = null, criei = false, mudo = false, lento = location.protocol === 'app:' || !!window.Capacitor; C.aoFim(() => { vivo = false; api.duckMusic(false); });
    const CHV = 'callzinha.musica.vol'; let vol = 60;
    try { const v = localStorage.getItem(CHV), p = JSON.parse(localStorage.getItem('callzinha.prefs.v1') || '{}').musicVol; vol = Math.max(0, Math.min(100, Number(v !== null ? v : p === undefined ? 60 : p) || 0)); } catch (e) {}   // sem escolha ainda: o mesmo volume da música da sala
    const volume = (k) => { try { if (pl) pl.setVolume(mudo ? 0 : Math.round(vol * (k === undefined ? 1 : k))); } catch (e) {} };
    function player(denovo) {   // denovo: se a outra tentativa morreu sem internet, faz uma nova
      if (pronto && (criei || !denovo)) return pronto;
      const eu = pronto = api.ensureYT().then(() => new Promise((ok) => {
        if (!vivo || pronto !== eu) return;
        criei = true; const f = el('div'), i = el('div'); f.style.cssText = 'position:fixed;left:-10px;top:-10px;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden'; f.append(i); document.body.append(f);
        const p = new window.YT.Player(i, { width: '2', height: '2', playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, origin: location.origin }, events: { onReady: () => { pl = p; volume(); if (api.askYTQuality) api.askYTQuality(p, 'tiny'); ok(p); }, onStateChange: (e) => { if (e.data === 1) comecou(); }, onAutoplayBlocked: () => { S.preso = true; }, onError: falhou } });
        C.aoFim(() => { try { p.destroy(); } catch (e) {} f.remove(); });
      }));
      return eu;
    }
    function carrega(id, seg) { S.pedi = Date.now(); S.preso = false; try { pl.loadVideoById({ videoId: id, startSeconds: Math.max(0, Math.min(200, Number(seg) || 30)) }); } catch (e) {} }
    function comecou() { if (S.pedi && Date.now() - S.pedi > 2000) lento = true; S.pedi = 0; S.preso = false; if (S.ja) para(); }
    async function toca(id, seg) {
      await player(true); if (!vivo || !S.r || S.r.id !== id) return;
      const ja = S.ja === id; S.ja = ''; mudo = false; api.duckMusic(true); clearInterval(S.some); volume(); S.tocou = Date.now();
      if (!ja) carrega(id, seg); else try { pl.playVideo(); } catch (e) {}
    }
    // Nos apps (lento), o YouTube segura cada vídeo de 5 a 10 s antes de tocar. A próxima música vai carregando muda antes da contagem ou durante a resposta, no mesmo player, e fica pausada até a rodada dela
    async function adianta(x) {
      if (!x || x.id === S.ruim || !/^[\w-]{11}$/.test(x.id)) return;
      await player(); if (!vivo || !/^(conta|reveal)$/.test(S.fase)) return;
      S.ja = x.id; mudo = true; clearInterval(S.some); volume(); carrega(x.id, x.start);
    }
    function some(ms, depois) { let k = 10; clearInterval(S.some); S.some = C.cada(() => { volume(--k / 10); if (k <= 0) { clearInterval(S.some); depois(); } }, ms); }   // o som vai baixando até parar
    function para() { try { if (pl) pl.pauseVideo(); } catch (e) {} }
    const estado = () => { try { return pl ? pl.getPlayerState() : -1; } catch (e) { return -1; } };

    // ---------------- mestre ----------------
    // A lista aberta pesaria uns 60 KB a partida inteira: na fila vai só o número da linha de cada música, lida na hora de tocar
    const musica = (n) => { const [title, artist, id, ...outros] = Object.values(LISTA).flatMap((t) => t.split('\n'))[n].split('|'); return { n, title, artist, id, outros, start: 30 + ctx.rnd(30) }; };
    function numeros(k) {   // as do tema. O mesmo vídeo em dois temas é uma música só
      const vi = {}, l = new Set(); let n = 0;
      for (const t in LISTA) LISTA[t].split('\n').forEach((x) => { const id = x.split('|')[2]; if (!(id in vi)) vi[id] = n; if (k === 'mix' || k === t) l.add(vi[id]); n++; });
      return [...l];
    }
    async function acha() {   // a próxima que dá para tocar. A conferência do YouTube não respondeu? Tenta assim mesmo
      let reserva = null;
      for (let k = 0; M.fila.length && k < 6; k++) { const m = musica(M.fila.shift()), i = await api.fetchVideoInfo(m.id); if (i.title) return m; if (!i.blocked) reserva = reserva || m; }
      return reserva;
    }
    const busca = () => { M.px = null; const p = M.prox = acha(); p.then((m) => { if (M.prox === p) M.px = m; }); return p; };
    const prox = () => (M.px && M.n < cfg.total ? { id: M.px.id, start: M.px.start } : null);   // vai antes da contagem e junto com a resposta, para cada um ir carregando
    async function comeca() {
      M.fase = 'prepara'; S.sala.pinta(); const l = ctx.shuffle(numeros(cfg.theme)); M.fila = l.filter((n) => !M.usadas.has(n)).concat(l.filter((n) => M.usadas.has(n)));   // jogando de novo, as que já tocaram ficam por último
      M.n = 0; M.pts = {}; ctx.people().forEach((id) => { M.pts[id] = 0; }); const [m] = await Promise.race([Promise.all([busca(), player(true)]), new Promise((r) => C.depois(() => r([]), 15e3))]);
      if (!vivo) return;
      if (!m) { M.fase = ''; S.sala.pinta(); api.toast('Não deu para carregar as músicas. Confira a internet.'); return; }
      M.fase = 'conta'; todos('pre', { px: prox() }); C.depois(() => segue(() => { todos('conta', {}); C.depois(() => segue(roda, 15e3), 2200); }, 7400), 100);
    }
    // A rodada só começa com a música pronta no aparelho do mestre: quem está nos apps leva quase o mesmo tempo que ele. A contagem sai um pouco antes, para acabar junto
    function segue(fn, max) { if (S.ja && S.pedi && !S.preso && Date.now() - S.pedi < max) C.depois(() => segue(fn, max), 150); else fn(); }
    async function roda() {
      const m = await M.prox; if (!vivo) return; if (!m) { acaba(); return; }
      M.n++; M.m = m; M.usadas.add(m.n); M.got = {}; M.seg = {}; M.abertas = new Set(); M.dica = null; M.fase = 'round'; M.t0 = Date.now(); busca();
      M.r = { n: M.n, total: cfg.total, id: m.id, start: m.start, dur: SEGS, m: mascara(m.title) }; todos('round', Object.assign({ scores: M.pts }, M.r));
      const dica = (n) => () => { abre(m.title, M.abertas, n); todos('hint', M.dica = { artist: m.artist, len: m.title.length, m: mascara(m.title, M.abertas) }); }, q = Math.max(1, Math.round(m.title.replace(/[^\p{L}\p{N}]/gu, '').length * .16));
      M.esperas = [C.depois(dica(0), ARTISTA * 1000), ...LETRAS.map((s) => C.depois(dica(q), s * 1000)), C.depois(revela, SEGS * 1000)];
    }
    function revela() {
      if (M.fase !== 'round') return;
      M.fase = 'reveal'; M.esperas.forEach(clearTimeout);
      todos('reveal', M.ult = { n: M.n, total: cfg.total, title: M.m.title, artist: M.m.artist, scores: M.pts, got: M.got, id: M.m.id, s: M.seg, px: prox() });
      C.depois(() => segue(M.n < cfg.total ? roda : acaba, 15e3), REVELA * 1000);
    }
    function acaba() { M.fase = 'final'; todos('final', { scores: M.pts }); }
    function falhou() {   // o vídeo não toca fora do YouTube: troca de música sem gastar a rodada
      const cedo = S.ja; S.ja = ''; S.pedi = 0; if (cedo) S.ruim = cedo; if (!ctx.isMaster) return;
      if (cedo) { if (M.px && M.px.id === cedo) busca(); return; }   // era a que estava carregando para a próxima rodada: já escolhe outra
      if (M.fase !== 'round' || Object.keys(M.got).length) return;
      M.fase = 'troca'; M.esperas.forEach(clearTimeout); M.n--; roda();
    }
    function certo(t, m) {
      const g = ctx.norm(t); if (!g) return false;
      return [m.title, ...m.outros].some((x) => { const n = ctx.norm(x), q = (s) => s.replace(/ /g, ''); return (' ' + g + ' ').includes(' ' + n + ' ') || (n.includes(g) && g.length >= Math.max(4, n.length * .6)) || Math.min(distancia(g, n), distancia(q(g), q(n))) <= Math.floor(n.length / 5); });   // aceita uma letra errada a cada cinco
    }
    function chute(de, t) {
      if (M.fase !== 'round' || M.got[de] || !t) return;
      if (!(de in M.pts)) M.pts[de] = 0;
      if (certo(t, M.m)) {
        const s = (Date.now() - M.t0) / 1000, pts = Math.max(20, 100 - Math.floor(s * 3)) + (Object.keys(M.got).length ? 0 : 20);
        M.got[de] = pts; M.seg[de] = Math.round(s * 10) / 10; M.pts[de] += pts; todos('hit', { p: de, pts, scores: M.pts, s: M.seg[de] });
        if (ctx.people().every((id) => M.got[id] || (M.n > 1 && !falou.has(id)))) C.depois(revela, 1200);   // está na sala, mas nem abriu o jogo: depois da primeira rodada, não espera
      } else {
        const g = ctx.norm(t), art = ctx.norm(M.m.artist), quem = !M.dica && g.length > 3 && (' ' + art + ' ').includes(' ' + g + ' ');
        const q = quem ? 2 : [M.m.title, ...M.m.outros].some((x) => perto(g, ctx.norm(x))) ? 1 : 0; todos('miss', q ? { p: de, q } : { p: de, t });   // quase certo: os outros ficam sabendo, mas não veem o que foi
      }
    }
    function reenvia() {
      if (M.fase === 'conta') { manda('pre', { px: prox() }); return; }
      if (C.avisa()) return;
      if (M.fase === 'round') { manda('round', Object.assign({ scores: M.pts }, M.r, { dur: Math.max(3, SEGS - (Date.now() - M.t0) / 1000) })); if (M.dica) manda('hint', M.dica); }
      else if (M.fase === 'reveal') manda('reveal', M.ult); else if (M.fase === 'final') manda('final', { scores: M.pts });
    }

    // ---------------- telas ----------------
    function entrada() {
      S.fase = 'entrada'; M.fase = ''; const lg = el('div', 'mu-logo'), g = C.logo('Música', 9); lg.append(pixel('Adivinhe a', g.getAttribute('width') > 270 ? 3 : 2), g);   // alinhado à direita: o acento do Ú fica livre
      S.sala = C.entrada({ id: 'musica', nome: 'Adivinhe a música', logo: lg, cor: '#ff5fa8', sombra: '#8c2457', cfg, avisa: (c) => manda('mesa', c), comeca,
        ops: [{ k: 'theme', n: 'Tema', v: TEMAS, menu: 2 }, { k: 'total', n: 'Rodadas', v: [[5, '5'], [10, '10'], [15, '15']] }],
        falta: () => (M.fase ? 'Preparando' : ''), dica: 'Digite o nome da música. Quem acerta antes ganha mais. A música da sala fica muda durante o jogo.' });
    }

    // volume só meu, de 5 em 5; nasce na primeira rodada, e o mesmo controle vai passando de tela em tela
    let vl = null;
    function meuVolume() {
      if (vl) return vl;
      const vb = el('i'), vi = el('input'), vt = el('span'), pinta = () => { vb.style.setProperty('--v', vol + '%'); C.escreve(vt, vol + '%'); }; vl = el('label', 'mu-vol'); vi.type = 'range'; vi.min = 0; vi.max = 100; vi.step = 5; vi.value = vol; vi.setAttribute('aria-label', 'Volume da música, só para você'); vl.title = 'Volume da música, só para você'; vl.append(icone('nota'), vb, vi, vt);
      vi.oninput = () => { vol = Number(vi.value); pinta(); volume(); try { localStorage.setItem(CHV, vol); } catch (e) {} }; pinta(); return vl;
    }

    function rodada() {
      const r = S.r, h = C.placa(), g = el('div', 'mu'), a = el('div', 'mu-a'), lado = el('div', 'mu-l'), eq = el('div', 'mu-eq'), dica = el('p', 'mu-dica'), pal = el('div', 'mu-pal'), f = C.chute('Qual é a música?', (x) => { if (S.got[ctx.me]) return; S.meu = x; mestre('guess', { t: x, n: r.n }); }), diz = C.falas(5), destrava = C.bt('Toque para ouvir', 'ouro', () => { try { pl.playVideo(); } catch (e) {} });
      C.janela(760); ctx.setStatus('rodada ' + r.n + '/' + r.total, true); h.onde('Rodada ' + r.n + '/' + r.total); eq.setAttribute('aria-hidden', 'true'); destrava.hidden = true;
      let forma = ''; const danca = (toca) => {   // as barrinhas: um desenho só, recortado em 18 colunas. Uma animação de CSS em cada uma pesava uns 400 KB com a música tocando
        const p = (eq.clientWidth + 4) / 18, a = eq.clientHeight, s = Date.now() / 1000; let d = '';
        for (let i = 0; i < 18; i++) d += 'M' + i * p + ' ' + a + 'v-' + 8 * (toca ? Math.round((C.calmo ? 6 : ALTURAS[Math.floor(s * (5 + i * 3 % 5) + i * 4) % 9]) * a / 88) : 1) + 'h' + (p - 4) + 'V' + a + 'z';
        if (d !== forma) eq.style.clipPath = "path('" + (forma = d) + "')";
      };
      const frase = () => { const t = r.art ? 'É de ' + r.art : r.len ? r.len + ' letras' : estado() !== 1 && !S.preso && Date.now() - r.vi > 1200 ? 'Carregando a música…' : 'Ouça e digite o nome da música'; if (dica.textContent !== t) dica.textContent = t; };
      S.pinta = () => {
        if (r.m) pal.replaceChildren(C.letras(r.m)); frase();
        f.certo(S.got[ctx.me]);
        lado.replaceChildren(C.placar(S.pts, S.got, (id) => S.got[id] && icone('certo')), ...(ctx.isMaster ? [C.bt('Pular música', 'q', revela)] : []));
      };
      S.diz = diz.diz; S.treme = f.treme;
      S.rel = () => { h.tempo(Math.max(0, (r.ate - Date.now()) / 1000), SEGS, true); const e = estado(); danca(e === 1); frase(); destrava.hidden = e === 1 || e === 3 || !S.tocou || !(S.preso || Date.now() - S.tocou > 12000); };   // o botão é para quando o navegador não deixa tocar sozinho
      a.append(eq, destrava, pal, dica, f.el, diz.el); g.append(a, lado, meuVolume()); body.replaceChildren(h.el, g); body.scrollTop = 0; S.pinta(); S.rel(); f.foca(); S.sala = null;   // a entrada já pode sair da memória
    }
    function resposta(d) {
      const h = C.placa(), g = el('div', 'mu fim'), a = el('div', 'mu-a'), capa = el('div', 'mu-capa'), q = {}, n = Object.keys(S.got).length, dica = el('p', 'mu-dica', !n ? 'Ninguém acertou' : '');
      C.janela(760); ctx.setStatus('rodada ' + d.n + '/' + d.total); h.onde('Rodada ' + d.n + '/' + d.total);
      if (d.id) { const i = el('img'); i.alt = ''; i.src = 'https://i.ytimg.com/vi/' + d.id + '/mqdefault.jpg'; i.onerror = () => i.remove(); capa.append(i); }
      Object.keys(S.got).forEach((id) => { q[id] = S.got[id] + (d.s[id] ? ' em ' + String(d.s[id]).replace('.', ',') + ' s' : ''); });
      a.append(capa, el('h2', '', d.title), el('p', 'mu-art', d.artist), dica);
      const lado = el('div', 'mu-l'); lado.append(C.placar(S.pts, q, (id) => S.got[id] && icone('certo'))); g.append(a, lado, meuVolume()); body.replaceChildren(h.el, g); body.scrollTop = 0; S.pinta = S.diz = S.treme = null;   // a rodada também
      const ate = Date.now() + REVELA * 1000; S.rel = () => { const f = (ate - Date.now()) / 1000; if (f < -1 && d.n < d.total) { h.semTempo(); dica.textContent = 'Carregando a próxima…'; } else h.tempo(Math.max(0, f), REVELA); }; S.rel(); C.depois(() => { if (S.fase === 'reveal' && !S.ja) some(90, () => { para(); adianta(d.px); }); }, (REVELA - 1.1) * 1000);
    }
    C.cada(() => { if (S.fase === 'round' || S.fase === 'reveal') S.rel(); }, 150);

    // ---------------- mensagens ----------------
    function trata(de, a, d, velha = 0) {   // velha: há quantos ms a mensagem saiu, se chegou atrasada
      if (ctx.isMaster) { if (a === 'oi') { reenvia(); return; } if (a === 'guess') { if (!d.n || d.n === M.n) chute(de, limpo(d.t, 80)); return; } }
      if (de !== ctx.master) return;
      if (a === 'mesa') { espero(0); if (S.fase !== 'entrada') entrada(); C.recebe(d); }
      else if (a === 'pre') { if (S.fase === 'conta') return; S.fase = 'conta'; espero(15000); ctx.setStatus('vai começar', true); player(); adianta(d.px); C.depois(() => { if (S.fase === 'conta' && !body.querySelector('.kz-conta')) C.escreve(C.cobre(), 'Carregando', 3); }, 600); }
      else if (a === 'conta') { S.fase = 'conta'; espero(9500); ctx.setStatus('vai começar', true); const c = body.querySelector('.kz-conta'); if (c) c.remove(); C.contagem(3); player(); }
      else if (a === 'round') {
        if (!Number.isInteger(d.n) || !/^[\w-]{11}$/.test(d.id) || (S.r && S.r.n === d.n && S.r.id === d.id && /^(round|reveal)$/.test(S.fase))) return;   // repetida: era para quem chegou agora
        const dur = Math.max(1, Math.min(SEGS, Number(d.dur) || SEGS) - velha / 1000); S.fase = 'round'; espero(dur * 1000 + 4000); S.got = {}; S.pts = limpos(d.scores); S.tocou = 0;
        S.r = { n: d.n, total: Number(d.total) || 10, id: d.id, vi: Date.now(), ate: Date.now() + dur * 1000, m: typeof d.m === 'string' ? d.m.slice(0, 80) : '' }; rodada(); toca(d.id, d.start);
      } else if (a === 'hint') { if (S.fase !== 'round') return; S.r.art = limpo(d.artist, 60); S.r.len = Number(d.len) || 0; if (typeof d.m === 'string') S.r.m = d.m.slice(0, 80); S.pinta(); }
      else if (a === 'hit') {
        if (S.fase !== 'round' || typeof d.p !== 'string') return;
        const p = Number(d.pts) || 1, eu = d.p === ctx.me; S.got[d.p] = p; S.pts = limpos(d.scores); S.diz('bom', nome(d.p) + ' acertou' + (d.s ? ' em ' + String(Number(d.s)).replace('.', ',') + ' s' : '') + '  +' + p); C.som(eu ? 'certo' : 'outro'); S.pinta();
      } else if (a === 'miss') {
        if (S.fase !== 'round' || typeof d.p !== 'string') return;
        const eu = d.p === ctx.me, t = eu ? S.meu : limpo(d.t, 80), q = Number(d.q) || 0;
        if (q) S.diz('perto', eu ? '"' + t + '": ' + (q === 2 ? 'é essa voz! Falta o nome da música' : 'quase!') : nome(d.p) + (q === 2 ? ' descobriu quem canta' : ' está quase')); else if (t) S.diz('', (eu ? 'Você' : nome(d.p)) + ': ' + t);
        if (eu) { S.treme(); C.som(q ? 'quase' : 'erro'); }
      } else if (a === 'reveal') {
        if (S.fase === 'reveal' && S.vi === d.n) return;
        S.fase = 'reveal'; S.vi = d.n; espero((REVELA + 11) * 1000); S.pts = limpos(d.scores); S.got = limpos(d.got); const id = S.r && S.r.n === d.n ? S.r.id : d.id;
        resposta({ n: Number(d.n) || 0, total: Number(d.total) || 10, title: limpo(d.title, 80), artist: limpo(d.artist, 60), id: /^[\w-]{11}$/.test(id) ? id : '', s: d.s && typeof d.s === 'object' ? d.s : {}, px: d.px });
        if (d.px && (lento || estado() !== 1)) some(30, () => adianta(d.px));   // onde a música começa na hora, a de agora ainda toca na resposta e a próxima carrega só no fim
      } else if (a === 'final') { if (S.fase === 'final') return; S.fase = 'final'; espero(0); clearInterval(S.some); S.ja = ''; para(); api.duckMusic(false); S.r = S.rel = null; S.pts = limpos(d.scores); C.podio(S.pts, { nome: '🎵 Adivinhe a música', denovo: entrada }); }
    }

    ctx.state = { chega, reenvia, fim: C.desliga };
    entrada(); if (!ctx.isMaster) { mestre('oi', {}); espero(1500); }
  }

  window.CZJogoMusica = { start, onMsg: (ctx, de, a, d) => ctx.state.chega(de, a, d), resync: (ctx) => ctx.state.reenvia(), destroy: (ctx) => ctx.state.fim() };
})();
