// Shared fictitious "database" for the Edina Oliveira demo site, backed by localStorage.
// Every page (public site + CRM) reads/writes through this so edits made in the CRM
// (properties, blog posts, testimonials, site content, auth) and leads captured on the
// public site stay in sync. NOTE: this is a front-end only prototype — "persistence" is
// per-browser (localStorage), not a real shared server database.
(function () {
  // Guarda de reentrada: este arquivo pode ser injetado mais de uma vez no ciclo de vida da
  // página. Sem isso, a segunda execução substituía window.CRMData por um objeto novo — e o
  // cache de fotos já carregado do banco de mídia era perdido, deixando as imagens vazias.
  if (window.CRMData) return;
  const LS = {
    // v7: os 20 imóveis de exemplo saíram do ar e deram lugar ao portfólio real. A versão da
    // chave sobe junto para que navegadores que já tinham o catálogo antigo salvo o descartem
    // sozinhos — sem isso o localStorage vence o arquivo novo e a lista velha nunca sai.
    properties: 'edina_db_properties_v7',
    leads: 'edina_db_leads_v2',
    posts: 'edina_db_posts',
    testimonials: 'edina_db_testimonials_v3',
    integrations: 'edina_db_integrations',
    site: 'edina_db_site_content_v2',
    auth: 'edina_db_auth_v2',
    session: 'edina_db_session_v2',
    visits: 'edina_db_visits',
    analytics: 'edina_db_analytics_v1',
    history: 'edina_db_history_v1',
    syncHistory: 'edina_db_sync_history_v1'
  };

  const MAX_PROPERTIES = 50;
  const MAX_PROPERTIES_PRO = 100;
  const MAX_POSTS = 50;
  const MAX_POSTS_PRO = 100;
  const STORAGE_BUDGET_DEFAULT = 2 * 1024 * 1024 * 1024;
  const STORAGE_BUDGET_PRO = 5 * 1024 * 1024 * 1024;
  const PRO_UNLOCK_CODE = 'EDINA-PRO-100';

  // O catálogo real mora no banco (Firestore) e é editado pelo CRM: apagar um imóvel lá
  // tira ele do site, cadastrar põe de volta. Esta lista fica vazia de propósito — se
  // trouxesse os empreendimentos de volta, todo imóvel excluído reapareceria sozinho no
  // primeiro acesso de quem ainda não tem nada guardado.
  const seedProperties = [];

  // Vazio de propósito, como o catálogo de imóveis: os contatos reais moram no banco e
  // chegam por ele. Ficavam aqui doze contatos de exemplo que, num navegador sem nada
  // guardado, apareciam como se fossem de verdade.
  const seedLeads = [];

  const seedPosts = [
    { id: 1, title: "Mercado de alto padrão em Balneário Camboriú bate recorde em 2026", cat: "Mercado", date: "22 Jun 2026", read: "6 min", tone: 0, status: "publicado", excerpt: "Valorização média de imóveis frente-mar acelera puxada pela demanda de compradores de outros estados.", body: "O primeiro semestre de 2026 consolidou Balneário Camboriú como um dos mercados de alto padrão que mais cresce no país.\n\nCorretores da região relatam aumento expressivo na procura por unidades frente-mar, especialmente entre compradores vindos de São Paulo e do Rio Grande do Sul.\n\nEntre os fatores que explicam o movimento estão a infraestrutura urbana recente, a chegada de novos empreendimentos assinados e a percepção de segurança da região.\n\nPara quem pensa em investir, o momento pede atenção: imóveis com metragem generosa e vista desobstruída têm apresentado a valorização mais consistente." },
    { id: 2, title: "5 bairros que mais valorizaram no litoral catarinense", cat: "Mercado", date: "14 Jun 2026", read: "5 min", tone: 1, status: "publicado", excerpt: "Um raio-x das regiões com maior potencial de valorização nos próximos anos.", body: "Analisamos a evolução de preços em cinco regiões do litoral catarinense nos últimos 24 meses.\n\nPraia Brava, em Itajaí, segue na liderança, impulsionada pela chegada de empreendimentos de altíssimo padrão e por sua proximidade com áreas de preservação.\n\nNavegantes surge como alternativa para quem busca metragens maiores por um custo relativamente menor, mantendo acesso rápido à praia e à marina.\n\nA recomendação para compradores é olhar não apenas o preço atual, mas o ritmo de novos lançamentos na região." },
    { id: 3, title: "Como avaliar corretamente um imóvel de luxo", cat: "Guia", date: "02 Jun 2026", read: "7 min", tone: 2, status: "publicado", excerpt: "Os critérios que realmente pesam na precificação de imóveis de alto padrão.", body: "Avaliar um imóvel de alto padrão vai muito além do valor por metro quadrado.\n\nFatores como vista, orientação solar, qualidade de acabamento, área de lazer do condomínio e histórico de manutenção do prédio pesam diretamente no valor final.\n\nTambém é fundamental considerar a liquidez da região — imóveis muito acima da média do bairro podem levar mais tempo para serem vendidos.\n\nContar com uma avaliação profissional evita tanto a subvalorização quanto expectativas de preço fora da realidade do mercado." },
    { id: 4, title: "Tendências de arquitetura em coberturas frente-mar", cat: "Estilo", date: "25 Mai 2026", read: "4 min", tone: 0, status: "publicado", excerpt: "O que os projetos mais recentes revelam sobre o futuro do morar de luxo.", body: "As coberturas mais recentes do litoral catarinense têm priorizado integração total entre ambientes internos e externos.\n\nPiscinas de borda infinita, pé-direito duplo e fachadas de vidro são hoje praticamente um padrão nos projetos de alto padrão.\n\nTambém cresce a demanda por espaços de bem-estar dentro da própria unidade — saunas, academias privativas e spas compactos.\n\nA tendência reforça que, no segmento de luxo, a experiência dentro de casa importa tanto quanto a vista." },
    { id: 5, title: "Investir em imóveis de praia: o que considerar antes de comprar", cat: "Investimento", date: "11 Mai 2026", read: "8 min", tone: 1, status: "publicado", excerpt: "Liquidez, sazonalidade e gestão — o que avaliar antes de fechar negócio.", body: "Imóveis de praia têm uma dinâmica própria de rentabilidade, marcada pela sazonalidade.\n\nAntes de comprar para investimento, é importante entender a diferença entre valorização patrimonial e retorno com locação por temporada.\n\nRegiões com forte calendário de eventos e boa infraestrutura de serviços tendem a sustentar taxas de ocupação mais altas fora da alta temporada.\n\nBuscar uma gestão profissional da locação também faz diferença relevante no resultado final do investimento." },
    { id: 6, title: "Bastidores: tour pela cobertura duplex da Praia Brava", cat: "Tour", date: "29 Abr 2026", read: "3 min", tone: 2, status: "publicado", excerpt: "Um passeio por um dos imóveis mais exclusivos do portfólio.", body: "Neste artigo, mostramos os bastidores de uma das coberturas mais exclusivas do nosso portfólio atual.\n\nO imóvel conta com 320 m², terraço com piscina privativa e vista frontal para o mar da Praia Brava.\n\nCada ambiente foi pensado para equilibrar amplitude e conforto, com destaque para a suíte master com closet duplo.\n\nInteressados podem agendar uma visita guiada diretamente pelo WhatsApp." },
    { id: 7, title: "Guia de financiamento para imóveis acima de R$ 5 milhões", cat: "Guia", date: "—", read: "5 min", tone: 1, status: "rascunho", excerpt: "O que muda no financiamento de imóveis de altíssimo padrão.", body: "Rascunho em elaboração." }
  ];

  const seedTestimonials = [
    { id: 1, name: "Beatriz e Rodrigo Lemos", role: "Compraram a Cobertura Duplex Vista Mar", tone: 0, text: "A Edina entendeu exatamente o que buscávamos e nos apresentou o imóvel certo já na segunda visita. Todo o processo foi transparente, do primeiro contato à assinatura.", audioUrl: "" },
    { id: 2, name: "Otávio Meireles", role: "Vendeu um apartamento em Camboriú", tone: 1, text: "Profissionalismo raro no mercado. A negociação foi conduzida com muita clareza e o imóvel foi vendido pelo valor que esperávamos, dentro do prazo combinado.", audioUrl: "" },
    { id: 3, name: "Renata Colombo", role: "Comprou a Casa em Condomínio Fechado", tone: 2, text: "Buscávamos uma casa para a família há mais de um ano. A Edina trouxe opções que realmente faziam sentido para nós, sem pressa e sem pressão.", audioUrl: "" }
  ];

  const seedSiteContent = {
    // A marca da Edina vai versionada junto com o site, como a assinatura: carrega na hora,
    // não ocupa espaço no banco e continua valendo mesmo num navegador que nunca abriu o
    // painel. Continua trocável pelo CRM — o que for salvo lá passa na frente deste padrão.
    logoUrl: "media/logo-edina.png",
    // Altura dividida pela largura da logo. Guardada para o quadro dela já nascer do
    // tamanho certo: medir depois que a imagem carrega empurra tudo que vem abaixo.
    logoRatio: 1,
    faviconUrl: "media/favicon-edina.png",
    // Sem assinatura de fábrica, de propósito. Havia um arquivo embutido aqui, e como a
    // abertura acontece antes de o banco responder, era ele que aparecia em toda visita
    // nova — por cima da assinatura que a Edina tinha trocado no painel. A troca parecia
    // não pegar. Vazio significa "não mostra nada": a abertura fica só com as portas até a
    // assinatura enviada chegar, e quem nunca enviou nenhuma não vê assinatura alguma.
    signatureUrl: "",
    heroLabel: "Navegantes · Itajaí · Camboriú · Praia Brava",
    heroTitle: "Bem-vindos ao litoral de alto padrão",
    heroSubtitle: "Os melhores imóveis de alto padrão em Navegantes, Itajaí, Camboriú e Praia Brava, selecionados para quem busca vista, exclusividade e conforto.",
    heroImage: "",
    // Retrato da Edina para a seção "Sobre", também versionado com o site.
    aboutImage: "media/edina-retrato.jpg",
    metaTitle: "Edina Oliveira — Imóveis de Alto Padrão",
    metaDescription: "Edina Oliveira — Imóveis de Alto Padrão em Navegantes, Itajaí, Balneário Camboriú e Praia Brava",
    metaKeywords: "imóveis de alto padrão, litoral catarinense, casas de praia, coberturas balneário camboriú, corretora de imóveis itajaí",
    brandName: "Edina Oliveira",
    phone: "(47) 9788-6202",
    whatsapp: "554797886202",
    contactMode: "whatsapp",
    contactLink: "",
    email: "contato@edinaoliveira.com.br",
    address: "Av. Atlântica, 1200 — Praia Brava, Itajaí/SC",
    creci: "CRECI 00.000-F",
    logoWidth: 210,
    footerLogoUrl: "", footerLogoWidth: 170,
    statYears: "+12 anos", statSold: "+180", statRating: "4.9/5", statFamilies: "+950",
    servicesEyebrow: "Como Podemos Ajudar", servicesTitle: "Serviços Especializados",
    watermarkOpacity: 0.32,
    footerTagline: "Os melhores imóveis de alto padrão no litoral de Santa Catarina, em um só lugar.",
    // Texto livre do canto direito do rodapé, editável em Conteúdo do Site. Vazio = nada aparece.
    footerNote: "",
    theme: {
      accent: "#c1664a",
      tan: "#c4a886",
      cream: "#f6f3ec",
      bgAlt: "#ece5d6",
      olive: "#8a9463",
      blue: "#6e93ac",
      stone: "#cfc7b8",
      ink: "#241f18",
      headerBg: "#f6f3ec",
      footerBg: "#ece5d6"
    }
  };

  // O conteúdo do site guardado no navegador foi gravado por uma versão anterior e não conhece
  // os campos criados depois. Sem completar o que falta pelo padrão, todo campo novo nasce
  // vazio para quem já usou o site — foi o que fazia a assinatura sumir. Só preenche buraco:
  // o que a Edina escreveu continua valendo.
  function withSiteDefaults(saved) {
    const sc = { ...seedSiteContent, ...(saved || {}) };
    sc.theme = { ...seedSiteContent.theme, ...((saved || {}).theme || {}) };
    // Antes, assinatura em branco era reposta pela de fábrica — o que tornava impossível
    // apagá-la: o botão "Remover" do painel salvava vazio e o vazio virava a de fábrica de
    // novo na leitura seguinte. Em branco agora quer dizer em branco.
    return sc;
  }

  const seedVisits = [
    { id: 1, lead: "Camila Fontoura", property: "Apartamento Beira-Mar", date: "2026-07-02", time: "10:00", done: false },
    { id: 2, lead: "Bruno Castilho", property: "Cobertura Duplex Vista Mar", date: "2026-07-02", time: "15:30", done: false },
    { id: 3, lead: "Diego Herrera", property: "Casa de Praia Assinada", date: "2026-07-03", time: "11:00", done: false },
    { id: 4, lead: "Fernanda Lacerda", property: "Studio Frente Mar", date: "2026-07-01", time: "09:00", done: true },
    { id: 5, lead: "Ana Beatriz Souza", property: "Apartamento Garden", date: "2026-07-04", time: "14:00", done: false }
  ];

  const seedAuth = {
    users: [
      { id: 1, name: "Elison Crestani", username: "Elisoncf", email: "elisoncrestani@gmail.com", role: "master", active: true },
      { id: 2, name: "Edina Oliveira", username: "EdinaOliveira", email: "", role: "master", active: true },
      { id: 3, name: "Gerente Geral", username: "gerente", email: "gerente@edinaoliveira.com.br", role: "gerente", active: true },
      { id: 4, name: "Corretor Parceiro", username: "corretor", email: "corretor@edinaoliveira.com.br", role: "corretor", active: true }
    ]
  };

  // Role permission map — checked by the CRM UI to show/hide tabs and edit controls.
  // master: acesso total. gerente: opera o dia a dia (leads, imóveis, blog, depoimentos,
  // agenda) mas não vê integrações/API nem gerencia usuários. corretor: acesso restrito —
  // só visualiza imóveis e atende leads pelo kanban/lista/agenda, sem editar cadastro.
  const ROLE_PERMISSIONS = {
    master: { dashboard: true, kanban: true, leads: true, leadsExport: true, properties: true, propertiesEdit: true, blog: true, blogEdit: true, testimonials: true, testimonialsEdit: true, integrations: true, agenda: true, site: true, users: true, settings: true, values: true },
    gerente: { dashboard: true, kanban: true, leads: true, leadsExport: true, properties: true, propertiesEdit: true, blog: true, blogEdit: true, testimonials: true, testimonialsEdit: true, integrations: false, agenda: true, site: false, users: true, settings: true, values: false },
    corretor: { dashboard: true, kanban: true, leads: true, leadsExport: false, properties: true, propertiesEdit: false, blog: true, blogEdit: false, testimonials: false, testimonialsEdit: false, integrations: false, agenda: true, site: false, users: false, settings: true, values: false }
  };

  function dataUrlToBlob(url) {
    const m = /^data:([^;,]*)(;base64)?,(.*)$/.exec(url || '');
    if (!m) return new Blob([]);
    const type = m[1] || 'application/octet-stream';
    if (!m[2]) return new Blob([decodeURIComponent(m[3])], { type });
    const bin = atob(m[3]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type });
  }

  // ---- Senhas ----
  // A senha nunca é guardada como texto: fica só a impressão digital dela (SHA-256 com um
  // sal próprio de cada usuário, repetido 1000 vezes). Dá para conferir se a senha digitada
  // confere, mas não dá para ler a original de volta a partir do que está salvo — nem no
  // banco, nem no código, nem para quem tiver acesso ao Firestore.
  const SENHA_PADRAO = '123456';

  function sha256(msg) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    // UTF-8
    const bytes = [];
    for (let i = 0; i < msg.length; i++) {
      let c = msg.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0|(c>>6), 0x80|(c&63));
      else if (c < 0xd800 || c >= 0xe000) bytes.push(0xe0|(c>>12), 0x80|((c>>6)&63), 0x80|(c&63));
      else { i++; c = 0x10000 + (((c&0x3ff)<<10)|(msg.charCodeAt(i)&0x3ff));
             bytes.push(0xf0|(c>>18), 0x80|((c>>12)&63), 0x80|((c>>6)&63), 0x80|(c&63)); }
    }
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push((bitLen / Math.pow(2, i*8)) & 0xff);
    const w = new Array(64);
    const rotr = (x,n) => (x>>>n)|(x<<(32-n));
    for (let off = 0; off < bytes.length; off += 64) {
      for (let i = 0; i < 16; i++)
        w[i] = (bytes[off+i*4]<<24)|(bytes[off+i*4+1]<<16)|(bytes[off+i*4+2]<<8)|bytes[off+i*4+3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3);
        const s1 = rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10);
        w[i] = (w[i-16]+s0+w[i-7]+s1)|0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e,6)^rotr(e,11)^rotr(e,25);
        const ch = (e&f)^(~e&g);
        const t1 = (h+S1+ch+K[i]+w[i])|0;
        const S0 = rotr(a,2)^rotr(a,13)^rotr(a,22);
        const maj = (a&b)^(a&c)^(b&c);
        const t2 = (S0+maj)|0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      H = [(H[0]+a)|0,(H[1]+b)|0,(H[2]+c)|0,(H[3]+d)|0,(H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
    }
    return H.map(x => (x>>>0).toString(16).padStart(8,'0')).join('');
  }

  function novoSal() {
    let s = '';
    const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    // crypto.getRandomValues quando existir; Math.random é o plano B em navegador antigo.
    if (window.crypto && window.crypto.getRandomValues) {
      const b = new Uint8Array(16);
      window.crypto.getRandomValues(b);
      for (let i = 0; i < b.length; i++) s += abc[b[i] % abc.length];
    } else {
      for (let i = 0; i < 16; i++) s += abc[Math.floor(Math.random() * abc.length)];
    }
    return s;
  }

  // Repetir o cálculo encarece a vida de quem tentar adivinhar senhas por tentativa e erro,
  // sem pesar para quem só está entrando no painel.
  function hashSenha(senha, sal) {
    let h = sal + ':' + senha;
    for (let i = 0; i < 1000; i++) h = sha256(h);
    return h;
  }

  // Converte cadastros antigos (senha em texto) e completa quem ainda não tem senha definida.
  function protegerSenhas(auth) {
    if (!auth || !Array.isArray(auth.users)) return auth;
    auth.users.forEach(u => {
      if (u.password != null) {
        u.sal = u.sal || novoSal();
        u.passwordHash = hashSenha(String(u.password), u.sal);
        u.senhaPadrao = String(u.password) === SENHA_PADRAO;
        delete u.password;
      } else if (!u.passwordHash) {
        u.sal = novoSal();
        u.passwordHash = hashSenha(SENHA_PADRAO, u.sal);
        u.senhaPadrao = true;
      }
    });
    return auth;
  }

  // ---- Dados publicados ----
  // O CRM salva no navegador de quem edita (localStorage), que é privado por definição. Para
  // o conteúdo aparecer para TODOS os visitantes, o CRM gera data/site-data.json e as pastas
  // de mídia; subidos com o site, eles passam a ser o padrão de qualquer navegador.
  let published = null;

  // Cache local do conteúdo publicado. Na primeira visita o site precisa esperar a rede; nas
  // seguintes ele pinta na hora com a última versão conhecida e só depois confere no servidor
  // se saiu coisa nova (e aí atualiza a tela). É o que faz o carregamento parecer instantâneo.
  const PUB_CACHE = 'edina_pub_cache_v2';
  let revalidating = false;

  function primeFromCache() {
    if (published) return;
    // No navegador de quem administra o conteúdo, o que vale é o que está sendo editado aqui
    // e agora (inclusive fotos recém-enviadas). O retrato guardado do site publicado só serve
    // para visitantes — usá-lo aqui faria imóveis novos aparecerem com foto de exemplo.
    try {
      if (localStorage.getItem('edina_local_edits') === '1') return;
      const raw = localStorage.getItem(PUB_CACHE);
      if (raw) published = JSON.parse(raw);
    } catch (e) {}
  }
  function storeCache(d) {
    try { localStorage.setItem(PUB_CACHE, JSON.stringify(semImagensPesadas(d))); } catch (e) {}
  }

  function fetchPublished() {
    if (window.FirebaseDB && window.FirebaseDB.enabled) {
      return window.FirebaseDB.fetchAll().then(d => d || {});
    }
    // Com o banco configurado, o arquivo publicado não é usado — e pedi-lo devolvia 404 em
    // toda visita. A checagem olha a configuração, não o módulo, porque quem chama isto pode
    // chegar antes de o módulo do banco terminar de subir.
    if (window.EDINA_FIREBASE_CONFIG && window.EDINA_FIREBASE_CONFIG.projectId) {
      return Promise.resolve({});
    }
    return fetch('./data/site-data.json')
      .then(r => r.ok ? r.json() : null)
      .then(d => d || {})
      .catch(() => null);
  }

  function revalidate() {
    if (revalidating) return;
    revalidating = true;
    fetchPublished().then(d => {
      revalidating = false;
      if (!d) return;
      const next = JSON.stringify(d);
      if (next === JSON.stringify(published || {})) return;
      published = d;
      storeCache(d);
      // Conteúdo novo chegou depois da primeira pintura — avisa a página para redesenhar.
      try { window.dispatchEvent(new CustomEvent('edina:published-updated')); } catch (e) {}
    }).catch(() => { revalidating = false; });
  }

  function loadPublished() {
    primeFromCache();

  // Escuta o banco em tempo real: publicou de um aparelho, as abas abertas em qualquer outro
  // se atualizam sozinhas. Sem isso a tela só mudava quando a pessoa recarregava a página, e
  // dois painéis abertos mostravam versões diferentes do mesmo conteúdo.
  // Visualizações: mantém o número em dia sem depender de recarregar o painel.
  // Até onde a lista de acessos guardada neste navegador está completa. Ver fetchAnalytics.
  const LS_ANALYTICS_TRECHO = 'edina_analytics_trecho';

  // Só no painel: em página do site o ouvinte não tem para quem mostrar o número, e abrir
  // a coleção de visitas em toda visita era o que esgotava a cota de leitura do banco.
  if (/crm/i.test(location.pathname) && window.FirebaseDB && window.FirebaseDB.enabled && window.FirebaseDB.watchAnalytics) {
    window.FirebaseDB.watchAnalytics(function (novas) {
      // Chegam só as visitas novas: acumula sobre o que já está guardado em vez de trocar.
      try {
        const atual = JSON.parse(localStorage.getItem(LS.analytics) || '[]');
        const vistos = new Set(atual.map(v => String(v.ts) + '|' + String(v.path || '')));
        let maior = 0;
        (novas || []).forEach(v => {
          maior = Math.max(maior, Number(v && v.ts) || 0);
          const chave = String(v.ts) + '|' + String(v.path || '');
          if (!vistos.has(chave)) { vistos.add(chave); atual.push(v); }
        });
        while (atual.length > 20000) atual.shift();
        localStorage.setItem(LS.analytics, JSON.stringify(atual));
        // O trecho conhecido avança junto: sem isso a leitura seguinte pediria de novo ao
        // banco o que o ouvinte acabou de entregar.
        const t = JSON.parse(localStorage.getItem(LS_ANALYTICS_TRECHO) || '{}') || {};
        if (t.completoDe && maior > (Number(t.ate) || 0)) {
          t.ate = maior;
          localStorage.setItem(LS_ANALYTICS_TRECHO, JSON.stringify(t));
        }
      } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('edina:analytics-updated')); } catch (e) {}
    });
  }

  if (window.FirebaseDB && window.FirebaseDB.enabled && window.FirebaseDB.watch) {
    window.FirebaseDB.watch(function (nome, dados) {
      if (dados === undefined) return;
      published = published || {};
      if (JSON.stringify(published[nome]) === JSON.stringify(dados)) return;
      published[nome] = dados;
      storeCache(published);
      // Espelha no armazenamento local sem reenviar ao servidor.
      const chaveLocal = Object.keys(CHAVES_COMPARTILHADAS).find(k => CHAVES_COMPARTILHADAS[k] === nome);
      if (chaveLocal) {
        aplicandoDoServidor = true;
        try { localStorage.setItem(chaveLocal, JSON.stringify(semImagensPesadas(dados))); } catch (e) {}
        aplicandoDoServidor = false;
      }
      // Chegou versão nova do servidor: o que este navegador tinha guardado deixa de ser
      // "mais novo" e a tela volta a seguir o banco.
      try { localStorage.removeItem('edina_local_edits'); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent('edina:published-updated')); } catch (e) {}
    });
  }
    if (published) { revalidate(); return Promise.resolve(published); }
    return fetchPublished().then(d => {
      published = d || {};
      if (d) storeCache(d);
      return published;
    });
  }
  primeFromCache();

  function publishedFor(key) {
    if (!published) return undefined;
    if (key === LS.properties) return published.properties;
    if (key === LS.site) return published.site;
    if (key === LS.posts) return published.posts;
    if (key === LS.testimonials) return published.testimonials;
    if (key === LS.leads) return published.leads;
    if (key === LS.visits) return published.visits;
    if (key === LS.integrations) return published.integrations;
    if (key === LS.history) return published.history;
    if (key === LS.auth) return published.auth;
    return undefined;
  }

  // Marca que ESTE navegador tem edições próprias (é o de quem administra). Sem essa marca,
  // o conteúdo publicado sempre vence — inclusive para quem já visitou o site antes e tinha
  // o conteúdo de exemplo guardado no navegador.
  function markEdited() {
    try { localStorage.setItem('edina_local_edits', '1'); } catch (e) {}
  }
  // A marca acima diz "o que está neste navegador é mais novo que o publicado" e existe para
  // que uma foto recém-enviada não seja trocada pela versão antiga enquanto sobe. Assim que a
  // gravação chega ao banco isso deixa de valer: mantê-la fazia o navegador de quem administra
  // ficar preso à própria cópia para sempre — mostrando algo diferente do resto do mundo, sem
  // nunca mais atualizar.
  // A limpeza desta marca passou para acompanharEnvio, junto com o aviso de falha.
  function hasLocalEdits() {
    try { return localStorage.getItem('edina_local_edits') === '1'; } catch (e) { return false; }
  }

  function get(key, seed) {
    const pub = publishedFor(key);
    if (pub && !hasLocalEdits()) return JSON.parse(JSON.stringify(pub));
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    if (pub) return JSON.parse(JSON.stringify(pub));
    try { localStorage.setItem(key, JSON.stringify(seed)); } catch (e) {}
    return JSON.parse(JSON.stringify(seed));
  }
  // Chaves que valem para a operação inteira, não para um navegador só. Mandar a cópia ao
  // banco aqui dentro cobre toda escrita de uma vez: os contatos, por exemplo, eram alterados
  // em nove pontos diferentes do código e só dois avisavam o servidor — por isso o quadro de
  // leads ficava diferente em cada aparelho.
  const CHAVES_COMPARTILHADAS = {};
  CHAVES_COMPARTILHADAS[LS.properties] = 'properties';
  CHAVES_COMPARTILHADAS[LS.site] = 'site';
  CHAVES_COMPARTILHADAS[LS.posts] = 'posts';
  CHAVES_COMPARTILHADAS[LS.testimonials] = 'testimonials';
  CHAVES_COMPARTILHADAS[LS.leads] = 'leads';
  CHAVES_COMPARTILHADAS[LS.visits] = 'visits';
  CHAVES_COMPARTILHADAS[LS.integrations] = 'integrations';
  CHAVES_COMPARTILHADAS[LS.history] = 'history';
  // Com a senha guardada só como impressão digital, o cadastro de usuários pode ser
  // compartilhado: quem ler o banco vê quem tem acesso, não a senha de ninguém.
  CHAVES_COMPARTILHADAS[LS.auth] = 'auth';

  // Quando o dado chega pelo watch não há o que devolver — sem esta trava a atualização
  // recebida seria reenviada ao servidor, e dois aparelhos abertos ficariam se respondendo.
  let aplicandoDoServidor = false;

  // Ações em sequência — arrastar três cards no quadro, ajustar comissão campo a campo,
  // marcar vários imóveis — geravam uma gravação para cada passo. Agrupar o que acontece
  // na mesma meia-segunda reduz muito o vaivém com o servidor sem atrasar nada que se
  // perceba: a tela já mostrou a alteração, o que espera é só o envio.
  // 220ms ainda junta os passos de uma mesma ação (arrastar cards, ajustar campos em
  // sequência), mas some da percepção: metade do tempo que a alteração levava para
  // aparecer em outro aparelho era esta espera.
  const AGRUPAR_MS = 220;
  const pendentesDeEnvio = {};
  const temporizadores = {};

  // ── Gravação que falha não pode passar em silêncio ────────────────────────────────────
  // O envio ao banco era disparado e o erro, engolido. Quando o banco recusou tudo por ter
  // estourado a cota diária de leitura do plano gratuito, o painel continuou dizendo
  // "salvo": a alteração ficava só no navegador de quem editou e desaparecia em qualquer
  // outro aparelho, sem um aviso em nenhum lugar. Aconteceu, e foi assim que se descobriu.
  //
  // Agora cada envio é acompanhado: falhou, o painel avisa na tela, a alteração continua
  // guardada aqui e o envio é tentado de novo sozinho, com espera crescente.
  const RETENTAR_MS = [1500, 6000, 20000, 60000, 180000];
  const tentativas = {};
  const retentar = {};
  let ultimaFalha = null;
  // Último valor COMPLETO de cada documento, em memória. O que vai para o localStorage é
  // uma versão sem as imagens pesadas; reenviar aquela cópia numa nova tentativa apagaria
  // foto recém-enviada que ainda não virou referência no banco.
  const ultimoValorEnviado = {};

  function motivoDaFalha(e) {
    const codigo = (e && (e.code || e.name)) || '';
    const texto = String((e && e.message) || e || '');
    if (/resource-exhausted/i.test(codigo) || /quota|exhaust/i.test(texto)) {
      return { codigo: 'cota', texto: 'O banco de dados chegou ao limite diário do plano gratuito. Nada foi perdido: o que você editou está guardado neste aparelho e sobe sozinho quando o limite virar (meia-noite no horário do Pacífico, cerca de 5h da manhã aqui).' };
    }
    if (/permission-denied/i.test(codigo)) {
      return { codigo: 'permissao', texto: 'O banco de dados recusou a gravação (regras de segurança).' };
    }
    if (/unavailable|network|failed-precondition|deadline/i.test(codigo + texto)) {
      return { codigo: 'rede', texto: 'Sem conexão com o banco de dados. A alteração está guardada e sobe quando a internet voltar.' };
    }
    return { codigo: 'erro', texto: 'A gravação no banco de dados não foi aceita: ' + (texto || 'motivo não informado') };
  }

  // Quantos envios ainda estão esperando uma nova tentativa. O aviso na tela usa isto para
  // saber se ainda há algo por subir: sem isso, uma faixa acesa por uma falha antiga ficava
  // para sempre, mesmo com o banco já respondendo e nada pendente.
  function envioPendente() {
    return Object.keys(retentar).length + Object.keys(temporizadores).length;
  }

  function avisarEstadoDaGravacao(estado, detalhe) {
    try {
      window.EDINA_GRAVACAO = estado === 'ok' ? null : detalhe;
      window.dispatchEvent(new CustomEvent('edina:gravacao', { detail: { estado: estado, falha: detalhe } }));
    } catch (e) {}
  }

  function acompanharEnvio(doc, val, envio) {
    Promise.resolve(envio).then(ok => {
      if (ok === false) throw new Error('a gravação não foi confirmada pelo banco');
      tentativas[doc] = 0;
      try { localStorage.removeItem('edina_local_edits'); } catch (e) {}
      if (ultimaFalha) { ultimaFalha = null; avisarEstadoDaGravacao('ok', null); }
    }).catch(e => {
      const falha = motivoDaFalha(e);
      falha.doc = doc;
      falha.quando = Date.now();
      ultimaFalha = falha;
      // A alteração ficou só aqui: a marca precisa continuar, senão a leitura volta a
      // preferir a cópia do servidor e o que foi editado desaparece da tela.
      try { localStorage.setItem('edina_local_edits', '1'); } catch (e2) {}
      const n = tentativas[doc] = (tentativas[doc] || 0) + 1;
      // A primeira recusa nao vai para a tela. O banco recusa de vez em quando por rajada --
      // o painel pede varias coisas ao mesmo tempo ao abrir -- e a tentativa seguinte, quatro
      // segundos depois, passa. Avisar na primeira enchia a tela de alarme por um tropeco que
      // se resolvia sozinho. So a partir da SEGUNDA recusa seguida existe problema de verdade.
      if (n >= 2) avisarEstadoDaGravacao('falhou', falha);
      const espera = RETENTAR_MS[Math.min(n - 1, RETENTAR_MS.length - 1)];
      if (retentar[doc]) clearTimeout(retentar[doc]);
      retentar[doc] = setTimeout(() => {
        delete retentar[doc];
        // Reenviar o valor capturado podia ressuscitar uma versão antiga por cima de uma
        // edição posterior. Quem manda é o que está guardado agora; se já houver outro
        // envio esperando a vez, ele é mais novo e esta tentativa sai de cena.
        if (pendentesDeEnvio[doc] !== undefined) return;
        const atual = ultimoValorEnviado[doc];
        enviarAgrupado(doc, atual === undefined ? val : atual);
      }, espera);
    });
  }

  function enviarAgrupado(doc, val) {
    pendentesDeEnvio[doc] = val;
    if (temporizadores[doc]) clearTimeout(temporizadores[doc]);
    temporizadores[doc] = setTimeout(() => {
      const dados = pendentesDeEnvio[doc];
      delete pendentesDeEnvio[doc];
      delete temporizadores[doc];
      if (!(window.FirebaseDB && window.FirebaseDB.enabled)) return;
      // Contatos precisam do caminho próprio, e não do genérico: é ele que tira o anexo de
      // dentro do documento. Sem esta linha o anexo seguia embutido e o documento de
      // contatos, que tem 1 MB no total, encheria com dois ou três arquivos.
      const envio = doc === 'properties' ? window.FirebaseDB.saveProperties(dados)
                  : doc === 'site' ? window.FirebaseDB.saveSite(dados)
                  : doc === 'posts' ? window.FirebaseDB.savePosts(dados)
                  : doc === 'testimonials' ? window.FirebaseDB.saveTestimonials(dados)
                  : doc === 'leads' ? window.FirebaseDB.saveLeads(dados)
                  : window.FirebaseDB.saveDoc(doc, dados);
      ultimoValorEnviado[doc] = dados;
      acompanharEnvio(doc, dados, envio);
    }, AGRUPAR_MS);
  }

  // Fechar a aba no meio do intervalo não pode custar a alteração: o que estiver esperando
  // é despachado na saída.
  window.addEventListener('beforeunload', function () {
    Object.keys(temporizadores).forEach(doc => {
      clearTimeout(temporizadores[doc]);
      const dados = pendentesDeEnvio[doc];
      if (dados !== undefined && window.FirebaseDB && window.FirebaseDB.enabled && window.FirebaseDB.saveDoc) {
        try { window.FirebaseDB.saveDoc(doc, dados); } catch (e) {}
      }
    });
  });

  function sincronizar(key, val) {
    if (aplicandoDoServidor) return;
    const doc = CHAVES_COMPARTILHADAS[key];
    if (!doc) return;
    // A cópia publicada tem prioridade na leitura. Se ela não acompanhar a gravação que
    // acabou de acontecer, a leitura seguinte volta ao estado anterior e a alteração se
    // perde — foi o que fazia um lead mudar de etapa e voltar sozinho.
    published = published || {};
    published[doc] = JSON.parse(JSON.stringify(val));
    storeCache(published);
    if (!(window.FirebaseDB && window.FirebaseDB.enabled)) return;
    enviarAgrupado(doc, val);
  }

  // O armazenamento do navegador tem poucos megabytes. Uma imagem embutida ocupa centenas
  // de KB, e o catálogo inteiro com fotos passava de 11 MB — daí o "armazenamento cheio".
  // As imagens vivem no banco e em memória; o que fica guardado aqui é a estrutura, sem elas.
  // Teto do que o navegador guarda de imagem embutida. Eram 8 KB, definidos quando fotos
  // inteiras ainda iam dentro do dado. Hoje só passa por aqui a miniatura da capa, que é
  // limitada na origem — e cortá-la fazia o card ficar sem imagem no painel, justamente o
  // lugar para o qual ela foi criada. 44 KB acomoda a miniatura e continua barrando foto
  // cheia: cinquenta imóveis somam menos de 2 MB, dentro do que o navegador comporta.
  const TETO_GUARDADO = 44 * 1024;
  function semImagensPesadas(valor) {
    if (typeof valor === 'string') {
      return (valor.indexOf('data:') === 0 && valor.length > TETO_GUARDADO) ? '' : valor;
    }
    if (Array.isArray(valor)) return valor.map(semImagensPesadas);
    if (valor && typeof valor === 'object') {
      const out = {};
      Object.keys(valor).forEach(k => { out[k] = semImagensPesadas(valor[k]); });
      return out;
    }
    return valor;
  }

  // Navegadores que já guardaram imagens antes desta mudança continuam com o armazenamento
  // entupido e recusando qualquer gravação nova. Uma passagem no início devolve o espaço.
  // Quem visitou o site antes desta mudança ficou com contatos, agenda, histórico e
  // usuários guardados no próprio navegador — eram baixados junto com o resto. Fora do
  // painel isso não tem uso nenhum e sai daqui, para não continuar parado na máquina de
  // quem só veio olhar imóvel.
  (function limparDadosDoPainel() {
    try {
      if (/crm/i.test(location.pathname)) return;
      const doPainel = ['edina_db_leads', 'edina_db_visits', 'edina_db_history', 'edina_db_auth'];
      Object.keys(localStorage)
        .filter(k => doPainel.some(p => k.indexOf(p) === 0))
        .forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    } catch (e) {}
  })();

  (function faxinaInicial() {
    try {
      let usado = 0;
      for (let i = 0; i < localStorage.length; i++) {
        usado += (localStorage.getItem(localStorage.key(i)) || '').length;
      }
      if (usado < 3 * 1024 * 1024) return;
      [PUB_CACHE, LS.properties, LS.site, LS.posts, LS.testimonials].forEach(k => {
        try {
          const bruto = localStorage.getItem(k);
          if (!bruto || bruto.length < 100 * 1024) return;
          localStorage.setItem(k, JSON.stringify(semImagensPesadas(JSON.parse(bruto))));
        } catch (e) { try { localStorage.removeItem(k); } catch (e2) {} }
      });
    } catch (e) {}
  })();

  // Guarda aqui o que ACABOU de chegar do banco, sem devolver ao banco.
  //
  // syncProperties e syncLeads usavam set(), e set() reenvia: toda abertura do painel lia a
  // lista e gravava a mesma lista de volta, sem ninguém ter editado nada. Era uma gravação
  // por abertura, e justamente a gravação da lista inteira por cima -- o mecanismo que já
  // tinha feito um imóvel sumir. A cópia publicada também precisa acompanhar, senão a
  // leitura seguinte volta ao estado anterior.
  function guardarDoServidor(key, val) {
    const doc = CHAVES_COMPARTILHADAS[key];
    if (doc) {
      published = published || {};
      published[doc] = JSON.parse(JSON.stringify(val));
      storeCache(published);
    }
    try { localStorage.setItem(key, JSON.stringify(semImagensPesadas(val))); return true; }
    catch (e) { return false; }
  }

  function set(key, val) {
    sincronizar(key, val);
    try {
      localStorage.setItem(key, JSON.stringify(semImagensPesadas(val)));
      return true;
    } catch (e) {
      console.warn('CRMData: falha ao salvar "' + key + '" (provável limite de armazenamento do navegador excedido).', e);
      return false;
    }
  }

  // Resizes/compresses an uploaded image file client-side before it's stored as a data
  // URL, so photos don't blow past the browser's localStorage quota (a few MB total).
  // format: 'jpeg' (default, smaller, no transparency) or 'png' (keeps transparency — use
  // for logos).
  // Converts an uploaded file to a normal image Blob first if it's an iPhone HEIC/HEIF
  // photo (browsers can't decode those natively into a canvas) using the heic2any
  // WASM library, then continues to the regular resize/compress pipeline below.
  // A biblioteca que abre HEIC so e buscada no momento em que um arquivo HEIC aparece --
  // sao alguns megabytes que ninguem mais precisa baixar -- e uma vez so, porque a promessa
  // fica guardada.
  //
  // Era o heic2any 0.0.4, e ele nao dava conta: numa foto de iPhone de 2026 devolvia
  // "ERR_LIBHEIF format not supported" em um decimo de segundo. A libheif embutida nele e
  // antiga demais para o formato que os iPhones gravam hoje, e 0.0.4 e a ultima versao
  // publicada -- nao havia atualizacao para pegar. O heic-to usa a libheif atual e abriu o
  // mesmo arquivo sem reclamar.
  let heicPronto = null;
  function carregarHeic() {
    if (heicPronto) return heicPronto;
    heicPronto = import('https://cdn.jsdelivr.net/npm/heic-to@1.1.14/+esm')
      .then(m => (m && typeof m.heicTo === 'function') ? m : null)
      .catch(() => null);
    return heicPronto;
  }

  function toDecodableBlob(file) {
    const isHeic = /\.hei[cf]$/i.test(file.name || '') || /hei[cf]/i.test(file.type || '');
    if (!isHeic) return Promise.resolve(file);
    return carregarHeic().then(mod => {
      if (!mod) return file;
      // 0,94 e nao 0,85: esta conversao e so uma parada no caminho -- a foto ainda vai ser
      // redimensionada e recomprimida depois. Comprimir forte aqui jogava fora detalhe que a
      // etapa seguinte nunca teria como recuperar, e o arquivo intermediario nem chega a ser
      // guardado, entao o peso a mais nao custa nada.
      return mod.heicTo({ blob: file, type: 'image/jpeg', quality: 0.94 })
        .then(b => b || file)
        .catch(() => file);
    });
  }

  // Realce de nitidez. Reduzir uma foto sempre suaviza um pouco as bordas — é da natureza
  // da reamostragem. Um realce leve devolve a definição perdida. Passar da conta cria
  // contorno claro em volta dos objetos, o famoso "serrilhado", por isso a força é limitada.
  //
  // O filtro compara cada ponto com os quatro vizinhos: onde há borda, aumenta a diferença;
  // onde a área é lisa (céu, parede), quase nada muda — que é o que evita realçar ruído.
  function realcarNitidez(ctx, largura, altura, forca) {
    const f = Math.max(0, Math.min(1.2, Number(forca) || 0));
    if (!f || largura < 8 || altura < 8) return;
    let dados;
    try { dados = ctx.getImageData(0, 0, largura, altura); } catch (e) { return; }
    const src = dados.data;
    const orig = new Uint8ClampedArray(src);
    const centro = 1 + 4 * f;
    for (let y = 1; y < altura - 1; y++) {
      for (let x = 1; x < largura - 1; x++) {
        const i = (y * largura + x) * 4;
        for (let c = 0; c < 3; c++) {
          const v = orig[i + c] * centro
            - f * (orig[i - 4 + c] + orig[i + 4 + c]
                 + orig[i - largura * 4 + c] + orig[i + largura * 4 + c]);
          src[i + c] = v < 0 ? 0 : (v > 255 ? 255 : v);
        }
      }
    }
    ctx.putImageData(dados, 0, 0);
  }

  // Força escolhida no painel. Guardada junto com o conteúdo do site para valer em qualquer
  // aparelho que envie foto.
  // O realce deixou de ser um valor fixo aplicado a toda foto. Ele agora responde ao quanto
  // a foto foi reduzida, que e a unica coisa que ele existe para compensar.
  //
  // Medido numa foto de 1600px deste site, gravada tambem em 1600px (ou seja, sem reducao
  // nenhuma), comparada com a original:
  //
  //   sem realce   489 KB  fidelidade 40,82 dB  definicao 48,5  (a original tem 48,7)
  //   realce 0,18  583 KB  fidelidade 32,89 dB  definicao 65,5  (+34%)
  //   realce 0,40  680 KB  fidelidade 26,72 dB  definicao 78,5  (+61%)
  //   realce 0,75  801 KB  fidelidade 22,08 dB  definicao 91,4  (+87%)
  //
  // Sem reducao, a foto ja sai identica a original e qualquer realce so afasta dela — e
  // ainda engorda o arquivo, porque contorno artificial e caro de comprimir. Numa foto que
  // desce de 4000 para 1920px acontece o contrario: sem realce a definicao cai de 57 para
  // 45,8, e ai ele repoe o que a reducao levou.
  //
  // Dai a regra: proporcional ao fator de reducao, e nada quando nao ha reducao. 0,12 por
  // duplicacao acerta os dois pontos medidos (2,08x pede 0,127; 1,0x pede 0).
  function realceAutomatico(larguraOriginal, larguraFinal) {
    const fator = (larguraOriginal || 0) / Math.max(1, larguraFinal || 1);
    if (!(fator > 1.15)) return 0;
    return Math.min(0.25, 0.12 * Math.log2(fator));
  }

  // O valor do painel virou um MULTIPLICADOR do realce automatico, e nao mais uma forca
  // absoluta: 100% e o que a medicao indica, abaixo disso e mais discreto, acima e questao
  // de gosto. Assim nao existe mais posicao do controle que destrua a foto.
  function multiplicadorDeNitidez() {
    try {
      const n = (window.CRMData && window.CRMData.getSiteContentRaw)
        ? window.CRMData.getSiteContentRaw().sharpen : null;
      return n == null ? 1 : Math.max(0, Math.min(2, Number(n)));
    } catch (e) { return 1; }
  }

  function forcaDeNitidez(larguraOriginal, larguraFinal) {
    return realceAutomatico(larguraOriginal, larguraFinal) * multiplicadorDeNitidez();
  }

  // Uma imagem de fundo vazado — logo, selo, marca d'água — não pode virar JPEG: o formato
  // não guarda transparência e o canvas pinta o vazado de preto. Era o que colocava um
  // retângulo escuro atrás da logo toda vez que ela era salva.
  function temTransparencia(ctx, w, h) {
    try {
      const d = ctx.getImageData(0, 0, w, h).data;
      // De quatro em quatro pixels: basta um ponto vazado para o formato precisar de alfa.
      for (let i = 3; i < d.length; i += 16) if (d[i] < 250) return true;
      return false;
    } catch (e) { return false; }
  }

  // Escolhe o formato de saída preservando o que a imagem precisa. Com transparência, WebP
  // (que guarda alfa) e PNG como reserva; sem ela, o caminho normal de WebP/JPEG.
  function codificar(canvas, ctx, width, height, quality) {
    if (temTransparencia(ctx, width, height)) {
      const png = canvas.toDataURL('image/png');
      let webp = '';
      try { webp = canvas.toDataURL('image/webp', Math.min(0.92, quality + 0.06)); } catch (e) {}
      return (webp.indexOf('data:image/webp') === 0 && webp.length < png.length) ? webp : png;
    }
    // WebP entrega a mesma fidelidade do JPEG com cerca de 28% menos peso. Medido numa foto
    // de 1920px: 42,4 dB de fidelidade custam 260 KB em WebP e 361 KB em JPEG.
    //
    // Antes os dois eram gerados com o mesmo número de qualidade e vencia o menor arquivo.
    // Comparação errada: o número de qualidade não significa a mesma coisa nos dois
    // formatos, e em parte dos casos escolhia JPEG — jogando fora justamente a vantagem.
    // Agora o WebP é o formato, e o JPEG só entra onde o navegador não souber gerá-lo.
    let webp = '';
    try { webp = canvas.toDataURL('image/webp', quality); } catch (e) {}
    if (webp.indexOf('data:image/webp') === 0) return webp;
    return canvas.toDataURL('image/jpeg', quality);
  }

  // O navegador reduz a imagem com o filtro que o canvas mandar, e por padrao ele usa o
  // mais barato: em uma foto de 4000px descendo para 1920 metade dos pixels do original nao
  // entra na conta, e a capa sai serrilhada -- serrilhado que o olho le como sujeira e o
  // compressor ainda tem de pagar para guardar. Pedindo o filtro alto, todo pixel participa.
  //
  // Medido na capa de Navegantes (4000x1363 -> 1920x654), comparando com uma reducao
  // Lanczos feita fora do navegador: padrao 35,92 dB e 494,6 KB; filtro alto 37,35 dB e
  // 413,3 KB. Mais fiel e mais leve ao mesmo tempo.
  //
  // Tambem testei descer pela metade de cada vez, que e a receita comum para reducoes
  // grandes: ficou pior (33,78 dB), porque o Chrome ja filtra bem em um passo so e cada
  // etapa extra so acrescenta borrao. Ficou o passo unico.
  function desenharReduzido(ctx, img, width, height) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);
  }

  // realcar vem ligado por padrão: no envio comum o realce é o comportamento esperado.
  // Desligado, devolve a foto reduzida e mais nada — é assim que se guarda o original de
  // uma capa, para o botão "Resetar" ter para onde voltar.
  function resizeImage(file, maxDim, quality, format, realcar) {
    maxDim = maxDim || 1280;
    quality = quality || 0.75;
    format = format || 'jpeg';
    if (realcar === undefined) realcar = true;
    return toDecodableBlob(file).then(decodableFile => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read-failed'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('unsupported-format')); // still failed even after HEIC conversion attempt
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
            else { width = Math.round(width * (maxDim / height)); height = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          desenharReduzido(ctx, img, width, height);
          try {
            if (format === 'png') { resolve(canvas.toDataURL('image/png')); return; }
            if (realcar) realcarNitidez(ctx, width, height, forcaDeNitidez(img.width, width));
            resolve(codificar(canvas, ctx, width, height, quality));
          } catch (e) {
            reject(new Error('encode-failed'));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(decodableFile);
    }));
  }

  // Reprocessa uma foto JÁ salva (data: URL) para um novo tamanho/qualidade — usado quando
  // o usuário muda a "Qualidade das fotos" e quer aplicar aos envios anteriores também.
  //
  // O realce de nitidez NAO entra por padrao aqui, e essa e a diferenca importante em
  // relacao a resizeImage. A foto que chega nesta funcao ja passou pelo realce quando foi
  // enviada; realcar de novo empilha o efeito e, pior, engorda o arquivo -- o realce cria
  // detalhe fino, e detalhe fino e exatamente o que o compressor cobra caro para guardar.
  //
  // Medido na capa de Navegantes com o realce em 50%: as etapas que existem para ENCOLHER
  // a imagem faziam ela crescer a cada passo -- 743 KB, 928, 1045, 1106. A cota nunca era
  // alcancada e as cinco reducoes eram trabalho jogado fora.
  //
  // Quem quer o realce pede por ele: e o caso dos botoes de reprocessar do painel, onde
  // aplicar a nitidez atual as fotos ja enviadas e justamente a funcao.
  function resizeDataUrl(dataUrl, maxDim, quality, format, realcar) {
    maxDim = maxDim || 1280;
    quality = quality || 0.75;
    format = format || 'jpeg';
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('unsupported-format'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
          else { width = Math.round(width * (maxDim / height)); height = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        desenharReduzido(ctx, img, width, height);
        try {
          if (format === 'png') { resolve(canvas.toDataURL('image/png')); return; }
          if (realcar) realcarNitidez(ctx, width, height, forcaDeNitidez(img.width, width));
          resolve(codificar(canvas, ctx, width, height, quality));
        } catch (e) {
          reject(new Error('encode-failed'));
        }
      };
      img.src = dataUrl;
    });
  }

  window.CRMData = {
    MAX_PROPERTIES,
    MAX_PHOTOS_PER_PROPERTY: 50,
    isProUnlocked: function () {
      try { if (localStorage.getItem('edina_pro_unlocked') === '1') return true; } catch (e) {}
      try { return !!(this.getIntegrations() || {}).pro; } catch (e) { return false; }
    },
    getMaxProperties: function () { return this.isProUnlocked() ? MAX_PROPERTIES_PRO : MAX_PROPERTIES; },
    getMaxPosts: function () { return this.isProUnlocked() ? MAX_POSTS_PRO : MAX_POSTS; },
    // O Pro vale para a conta, não para um navegador: fica junto das integrações, que
    // sincronizam. Antes ficava só aqui, e liberar num aparelho não liberava nos outros.
    unlockPro: function (code) {
      if (String(code || '').trim().toUpperCase() !== PRO_UNLOCK_CODE) return false;
      try { localStorage.setItem('edina_pro_unlocked', '1'); } catch (e) {}
      try {
        const integ = this.getIntegrations();
        integ.pro = true;
        integ.proDesde = new Date().toISOString();
        this.saveIntegrations(integ);
      } catch (e) {}
      return true;
    },
    lockPro: function () {
      try { localStorage.removeItem('edina_pro_unlocked'); } catch (e) {}
      try { const integ = this.getIntegrations(); integ.pro = false; this.saveIntegrations(integ); } catch (e) {}
    },
    addSyncRecord: function (kind, commitFull, filesCount, summary) {
      try {
        const arr = get(LS.syncHistory, []);
        arr.unshift({ ts: Date.now(), kind, commit: commitFull, files: filesCount, summary: summary || '' });
        while (arr.length > 30) arr.pop();
        set(LS.syncHistory, arr);
      } catch (e) {}
    },
    getSyncHistory: () => get(LS.syncHistory, []),
    deleteSyncRecord: function (ts) {
      try { set(LS.syncHistory, get(LS.syncHistory, []).filter(h => h.ts !== ts)); } catch (e) {}
    },
    clearSyncHistory: function () { try { set(LS.syncHistory, []); } catch (e) {} },

    // ---- Backup completo ----
    // Guarda TODAS as tabelas do CRM (imóveis, leads, blog, site, configurações) mais TODA a
    // mídia do navegador (fotos, plantas, vídeos, ebooks) num único arquivo. O formato é uma
    // linha JSON por registro (não um JSON gigante), porque um catálogo real passa de 100 MB:
    // montar o arquivo inteiro na memória de uma vez travava e derrubava a aba do navegador.
    // Assim cada foto entra no arquivo e é liberada em seguida, e a restauração lê em pedaços.
    exportBackup: function (onProgress) {
      const report = (m) => { if (onProgress) onProgress(m); };
      report('Reunindo textos e cadastros…');
      const tables = {};
      Object.keys(LS).forEach(k => {
        try { const v = localStorage.getItem(LS[k]); if (v !== null) tables[LS[k]] = v; } catch (e) {}
      });
      ['edina_local_edits', 'edina_pro_unlocked', 'edina_gh_config', 'edina_font_scale', 'edina_favorites'].forEach(k => {
        try { const v = localStorage.getItem(k); if (v !== null) tables[k] = v; } catch (e) {}
      });
      report('Reunindo fotos e arquivos…');
      const blobToDataUrl = (b) => new Promise((res) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => res('');
        fr.readAsDataURL(b);
      });
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        // Cabeçalho curto de propósito: as tabelas viram linhas próprias, senão a primeira
        // linha ficaria com centenas de KB (leads, blog) e a leitura em blocos não a acharia.
        const parts = [JSON.stringify({ format: 'edina-backup', version: 3, createdAt: new Date().toISOString() }) + '\n'];
        Object.keys(tables).forEach(k => parts.push(JSON.stringify(['table:' + k, tables[k]]) + '\n'));
        let count = 0;
        const tx = db.transaction('media', 'readonly');
        const req = tx.objectStore('media').openCursor();
        const pending = [];
        req.onsuccess = () => {
          const c = req.result;
          if (!c) return;
          const key = c.key;
          if (typeof c.value === 'string') {
            parts.push(JSON.stringify([key, c.value]) + '\n');
            count++;
            if (count % 100 === 0) report('Reunindo fotos e arquivos… ' + count);
          } else if (c.value instanceof Blob) {
            pending.push(blobToDataUrl(c.value).then(url => { parts.push(JSON.stringify([key, url]) + '\n'); count++; }));
          }
          c.continue();
        };
        tx.oncomplete = () => {
          Promise.all(pending).then(() => {
            report('Gerando o arquivo…');
            resolve({ blob: new Blob(parts, { type: 'application/json' }), media: count });
          });
        };
        tx.onerror = () => reject(tx.error);
      }));
    },

    // Lê o arquivo em pedaços e grava linha por linha, para nunca ter o backup inteiro na
    // memória. Aceita também o formato antigo (um único objeto JSON) de backups já baixados.
    importBackup: function (file, onProgress) {
      const report = (m) => { if (onProgress) onProgress(m); };
      const self = this;
      if (!file || typeof file.slice !== 'function') return Promise.reject(new Error('Selecione o arquivo de backup.'));

      const readSlice = (start, end) => new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = () => rej(new Error('Não foi possível ler o arquivo.'));
        fr.readAsText(file.slice(start, end));
      });

      let tablesRestored = 0;
      const putRecord = (store, key, val) => {
        if (key.startsWith('table:')) {
          try { localStorage.setItem(key.slice(6), val); tablesRestored++; } catch (e) {}
          return;
        }
        if (key.startsWith('idbvideo:') || key.startsWith('idbdoc:')) {
          try { store.put(dataUrlToBlob(val), key); } catch (e) {}
        } else {
          store.put(val, key);
          self._photoCache[key] = val;
        }
      };

      // Procura o fim da primeira linha lendo em blocos — nunca supõe um tamanho máximo.
      const findHeader = (limit) => readSlice(0, Math.min(limit, file.size)).then(head => {
        const nl = head.indexOf('\n');
        if (nl >= 0 || limit >= file.size) return { head, nl };
        return findHeader(limit * 4);
      });

      return findHeader(1024 * 256).then(({ head, nl }) => {
        // Formato antigo: arquivo é um único objeto JSON — cai no caminho simples.
        if (nl < 0) {
          return readSlice(0, file.size).then(all => {
            const backup = JSON.parse(all);
            if (!backup || backup.format !== 'edina-backup') throw new Error('Este arquivo não é um backup do site.');
            Object.keys(backup.tables || {}).forEach(k => { try { localStorage.setItem(k, backup.tables[k]); } catch (e) {} });
            const media = backup.media || {};
            const keys = Object.keys(media);
            return self._openMediaDB().then(db => new Promise((resolve, reject) => {
              const tx = db.transaction('media', 'readwrite');
              const store = tx.objectStore('media');
              keys.forEach(k => putRecord(store, k, media[k]));
              tx.oncomplete = () => resolve({ media: keys.length, tables: Object.keys(backup.tables || {}).length });
              tx.onerror = () => reject(tx.error);
            }));
          });
        }
        const header = JSON.parse(head.slice(0, nl));
        if (!header || header.format !== 'edina-backup') throw new Error('Este arquivo não é um backup do site.');
        report('Restaurando textos e cadastros…');
        // Backups da versão 2 traziam as tabelas dentro do cabeçalho.
        Object.keys(header.tables || {}).forEach(k => { try { localStorage.setItem(k, header.tables[k]); tablesRestored++; } catch (e) {} });

        // Percorre o resto do arquivo em blocos, gravando cada registro completo que aparece.
        const CHUNK = 1024 * 1024 * 4;
        let pos = nl + 1;
        let carry = '';
        let done = 0;
        const step = () => {
          if (pos >= file.size) return Promise.resolve();
          return readSlice(pos, Math.min(pos + CHUNK, file.size)).then(text => {
            pos += CHUNK;
            const lines = (carry + text).split('\n');
            carry = lines.pop() || '';
            if (!lines.length) return step();
            return self._openMediaDB().then(db => new Promise((resolve, reject) => {
              const tx = db.transaction('media', 'readwrite');
              const store = tx.objectStore('media');
              for (const line of lines) {
                if (!line) continue;
                try { const rec = JSON.parse(line); putRecord(store, rec[0], rec[1]); if (!String(rec[0]).startsWith('table:')) done++; } catch (e) {}
              }
              tx.oncomplete = () => { report('Restaurando arquivos… ' + done); resolve(); };
              tx.onerror = () => reject(tx.error);
            })).then(step);
          });
        };
        return step().then(() => {
          if (carry.trim()) {
            return self._openMediaDB().then(db => new Promise((resolve) => {
              const tx = db.transaction('media', 'readwrite');
              try { const rec = JSON.parse(carry); putRecord(tx.objectStore('media'), rec[0], rec[1]); if (!String(rec[0]).startsWith('table:')) done++; } catch (e) {}
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            })).then(() => ({ media: done, tables: tablesRestored }));
          }
          return { media: done, tables: tablesRestored };
        });
      }).then(r => {
        try { localStorage.setItem('edina_local_edits', '1'); } catch (e) {}
        return r;
      });
    },
    resizeImage,
    resizeDataUrl,
    // Usado pelo painel para desenhar a prévia do realce sem gravar nada.
    realcarNitidezEm: realcarNitidez,
    realceAutomatico: realceAutomatico,
    multiplicadorDeNitidez: multiplicadorDeNitidez,
    // ---- Photo storage (IndexedDB) ----
    // 50 empreendimentos x 50 fotos como base64 em localStorage estoura a cota (5-10MB).
    // As fotos vão para o IndexedDB (centenas de MB) e no registro do imóvel fica só a
    // chave "idbphoto:xxxx". photoURL() resolve a chave de forma síncrona a partir do
    // cache preenchido por preloadPhotos().
    _photoCache: {},
    savePhoto: function (dataUrl) {
      if (!dataUrl || dataUrl.startsWith('idbphoto:')) return Promise.resolve(dataUrl || '');
      const self = this;
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const key = 'idbphoto:' + Date.now() + '_' + Math.random().toString(36).slice(2);
        const tx = db.transaction('media', 'readwrite');
        tx.objectStore('media').put(dataUrl, key);
        tx.oncomplete = () => { self._photoCache[key] = dataUrl; resolve(key); };
        tx.onerror = () => reject(tx.error);
      })).catch(() => dataUrl);
    },
    // Regrava uma foto POR CIMA da chave que ela já tem, em vez de criar outra. savePhoto
    // sorteia uma chave nova a cada chamada, e nada apagava a anterior: refazer as fotos
    // três vezes deixava três cópias de cada uma no armazenamento do navegador, e só a
    // última era usada. Reprocessar passa por aqui e o endereço da foto não muda.
    replacePhoto: function (key, dataUrl) {
      if (!key || !dataUrl || key.indexOf('idbphoto:') !== 0) return Promise.resolve(dataUrl);
      const self = this;
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction('media', 'readwrite');
        tx.objectStore('media').put(dataUrl, key);
        tx.oncomplete = () => { self._photoCache[key] = dataUrl; resolve(key); };
        tx.onerror = () => reject(tx.error);
      })).catch(() => dataUrl);
    },
    // Áudio/vídeo em data: URL não permite busca (seek) e a reprodução costuma parar no
    // meio, porque o navegador não conhece a duração. Convertendo para blob: URL o arquivo
    // passa a ter tamanho conhecido e toca inteiro, com barra de progresso funcional.
    _blobURLs: {},
    mediaURL: function (v) {
      if (!v) return '';
      const resolved = this.photoURL(v);
      if (!resolved || resolved.indexOf('data:') !== 0) return resolved;
      const cacheKey = typeof v === 'string' ? v : resolved;
      if (this._blobURLs[cacheKey]) return this._blobURLs[cacheKey];
      try {
        const comma = resolved.indexOf(',');
        const header = resolved.slice(0, comma);
        const mime = (header.match(/^data:([^;]+)/) || [])[1] || 'application/octet-stream';
        const binary = atob(resolved.slice(comma + 1));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        this._blobURLs[cacheKey] = url;
        return url;
      } catch (e) {
        return resolved;
      }
    },
    getMediaRaw: function (key) {
      if (!key || typeof key !== 'string') return Promise.resolve('');
      if (this._photoCache[key]) return Promise.resolve(this._photoCache[key]);
      return this._openMediaDB().then(db => new Promise((resolve) => {
        const req = db.transaction('media', 'readonly').objectStore('media').get(key);
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : '');
        req.onerror = () => resolve('');
      })).catch(() => '');
    },
    hasLocalEdits: hasLocalEdits,
    loadPublished: loadPublished,
    publishedAt: function () { return published && published.publishedAt ? published.publishedAt : ''; },
    photoURL: function (v) {
      if (!v) return '';
      if (typeof v !== 'string') return v;
      // 'fotodoc:' aponta para uma imagem guardada no banco. O dado salvo guarda só esta
      // referência, curta; a imagem em si fica no cache de memória. É o que impede tanto o
      // armazenamento do navegador de encher quanto a foto de ser apagada quando outro
      // aparelho grava por cima.
      if (v.indexOf('fotodoc:') === 0) return this._photoCache[v] || '';
      if (!/^idb(photo|audio|doc):/.test(v)) return v;
      return this._photoCache[v] || '';
    },
    // Guarda no cache as imagens que vieram do banco.
    registrarImagensDoBanco: function (rotulo, imagens) {
      let entrou = 0;
      (imagens || []).forEach((img, i) => {
        if (img) { this._photoCache['fotodoc:' + rotulo + ':' + i] = img; entrou++; }
      });
      // Quem estiver na tela precisa saber que a imagem chegou. Sem este aviso, a página só
      // trocava a prévia pela foto cheia se alguma outra coisa forçasse um redesenho —
      // e quando nada forçava, a capa ficava na prévia de 820px até a próxima visita.
      if (entrou) {
        try { window.dispatchEvent(new CustomEvent('edina:midia-chegou', { detail: rotulo })); } catch (e) {}
      }
    },
    // Carrega no cache APENAS as chaves pedidas. Nada de varrer o banco inteiro: com 50
    // empreendimentos x 50 fotos isso seriam centenas de MB residentes em memória.
    warm: function (keys, _attempt) {
      const self = this;
      const attempt = _attempt || 0;
      const want = (keys || []).filter(k => typeof k === 'string' && /^idb(photo|audio|doc):/.test(k) && !self._photoCache[k]);
      if (!want.length) return Promise.resolve();
      return this._openMediaDB().then(db => new Promise((resolve) => {
        const tx = db.transaction('media', 'readonly');
        const store = tx.objectStore('media');
        let left = want.length;
        const done = () => { if (--left <= 0) resolve(); };
        want.forEach(k => {
          const req = store.get(k);
          req.onsuccess = () => { if (typeof req.result === 'string') self._photoCache[k] = req.result; done(); };
          req.onerror = () => done();
        });
      })).then(() => {
        // Durante o carregamento da página várias partes abrem o banco de mídia ao mesmo
        // tempo e a leitura pode voltar vazia. Se sobrou chave sem resolver, tenta de novo
        // com uma conexão nova.
        const missing = want.filter(k => !self._photoCache[k]);
        if (!missing.length || attempt >= 3) return;
        return new Promise(r => setTimeout(r, 120 + attempt * 180))
          .then(() => self.warm(missing, attempt + 1));
      }).catch(() => {});
    },
    // Chaves necessárias para as telas de listagem: capa de cada imóvel + imagens do site.
    listingKeys: function () {
      const props = get(LS.properties, seedProperties);
      const site = get(LS.site, seedSiteContent);
      const posts = get(LS.posts, seedPosts);
      const keys = [];
      props.forEach(p => { if (p.image) keys.push(p.image); });
      ['logoUrl', 'signatureUrl', 'heroImage', 'spotlightImage', 'aboutImage', 'watermarkLogoUrl', 'footerLogoUrl'].forEach(k => { if (site[k]) keys.push(site[k]); });
      if (Array.isArray(site.heroSlides)) site.heroSlides.forEach(i => { if (i) keys.push(i); });
      posts.forEach(p => { if (p.image) keys.push(p.image); });
      return keys;
    },
    // Galeria completa (+ áudio) de um imóvel — usada só na página de detalhe.
    propertyKeys: function (id) {
      const p = get(LS.properties, seedProperties).find(x => String(x.id) === String(id));
      if (!p) return [];
      const keys = [];
      if (p.image) keys.push(p.image);
      if (Array.isArray(p.images)) p.images.forEach(i => { if (i) keys.push(i); });
      if (Array.isArray(p.plantas)) p.plantas.forEach(i => { if (i) keys.push(i); });
      if (p.ebookUrl) keys.push(p.ebookUrl);
      return keys;
    },
    testimonialKeys: function () {
      const arr = get(LS.testimonials, seedTestimonials);
      const keys = [];
      (Array.isArray(arr) ? arr : []).forEach(t => { if (t.audioUrl) keys.push(t.audioUrl); if (t.image) keys.push(t.image); });
      return keys;
    },
    preloadPhotos: function (keys) {
      const self = this;
      return loadPublished().then(function () {
        let wanted = keys;
        // Cuidado: [] é truthy — sem checar o length, um array vazio faria o warm virar
        // no-op e nenhuma foto seria carregada.
        try { if (!wanted || !wanted.length) wanted = self.listingKeys(); } catch (e) { wanted = []; }
        // A migração de fotos inline varre todo o banco (imóveis, site, posts, depoimentos)
        // — só precisa rodar uma vez por sessão, não a cada troca de página.
        const migrate = self._inlineMigrationDone ? Promise.resolve(false) : self.migrateInlinePhotos().catch(() => false).then(r => { self._inlineMigrationDone = true; return r; });
        return migrate
          .then(() => self.warm(wanted || []))
          .catch(() => {});
      }).catch(() => {});
    },
    propertyCode: (id) => 'EO-' + String(id).padStart(4, '0'),
    // ---- Video storage (IndexedDB) ----
    // Video files are too large for localStorage (5-10MB quota) — storing 20 photos +
    // videos as base64 in the same JSON blob reliably blows the quota and silently
    // drops the whole save. Videos go into IndexedDB instead; only a small reference
    // key ("idbvideo:xxxx") is kept in the property record stored in localStorage.
    _openMediaDB: function () {
      // Uma única conexão compartilhada: no carregamento da página várias partes pedem o
      // banco ao mesmo tempo, e abrir várias conexões em paralelo fazia a leitura voltar
      // vazia de forma intermitente.
      if (this._mediaDBPromise) return this._mediaDBPromise;
      const self = this;
      this._mediaDBPromise = new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error('no indexeddb')); return; }
        const req = indexedDB.open('edina_media_db', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
        };
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('media')) { reject(new Error('sem store de mídia')); return; }
          db.onclose = () => { self._mediaDBPromise = null; };
          resolve(db);
        };
        req.onerror = () => { self._mediaDBPromise = null; reject(req.error); };
      });
      this._mediaDBPromise.catch(() => { self._mediaDBPromise = null; });
      return this._mediaDBPromise;
    },
    saveVideoFile: function (file) {
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const key = 'idbvideo:' + Date.now() + '_' + Math.random().toString(36).slice(2);
        const tx = db.transaction('media', 'readwrite');
        tx.objectStore('media').put(file, key);
        tx.oncomplete = () => resolve(key);
        tx.onerror = () => reject(tx.error);
      })).catch(() => '');
    },
    // Ebook (PDF): guarda o Blob direto (não base64) — evita inchar 33% o arquivo e
    // decodificar um data: URL gigante toda vez que a página abre.
    saveDocFile: function (file) {
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const key = 'idbdoc:' + Date.now() + '_' + Math.random().toString(36).slice(2);
        const tx = db.transaction('media', 'readwrite');
        tx.objectStore('media').put(file, key);
        tx.oncomplete = () => resolve(key);
        tx.onerror = () => reject(tx.error);
      })).catch(() => '');
    },
    // Lê um documento deste navegador e devolve como data: URL, que é o formato que vai
    // para o banco. getDocURL entrega um endereço de blob, que só vale nesta aba.
    getDocDataURL: function (key) {
      if (!key) return Promise.resolve('');
      if (key.indexOf('data:') === 0) return Promise.resolve(key);
      if (!key.startsWith('idbdoc:')) return Promise.resolve('');
      return this._openMediaDB().then(db => new Promise((resolve) => {
        const req = db.transaction('media', 'readonly').objectStore('media').get(key);
        req.onsuccess = () => {
          const v = req.result;
          if (!v) return resolve('');
          if (typeof v === 'string') return resolve(v);
          if (v instanceof Blob) {
            const fr = new FileReader();
            fr.onload = () => resolve(String(fr.result || ''));
            fr.onerror = () => resolve('');
            fr.readAsDataURL(v);
            return;
          }
          resolve('');
        };
        req.onerror = () => resolve('');
      })).catch(() => '');
    },
    // Navegador nenhum abre uma data: URL numa aba — é bloqueio de segurança padrão desde
    // 2017, e window.open devolve null sem avisar. Era exatamente isso que fazia o botão do
    // ebook parecer sem função mesmo com o arquivo em mãos. Um endereço de blob aponta para
    // o mesmo conteúdo e é aceito; de quebra, o navegador consegue pedir o arquivo em
    // pedaços, que é o que permite um vídeo começar antes de terminar de baixar.
    paraBlobURL: function (dataUrl) {
      const d = String(dataUrl || '');
      if (d.indexOf('data:') !== 0) return d;
      const m = /^data:([^;,]*)(;base64)?,/.exec(d);
      if (!m) return d;
      try {
        const tipo = m[1] || 'application/octet-stream';
        const corpo = d.slice(m[0].length);
        if (!m[2]) return URL.createObjectURL(new Blob([decodeURIComponent(corpo)], { type: tipo }));
        const bin = atob(corpo);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([buf], { type: tipo }));
      } catch (e) { return d; }
    },

    // Arquivo guardado no banco em pedaços (ebook, vídeo). Vale em qualquer aparelho.
    lerArquivoDoBanco: function (key) {
      const rotulo = String(key).slice('arqdoc:'.length);
      if (!rotulo || !window.FirebaseDB || !window.FirebaseDB.lerArquivo) return Promise.resolve('');
      const pronto = this._photoCache[key];
      if (pronto) return Promise.resolve(pronto);
      const self = this;
      return window.FirebaseDB.lerArquivo(rotulo).then(txt => {
        if (!txt) return '';
        // Guarda o endereço de blob, e não o texto do arquivo: manter 50 MB de texto em
        // memória a cada clique derrubaria um celular.
        const url = self.paraBlobURL(txt);
        self._photoCache[key] = url;
        return url;
      }).catch(() => '');
    },
    getDocURL: function (key) {
      if (!key) return Promise.resolve('');
      if (key.indexOf('arqdoc:') === 0) return this.lerArquivoDoBanco(key);
      // Endereço do banco: o ebook vale em qualquer aparelho, e não só naquele que o enviou.
      if (key.indexOf('fotodoc:') === 0) {
        const pronto = this.photoURL(key);
        if (pronto) return Promise.resolve(pronto);
        if (!window.FirebaseDB || !window.FirebaseDB.lerImagens) return Promise.resolve('');
        const partes = key.slice('fotodoc:'.length).split(':');
        const i = parseInt(partes.pop(), 10);
        const rotulo = partes.join(':');
        const self = this;
        return window.FirebaseDB.lerImagens(rotulo).then(arqs => {
          if (arqs && arqs.length && self.registrarImagensDoBanco)
            self.registrarImagensDoBanco(rotulo, arqs);
          return (arqs && arqs[i]) || '';
        }).catch(() => '');
      }
      if (!key.startsWith('idbdoc:')) return Promise.resolve(this.paraBlobURL(key));
      const self = this;
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction('media', 'readonly');
        const req = tx.objectStore('media').get(key);
        req.onsuccess = () => {
          if (!req.result) return resolve('');
          if (req.result instanceof Blob) return resolve(URL.createObjectURL(req.result));
          // Ebooks salvos antes da mudança para Blob ficaram como data: URL (string), e uma
          // data: URL o navegador se recusa a abrir. Vira endereço de blob também.
          resolve(typeof req.result === 'string' ? self.paraBlobURL(req.result) : '');
        };
        req.onerror = () => reject(req.error);
      })).catch(() => '');
    },
    getVideoURL: function (key) {
      if (!key) return Promise.resolve('');
      if (key.indexOf('arqdoc:') === 0) return this.lerArquivoDoBanco(key);
      if (!key.startsWith('idbvideo:')) return Promise.resolve(key); // legacy data: URL
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction('media', 'readonly');
        const req = tx.objectStore('media').get(key);
        req.onsuccess = () => resolve(req.result ? URL.createObjectURL(req.result) : '');
        req.onerror = () => reject(req.error);
      })).catch(() => '');
    },
    // Move fotos base64 que já estão no localStorage (dados antigos) para o IndexedDB,
    // liberando a cota. Roda uma vez por carregamento, depois do preloadPhotos.
    saveMedia: function (dataUrl, kind) {
      if (!dataUrl || /^idb(photo|audio|video|doc):/.test(dataUrl)) return Promise.resolve(dataUrl || '');
      const self = this;
      return this._openMediaDB().then(db => new Promise((resolve, reject) => {
        const key = 'idb' + (kind || 'photo') + ':' + Date.now() + '_' + Math.random().toString(36).slice(2);
        const tx = db.transaction('media', 'readwrite');
        tx.objectStore('media').put(dataUrl, key);
        tx.oncomplete = () => { self._photoCache[key] = dataUrl; resolve(key); };
        tx.onerror = () => reject(tx.error);
      })).catch(() => dataUrl);
    },
    // Remove SOMENTE chaves de versões antigas do schema de dados (edina_db_*) que ninguém
    // mais lê — elas sozinhas ocupavam ~11MB da cota. A regra é restritiva de propósito:
    // qualquer outra chave (favoritos do visitante, preferências) nunca é tocada.
    purgeLegacyKeys: function () {
      try {
        const keep = Object.keys(LS).map(k => LS[k]);
        Object.keys(localStorage).forEach(k => {
          if (!/^edina_db_/.test(k)) return;
          if (keep.indexOf(k) !== -1) return;
          localStorage.removeItem(k);
        });
      } catch (e) {}
    },
    migrateInlinePhotos: function () {
      const self = this;
      try {
      const isInline = (v) => typeof v === 'string' && v.startsWith('data:');
      const props = get(LS.properties, seedProperties);
      const site = get(LS.site, seedSiteContent);
      const posts = get(LS.posts, seedPosts);
      const tstm = get(LS.testimonials, seedTestimonials);
      const jobs = [];
      let touched = false;
      props.forEach(p => {
        if (isInline(p.image)) { touched = true; jobs.push(self.saveMedia(p.image, 'photo').then(k => { p.image = k; })); }
        if (Array.isArray(p.images)) p.images.forEach((img, i) => {
          if (isInline(img)) { touched = true; jobs.push(self.saveMedia(img, 'photo').then(k => { p.images[i] = k; })); }
        });
        if (isInline(p.videoFile)) { touched = true; jobs.push(self.saveMedia(p.videoFile, 'video').then(k => { p.videoFile = k; })); }
      });
      ['logoUrl', 'signatureUrl', 'heroImage', 'spotlightImage', 'aboutImage', 'watermarkLogoUrl', 'footerLogoUrl'].forEach(k => {
        if (isInline(site[k])) { touched = true; jobs.push(self.saveMedia(site[k], 'photo').then(key => { site[k] = key; })); }
      });
      if (Array.isArray(site.heroSlides)) site.heroSlides.forEach((img, i) => {
        if (isInline(img)) { touched = true; jobs.push(self.saveMedia(img, 'photo').then(k => { site.heroSlides[i] = k; })); }
      });
      posts.forEach(p => {
        if (isInline(p.image)) { touched = true; jobs.push(self.saveMedia(p.image, 'photo').then(k => { p.image = k; })); }
      });
      (Array.isArray(tstm) ? tstm : []).forEach(t => {
        if (isInline(t.audioUrl)) { touched = true; jobs.push(self.saveMedia(t.audioUrl, 'audio').then(k => { t.audioUrl = k; })); }
        if (isInline(t.image)) { touched = true; jobs.push(self.saveMedia(t.image, 'photo').then(k => { t.image = k; })); }
      });
      this.purgeLegacyKeys();
      if (!touched) return Promise.resolve(false);
      return Promise.all(jobs).then(() => {
        set(LS.properties, props);
        set(LS.site, site);
        set(LS.posts, posts);
        set(LS.testimonials, tstm);
        return true;
      }).catch(() => false);
      } catch (e) {
        console.warn('CRMData: migração de mídia falhou (seguindo sem migrar).', e);
        return Promise.resolve(false);
      }
    },
    // O favicon é pequeno e precisa ser aplicado antes de qualquer coisa carregar, então
    // fica direto no localStorage (não no banco de mídia) para ser lido de forma síncrona.
    getFavicon: () => {
      try { return (get(LS.site, seedSiteContent) || {}).faviconUrl || ''; } catch (e) { return ''; }
    },
    // Quanto espaço as fotos estão ocupando de verdade: soma o tamanho real de cada arquivo
    // guardado no banco de mídia, contra um orçamento fixo (não a cota do navegador, que é
    // enorme e mal se move — por isso a barra antiga parecia travada).
    STORAGE_BUDGET_BYTES: STORAGE_BUDGET_DEFAULT,
    getStorageBudget: function () { return this.isProUnlocked() ? STORAGE_BUDGET_PRO : STORAGE_BUDGET_DEFAULT; },
    mediaUsageBytes: function () {
      return this._openMediaDB().then(db => new Promise((resolve) => {
        const tx = db.transaction('media', 'readonly');
        const store = tx.objectStore('media');
        const req = store.openCursor();
        let total = 0;
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            const v = cursor.value;
            if (typeof v === 'string') total += v.length * 0.75; // base64 → bytes reais
            cursor.continue();
          } else resolve(total);
        };
        req.onerror = () => resolve(total);
      })).catch(() => 0);
    },
    storageEstimate: function () {
      return this.mediaUsageBytes().then(used => ({ used, quota: this.getStorageBudget() }));
    },
    storageEstimateLegacy: function () {
      if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
      return navigator.storage.estimate()
        .then(e => ({ used: e.usage || 0, quota: e.quota || 0 }))
        .catch(() => null);
    },
    // Pede ao navegador para não descartar as fotos ao liberar espaço.
    requestPersistence: function () {
      if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(false);
      return navigator.storage.persisted()
        .then(ok => ok ? true : navigator.storage.persist())
        .catch(() => false);
    },
    getFontScale: () => { try { return parseInt(localStorage.getItem('edina_font_scale') || '100', 10); } catch (e) { return 100; } },
    firebaseEnabled: () => !!(window.FirebaseDB && window.FirebaseDB.enabled),
    setFontScale: (val) => { try { localStorage.setItem('edina_font_scale', String(val)); } catch (e) {} },
    applyFontScale: () => {
      let val = 100;
      try { val = parseInt(localStorage.getItem('edina_font_scale') || '100', 10); } catch (e) {}
      document.body.style.zoom = (val / 100);
      return val;
    },
    getProperties: function () {
      const arr = get(LS.properties, seedProperties);
      const self = this;
      return arr.map(p => {
        const out = { ...p };
        if (p.image) {
          out.image = self.photoURL(p.image);
          // Chave ainda não carregada: sinaliza para a UI usar o placeholder em vez de
          // pintar um retângulo vazio.
          if (!out.image) out.imagePending = true;
        }
        if (Array.isArray(p.images)) out.images = p.images.map(i => self.photoURL(i)).filter(Boolean);
        if (Array.isArray(p.plantas)) out.plantas = p.plantas.map(i => self.photoURL(i)).filter(Boolean);
        if (p.ebookUrl) out.ebookUrl = p.ebookUrl;
        return out;
      });
    },
    getPropertiesRaw: () => get(LS.properties, seedProperties),
    saveProperties: (arr) => { markEdited(); return set(LS.properties, arr); },
    getLeads: () => get(LS.leads, seedLeads),
    saveLeads: (arr) => set(LS.leads, arr),
    addLead: (lead) => {
      const today = new Date();
      const months = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
      const dateLabel = `${String(today.getDate()).padStart(2,'0')} ${months[today.getMonth()]} ${today.getFullYear()}`;
      const timeLabel = `${String(today.getHours()).padStart(2,'0')}:${String(today.getMinutes()).padStart(2,'0')}`;
      const base = { stage: "novo", value: 0, date: dateLabel, time: timeLabel, createdAt: today.toISOString(), status: "aberto", assignedTo: "", timeline: [], attachments: [], offeredProperties: [], ...lead };

      // Quem envia o formulário é um visitante, e o navegador dele não tem — nem deve ter —
      // a lista de contatos. Gravar a lista inteira a partir daqui sobrescreveria o banco
      // com o que este navegador conhece, que pode ser nada. O acréscimo passa a ser feito
      // pelo próprio banco, numa operação que lê e grava junto: dois contatos enviados ao
      // mesmo tempo não se atropelam, e nenhum se perde.
      if (window.FirebaseDB && window.FirebaseDB.enabled && window.FirebaseDB.appendLead) {
        window.FirebaseDB.appendLead(base).catch(() => {});
        // Espelha aqui sem reenviar: é o que faz o contato aparecer na hora para quem
        // estiver com o painel aberto neste mesmo navegador.
        try {
          const leads = get(LS.leads, []);
          const id = leads.reduce((m, l) => Math.max(m, Number(l.id) || 0), 0) + 1;
          leads.unshift({ ...base, id });
          aplicandoDoServidor = true;
          set(LS.leads, leads);
          aplicandoDoServidor = false;
          // O espelho tambem entra no cache do conteudo publicado, e nao so no armazenamento
          // local. A leitura consulta o cache primeiro e so cai no armazenamento local quando
          // ha edicao pendente -- e este espelho, de proposito, nao marca edicao nenhuma, para
          // nao reenviar ao banco o que o banco ja recebeu. Sem esta linha o contato era
          // gravado e a leitura seguinte devolvia a lista antiga: quem cadastrava um lead pelo
          // painel via a janela fechar e nada aparecer.
          if (published) { published.leads = leads; storeCache(published); }
          return { ...base, id };
        } catch (e) { return base; }
      }

      // Sem banco, o comportamento antigo: tudo fica neste navegador.
      const leads = get(LS.leads, seedLeads);
      const nextId = leads.reduce((m, l) => Math.max(m, l.id), 0) + 1;
      const full = { id: nextId, ...base };
      leads.unshift(full);
      set(LS.leads, leads);
      return full;
    },
    updateLead: (leadId, patch) => {
      const leads = get(LS.leads, seedLeads);
      const idx = leads.findIndex(l => l.id === leadId);
      if (idx === -1) return false;
      leads[idx] = { ...leads[idx], ...patch };
      return set(LS.leads, leads);
    },
    // Confere, ponto a ponto, se este navegador está de acordo com o banco — e conserta o
    // que estiver fora do lugar. Serve de botão de pânico quando dois aparelhos mostram
    // coisas diferentes: em vez de adivinhar qual está certo, o servidor decide.
    diagnosticar: function (corrigir) {
      const eu = this;
      const itens = [];
      // O banco devolve os campos em outra ordem que a gravada aqui. Comparar o texto cru
      // acusaria diferença em dados idênticos, então normalizamos antes de comparar.
      const normalizar = (v) => {
        if (Array.isArray(v)) return v.map(normalizar);
        if (v && typeof v === 'object') {
          const out = {};
          Object.keys(v).sort().forEach(k => { out[k] = normalizar(v[k]); });
          return out;
        }
        return v;
      };
      // Compara os dois lados depois de tirar a imagem pesada de ambos. O navegador guarda
      // de propósito uma versão sem ela — a miniatura de 20 KB da capa, por exemplo — então
      // comparar o dado cru daqui com o do banco apontava diferença que não existe, e o
      // painel avisava "diferente do banco" para sempre, sem nada para corrigir.
      const iguais = (a, b) =>
        JSON.stringify(normalizar(semImagensPesadas(a))) ===
        JSON.stringify(normalizar(semImagensPesadas(b)));
      const registrar = (o, s, d, a) => itens.push({ area: o, situacao: s, detalhe: d, acao: a || '' });

      if (!(window.FirebaseDB && window.FirebaseDB.enabled)) {
        registrar('Banco de dados', 'erro', 'Firebase não está ativo neste site.', 'Confira firebase-config.js');
        return Promise.resolve({ ok: false, itens: itens, corrigidos: 0 });
      }

      let corrigidos = 0;
      return window.FirebaseDB.fetchAll().then(async remoto => {
        if (!remoto) {
          registrar('Banco de dados', 'erro', 'Não foi possível ler o banco. Regras do Firestore podem estar bloqueando.', 'Publique firestore.rules');
          return { ok: false, itens: itens, corrigidos: 0 };
        }
        registrar('Banco de dados', 'ok', 'Leitura e escrita respondendo.');

        // Cada conjunto compartilhado: o que está aqui bate com o que está no ar?
        const nomes = { properties: 'Imóveis', site: 'Conteúdo do site', posts: 'Blog',
                        testimonials: 'Depoimentos', leads: 'Contatos', visits: 'Agenda',
                        integrations: 'Integrações e comissão', history: 'Histórico' };
        Object.keys(CHAVES_COMPARTILHADAS).forEach(chaveLocal => {
          const doc = CHAVES_COMPARTILHADAS[chaveLocal];
          const rotulo = nomes[doc] || doc;
          let local = null;
          try { local = JSON.parse(localStorage.getItem(chaveLocal) || 'null'); } catch (e) {}
          const noAr = remoto[doc];

          if (noAr === undefined && local == null) { registrar(rotulo, 'ok', 'Sem dados nos dois lados.'); return; }
          if (noAr === undefined) {
            registrar(rotulo, 'aviso', 'Existe só neste navegador, nunca foi ao banco.', corrigir ? 'Enviado ao banco' : 'Enviar ao banco');
            if (corrigir) { sincronizar(chaveLocal, local); corrigidos++; }
            return;
          }
          if (iguais(local, noAr)) {
            const n = Array.isArray(noAr) ? noAr.length + ' registro(s)' : 'configurado';
            registrar(rotulo, 'ok', 'Igual ao que está no ar — ' + n + '.');
            return;
          }
          const qLocal = Array.isArray(local) ? local.length : (local ? 1 : 0);
          const qAr = Array.isArray(noAr) ? noAr.length : (noAr ? 1 : 0);
          registrar(rotulo, 'aviso', 'Diferente do banco (aqui: ' + qLocal + ', no ar: ' + qAr + ').',
                    corrigir ? 'Alinhado pelo banco' : 'Alinhar pelo banco');
          if (corrigir) {
            aplicandoDoServidor = true;
            try { localStorage.setItem(chaveLocal, JSON.stringify(noAr)); } catch (e) {}
            aplicandoDoServidor = false;
            published = published || {}; published[doc] = noAr;
            corrigidos++;
          }
        });

        // Imóveis sem foto de capa: o card fica com um retângulo vazio no site.
        const imoveis = (remoto.properties || []);
        const semFoto = imoveis.filter(x => !x.image);
        if (imoveis.length && semFoto.length) {
          registrar('Fotos dos imóveis', 'aviso', semFoto.length + ' imóvel(is) sem foto de capa: ' + semFoto.map(x => x.title).join(', '), 'Cadastre uma foto na aba Imóveis');
        } else if (imoveis.length) {
          registrar('Fotos dos imóveis', 'ok', 'Todos os ' + imoveis.length + ' com foto de capa.');
        }

        // Posts sem imagem
        const posts = (remoto.posts || []);
        const postsSemFoto = posts.filter(x => !x.image);
        if (posts.length && postsSemFoto.length) registrar('Fotos do blog', 'aviso', postsSemFoto.length + ' post(s) sem imagem.', 'Cadastre na aba Blog');
        else if (posts.length) registrar('Fotos do blog', 'ok', 'Todos os ' + posts.length + ' com imagem.');

        // Endereço de foto apontando para bloco que não existe mais. Acontecia quando
        // gravar uma imagem nova reescrevia o bloco do conjunto inteiro (corrigido), e
        // deixa para trás campos que nunca mais carregam. Sem esta limpeza o site fica
        // preso: a trava que protege as fotos antigas impede qualquer regravação.
        try {
          const uso = await window.FirebaseDB.usoDeFotos();
          const quantas = (uso && uso.porChave) || {};
          const quebrada = (v) => {
            if (typeof v !== 'string' || v.indexOf('fotodoc:') !== 0) return false;
            const partes = v.slice(8).split(':');
            const i = parseInt(partes.pop(), 10);
            const rotulo = partes.join(':');
            const n = quantas[rotulo];
            return n !== undefined && (isNaN(i) || i >= n);
          };
          const campos = ['logoUrl', 'signatureUrl', 'watermarkLogoUrl', 'faviconUrl', 'heroImage',
                          'aboutImage', 'spotlightImage', 'footerLogoUrl', 'ogImage'];
          const site = remoto.site || {};
          const ruins = campos.filter(k => quebrada(site[k]));
          const slidesRuins = (site.heroSlides || []).filter(quebrada).length;
          const total = ruins.length + slidesRuins;
          if (total) {
            registrar('Imagens do site', 'aviso',
                      total + ' imagem(ns) apontando para um lugar que não existe mais' +
                      (ruins.length ? ' (' + ruins.join(', ') + ')' : '') + '. Precisam ser reenviadas.',
                      corrigir ? 'Endereços quebrados removidos' : 'Remover endereços quebrados');
            if (corrigir) {
              const limpo = { ...site };
              ruins.forEach(k => { limpo[k] = ''; });
              limpo.heroSlides = (site.heroSlides || []).filter(v => !quebrada(v));
              this.saveSiteContent(limpo);
              corrigidos++;
            }
          } else {
            registrar('Imagens do site', 'ok', 'Todos os endereços de imagem apontam para uma foto real.');
          }
        } catch (e) {}

        // Arquivo que ficou só no aparelho de quem cadastrou. O endereço idb… aponta para o
        // banco de mídia daquele navegador, então em qualquer outro aparelho a planta não
        // abre e o botão do ebook não faz nada. Reenviar o arquivo resolve: pelo caminho de
        // hoje ele vai para o banco e passa a valer em todos.
        try {
          const soNoAparelho = (v) => typeof v === 'string' && /^idb/.test(v);
          const presos = [];
          (remoto.properties || []).forEach(x => {
            const partes = [];
            if ((x.plantas || []).some(soNoAparelho)) partes.push('plantas');
            if (soNoAparelho(x.ebookUrl)) partes.push('ebook');
            if (soNoAparelho(x.image) || (x.images || []).some(soNoAparelho)) partes.push('fotos');
            if (partes.length) presos.push(x.title + ' (' + partes.join(', ') + ')');
          });
          if (presos.length) {
            registrar('Arquivos presos a um aparelho', 'aviso',
                      presos.join('; ') + ' — só abrem no navegador que cadastrou. Reenvie por lá.',
                      'Reenviar na aba Imóveis');
          } else {
            registrar('Arquivos presos a um aparelho', 'ok',
                      'Nenhum: plantas, ebooks e fotos estão todos no banco.');
          }
        } catch (e) {}

        // Imóvel sem rua cadastrada: o botão de localização ainda funciona, mas procura pelo
        // nome do empreendimento em vez do endereço exato — no mapa cai perto, não em cima.
        try {
          const semRua = (remoto.properties || []).filter(x => !String(x.address || '').trim());
          if (semRua.length) {
            registrar('Endereço dos imóveis', 'aviso',
                      semRua.length + ' sem rua cadastrada: ' + semRua.slice(0, 4).map(x => x.title).join(', ') +
                      (semRua.length > 4 ? ' e mais ' + (semRua.length - 4) : '') +
                      '. O mapa procura pelo nome do empreendimento.',
                      'Preencha o Endereço na aba Imóveis');
          } else if ((remoto.properties || []).length) {
            registrar('Endereço dos imóveis', 'ok', 'Todos com rua cadastrada.');
          }
        } catch (e) {}

        // Marca de edição presa: faz este navegador ignorar o banco
        if (hasLocalEdits()) {
          registrar('Sincronia deste navegador', 'aviso', 'Este navegador está marcado como "tem alteração não enviada" e por isso ignora o banco.',
                    corrigir ? 'Marca liberada' : 'Liberar marca');
          if (corrigir) { try { localStorage.removeItem('edina_local_edits'); } catch (e) {} corrigidos++; }
        } else {
          registrar('Sincronia deste navegador', 'ok', 'Seguindo o banco normalmente.');
        }

        // Senhas: guardadas como impressão digital, então o cadastro sincroniza. O que
        // interessa avisar agora é quem ainda não trocou a senha de fábrica.
        const padrao = eu.usuariosComSenhaPadrao();
        if (padrao.length) registrar('Senhas', 'aviso', 'Ainda usam a senha de fábrica (' + SENHA_PADRAO + '): ' + padrao.join(', ') + '.', 'Troque em Usuários & Acesso');
        else registrar('Senhas', 'ok', 'Nenhum usuário com a senha de fábrica.');

        if (corrigir && corrigidos) { try { window.dispatchEvent(new CustomEvent('edina:published-updated')); } catch (e) {} }
        return { ok: !itens.some(i => i.situacao === 'erro'), itens: itens, corrigidos: corrigidos };
      }).catch(e => {
        registrar('Banco de dados', 'erro', 'Falha ao consultar: ' + (e && (e.code || e.message)), '');
        return { ok: false, itens: itens, corrigidos: 0 };
      });
    },

    // Alinha este navegador com o catálogo que está no ar antes de qualquer edição. Sem
    // isso o painel edita sobre a cópia que tinha guardada e, ao salvar, devolve ao banco
    // uma versão antiga — foi assim que as fotos dos imóveis se perderam de uma vez.
    syncProperties: function () {
      if (!(window.FirebaseDB && window.FirebaseDB.enabled)) return Promise.resolve(null);
      return window.FirebaseDB.fetchAll().then(d => {
        if (!d || !Array.isArray(d.properties)) return null;
        guardarDoServidor(LS.properties, d.properties);
        return d.properties;
      }).catch(() => null);
    },

    // Traz do banco os contatos recebidos de outros aparelhos e junta com os daqui.
    syncLeads: function () {
      if (!(window.FirebaseDB && window.FirebaseDB.enabled)) return Promise.resolve(null);
      return window.FirebaseDB.fetchLeads().then(remote => {
        if (!remote) return null;
        const locais = get(LS.leads, seedLeads);
        const vistos = new Set(remote.map(l => String(l.id)));
        const soDaqui = locais.filter(l => !vistos.has(String(l.id)));
        const merged = remote.concat(soDaqui);
        // Contato que existe só neste aparelho PRECISA subir — é o caso de quem foi
        // cadastrado sem rede. Fora isso, guarda e pronto: devolver ao banco a mesma lista
        // que acabou de vir de lá era uma gravação a cada abertura do painel, de graça.
        if (soDaqui.length) set(LS.leads, merged);
        else guardarDoServidor(LS.leads, merged);
        return merged;
      }).catch(() => null);
    },
    addLeadTimelineEntry: (leadId, entry) => {
      const leads = get(LS.leads, seedLeads);
      const lead = leads.find(l => l.id === leadId);
      if (!lead) return false;
      if (!lead.timeline) lead.timeline = [];
      const now = new Date();
      const months = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
      const dateLabel = `${String(now.getDate()).padStart(2,'0')} ${months[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      const nextId = lead.timeline.reduce((m, t) => Math.max(m, t.id || 0), 0) + 1;
      lead.timeline.unshift({ id: nextId, date: dateLabel, ...entry });
      return set(LS.leads, leads);
    },
    addLeadAttachment: (leadId, attachment) => {
      const leads = get(LS.leads, seedLeads);
      const lead = leads.find(l => l.id === leadId);
      if (!lead) return false;
      if (!lead.attachments) lead.attachments = [];
      lead.attachments.push(attachment);
      return set(LS.leads, leads);
    },
    removeLeadAttachment: (leadId, index) => {
      const leads = get(LS.leads, seedLeads);
      const lead = leads.find(l => l.id === leadId);
      if (!lead || !lead.attachments) return false;
      lead.attachments.splice(index, 1);
      return set(LS.leads, leads);
    },
    setLeadOfferedProperties: (leadId, propertyIds) => {
      const leads = get(LS.leads, seedLeads);
      const lead = leads.find(l => l.id === leadId);
      if (!lead) return false;
      lead.offeredProperties = propertyIds;
      return set(LS.leads, leads);
    },
    deleteLead: (leadId) => {
      const leads = get(LS.leads, seedLeads).filter(l => l.id !== leadId);
      return set(LS.leads, leads);
    },
    getPosts: function () {
      const arr = get(LS.posts, seedPosts);
      const self = this;
      return arr.map(p => p.image ? { ...p, image: self.photoURL(p.image) } : p);
    },
    getPostsRaw: () => get(LS.posts, seedPosts),
    savePosts: (arr) => { markEdited(); return set(LS.posts, arr); },
    getVisits: () => get(LS.visits, seedVisits),
    saveVisits: (arr) => set(LS.visits, arr),

    // ---- Analytics de acesso (visualizações reais no site público) ----
    // Cada visualização de imóvel ou da home vira um registro leve. Fica só com o essencial
    // (data, hora, imóvel, origem) para não pesar o localStorage nem virar rastreamento
    // pessoal — nenhum dado do visitante é guardado.
    logPageview: function (entry) {
      try {
        const arr = get(LS.analytics, []);
        const now = new Date();
        const rec = {
          ts: now.getTime(),
          day: now.toISOString().slice(0, 10),
          hour: now.getHours(),
          propertyId: entry.propertyId || null,
          path: entry.path || '',
          source: entry.source || 'direto'
        };
        // Com o banco ativo, ele é quem conta: guardar também aqui faria a mesma visita ser
        // somada duas vezes quando a lista do servidor chegasse, e cada aparelho mostraria
        // um número diferente. A cópia local só serve para quando o banco está fora.
        if (!(window.FirebaseDB && window.FirebaseDB.enabled)) {
          arr.push(rec);
          while (arr.length > 20000) arr.shift();
          set(LS.analytics, arr);
        }
        // Também grava no banco de dados compartilhado, se configurado — assim o Dashboard
        // enxerga visitas de QUALQUER navegador, não só o de quem administra.
        if (window.FirebaseDB && window.FirebaseDB.enabled) window.FirebaseDB.logPageview(rec).catch(() => {});
      } catch (e) {}
    },
    envioPendente: envioPendente,
    getAnalytics: () => get(LS.analytics, []),
    // Busca os dados no banco compartilhado quando disponível (todos os visitantes);
    // sem ele, cai para o que este navegador já registrou.
    // Leitura incremental: manda o que este navegador já tem e recebe de volta a lista com
    // o que chegou depois. Ler a coleção inteira a cada abertura do Dashboard custava um
    // documento por visita registrada e esgotava a cota diária do banco.
    getAnalyticsMerged: function () {
      const local = get(LS.analytics, []);
      if (!(window.FirebaseDB && window.FirebaseDB.enabled)) return Promise.resolve(local);
      let estado = {};
      try { estado = JSON.parse(localStorage.getItem(LS_ANALYTICS_TRECHO) || '{}') || {}; } catch (e) {}
      return window.FirebaseDB.fetchAnalytics(local, estado).then(r => {
        const saida = (r && r.visitas && r.visitas.length) ? r.visitas : local;
        try { set(LS.analytics, saida.slice(0, 20000)); } catch (e) {}
        try {
          if (r && r.completoDe) {
            localStorage.setItem(LS_ANALYTICS_TRECHO, JSON.stringify({ completoDe: r.completoDe, ate: r.ate || 0 }));
          }
        } catch (e) {}
        return saida;
      }).catch(() => local);
    },

    // ---- Histórico de ações (configurações, sincronizações, quem fez) ----
    // Expira sozinho após 180 dias; também pode ser apagado na hora (total ou parcial),
    // sempre exigindo a senha de quem está apagando.
    HISTORY_MAX_AGE_DAYS: 180,
    addHistoryEntry: function (actor, action, detail) {
      try {
        const arr = get(LS.history, []);
        const cutoff = Date.now() - this.HISTORY_MAX_AGE_DAYS * 86400000;
        let kept = arr.filter(h => h.ts >= cutoff);
        kept.unshift({ ts: Date.now(), actor: actor || 'Desconhecido', action: action || '', detail: detail || '' });
        // Não deixa acumular mais de 200 registros por dia — quando um dia passa disso, descarta
        // os mais antigos DAQUELE dia primeiro (mantém os mais recentes).
        const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);
        const counts = {};
        kept = kept.sort((a, b) => b.ts - a.ts).filter(h => {
          const d = dayOf(h.ts);
          counts[d] = (counts[d] || 0) + 1;
          return counts[d] <= 200;
        });
        while (kept.length > 3000) kept.pop();
        set(LS.history, kept);
      } catch (e) {}
    },
    getHistory: function () {
      const cutoff = Date.now() - this.HISTORY_MAX_AGE_DAYS * 86400000;
      return get(LS.history, []).filter(h => h.ts >= cutoff).slice().sort((a, b) => b.ts - a.ts);
    },
    // Registro de auditoria à parte do histórico normal: nada neste projeto tem permissão de
    // apagar dele, nem o "Zerar site" nem "apagar histórico" — é o rastro permanente de quando
    // o site inteiro foi zerado e por quem.
    AUDIT_KEY: 'edina_audit_log_v1',
    addAuditEntry: function (actor, action, detail) {
      try {
        const arr = JSON.parse(localStorage.getItem(this.AUDIT_KEY) || '[]');
        arr.unshift({ ts: Date.now(), date: new Date().toLocaleString('pt-BR'), actor, action, detail: detail || '' });
        localStorage.setItem(this.AUDIT_KEY, JSON.stringify(arr.slice(0, 500)));
      } catch (e) {}
    },
    getAuditLog: function () {
      try { return JSON.parse(localStorage.getItem(this.AUDIT_KEY) || '[]'); } catch (e) { return []; }
    },
    // scope: 'all' apaga tudo; {before: tsInMillis} apaga só entradas anteriores a essa data;
    // {id: entryTs} apaga só aquele registro (usa o timestamp como id, é único).
    clearHistory: function (username, password, scope) {
      const user = this.verifyLogin(username, password);
      if (!user) return { ok: false, error: 'Senha incorreta.' };
      const arr = get(LS.history, []);
      let kept;
      if (scope && scope.id != null) kept = arr.filter(h => h.ts !== scope.id);
      else if (scope && scope.before) kept = arr.filter(h => h.ts >= scope.before);
      else kept = [];
      set(LS.history, kept);
      return { ok: true };
    },
    // range: {from:'YYYY-MM-DD', to:'YYYY-MM-DD'} — ambos inclusivos; omitido = tudo.
    analyticsInRange: function (range) {
      const arr = get(LS.analytics, []);
      if (!range || (!range.from && !range.to)) return arr;
      return arr.filter(a => (!range.from || a.day >= range.from) && (!range.to || a.day <= range.to));
    },

    getTestimonials: function () {
      const arr = get(LS.testimonials, seedTestimonials);
      const self = this;
      return (Array.isArray(arr) ? arr : []).map(t => {
        const out = { ...t };
        if (t.audioUrl) out.audioUrl = self.mediaURL(t.audioUrl);
        if (t.image) out.image = self.photoURL(t.image);
        return out;
      });
    },
    getTestimonialsRaw: () => get(LS.testimonials, seedTestimonials),
    saveTestimonials: (arr) => { markEdited(); return set(LS.testimonials, arr); },
    getIntegrations: () => get(LS.integrations, { facebook: false, googleAds: false, apiKey: "eo_live_9f3a1c7d2b4e6f80", webhook: "", commission: 6 }),
    saveIntegrations: (obj) => set(LS.integrations, obj),
    getSiteContent: function () {
      const sc = withSiteDefaults(get(LS.site, seedSiteContent));
      const self = this;
      ['logoUrl', 'signatureUrl', 'heroImage', 'spotlightImage', 'aboutImage', 'watermarkLogoUrl', 'footerLogoUrl'].forEach(k => {
        if (sc[k]) sc[k] = self.photoURL(sc[k]);
      });
      if (Array.isArray(sc.heroSlides)) sc.heroSlides = sc.heroSlides.map(i => i ? self.photoURL(i) : i);
      return sc;
    },
    getSiteContentRaw: () => withSiteDefaults(get(LS.site, seedSiteContent)),
    saveSiteContent: (obj) => { markEdited(); return set(LS.site, obj); },
    applyTheme: (theme) => {
      if (!theme) return;
      const r = document.documentElement.style;
      const map = { accent: '--accent', tan: '--tan', cream: '--cream', bgAlt: '--bg-alt', olive: '--olive', blue: '--blue', stone: '--stone', ink: '--ink', headerBg: '--header-bg', footerBg: '--footer-bg' };
      Object.keys(map).forEach(k => { if (theme[k]) r.setProperty(map[k], theme[k]); });
    },

    // --- Auth ---
    getAuth: () => get(LS.auth, seedAuth),
    saveAuth: (obj) => set(LS.auth, obj),
    ROLE_PERMISSIONS,
    getPermissions: (role) => ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.corretor,
    // Confere a senha pela impressão digital; a original nunca é guardada para comparar.
    verifyLogin: function (identifier, password) {
      const auth = this.getAuthProtegido();
      const id = String(identifier).toLowerCase().trim();
      const user = auth.users.find(u =>
        (u.username.toLowerCase() === id || (u.email && u.email.toLowerCase() === id)) &&
        u.active !== false && u.passwordHash === hashSenha(String(password), u.sal)
      );
      return user || null;
    },
    // Lê o cadastro já convertido — e grava de volta na primeira vez, para que a senha em
    // texto de versões antigas não continue no armazenamento.
    getAuthProtegido: function () {
      const auth = get(LS.auth, seedAuth);
      const tinhaTexto = (auth.users || []).some(u => u.password != null || !u.passwordHash);
      protegerSenhas(auth);
      if (tinhaTexto) set(LS.auth, auth);
      return auth;
    },
    // Quem ainda está com a senha de fábrica — o painel avisa para trocar.
    usuariosComSenhaPadrao: function () {
      return this.getAuthProtegido().users.filter(u => u.senhaPadrao && u.active !== false).map(u => u.name || u.username);
    },
    SENHA_PADRAO: SENHA_PADRAO,
    changePassword: function (username, oldPassword, newPassword) {
      const auth = this.getAuthProtegido();
      const user = auth.users.find(u => u.username.toLowerCase() === String(username).toLowerCase());
      if (!user || user.passwordHash !== hashSenha(String(oldPassword), user.sal)) return false;
      user.sal = novoSal();
      user.passwordHash = hashSenha(String(newPassword), user.sal);
      user.senhaPadrao = String(newPassword) === SENHA_PADRAO;
      set(LS.auth, auth);
      return true;
    },
    getUsers: function () { return this.getAuthProtegido().users; },
    saveUsers: (users) => {
      const auth = get(LS.auth, seedAuth);
      auth.users = users;
      set(LS.auth, auth);
    },
    addUser: (user) => {
      const auth = get(LS.auth, seedAuth);
      const nextId = auth.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
      const sal = novoSal();
      auth.users.push({ id: nextId, active: true, sal: sal, passwordHash: hashSenha(SENHA_PADRAO, sal), senhaPadrao: true, ...user });
      set(LS.auth, auth);
      return auth.users;
    },
    resetUserPassword: (userId) => {
      const auth = get(LS.auth, seedAuth);
      const user = auth.users.find(u => u.id === userId);
      if (!user) return false;
      user.sal = novoSal();
      user.passwordHash = hashSenha(SENHA_PADRAO, user.sal);
      user.senhaPadrao = true;
      set(LS.auth, auth);
      return true;
    },
    setUserRole: (userId, role) => {
      const auth = get(LS.auth, seedAuth);
      const user = auth.users.find(u => u.id === userId);
      if (!user) return false;
      user.role = role;
      set(LS.auth, auth);
      return true;
    },
    setUserActive: (userId, active) => {
      const auth = get(LS.auth, seedAuth);
      const user = auth.users.find(u => u.id === userId);
      if (!user) return false;
      user.active = active;
      set(LS.auth, auth);
      return true;
    },
    getSession: () => {
      try { return JSON.parse(localStorage.getItem(LS.session) || 'null'); } catch (e) { return null; }
    },
    setSession: (user) => {
      try { localStorage.setItem(LS.session, JSON.stringify({ username: user.username, role: user.role, name: user.name, userId: user.id })); } catch (e) {}
    },
    clearSession: () => {
      try { localStorage.removeItem(LS.session); } catch (e) {}
    },

    money: (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR')
  };
})();
