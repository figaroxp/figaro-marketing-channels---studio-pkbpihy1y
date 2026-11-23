migrate(
  (app) => {
    const canais = app.findCollectionByNameOrId('canais')
    const decisoes = app.findCollectionByNameOrId('decisoes')
    const ofertas = app.findCollectionByNameOrId('ofertas')
    const materiais = app.findCollectionByNameOrId('materiais')

    // ---------------------------------------------------------------
    // CANAIS
    // ---------------------------------------------------------------
    const canalData = [
      {
        nome: 'PT',
        titulo: 'Figaro XP • Experiências para você',
        idioma: 'pt-BR',
        tipo: 'geral',
        tem_audiencia: true,
        observacoes: 'Único canal com guests em 23/11/2026. É o canal de teste real da estratégia.',
      },
      {
        nome: 'EN',
        titulo: 'Figaro XP • Experiences for you',
        idioma: 'en',
        tipo: 'geral',
        tem_audiencia: false,
        observacoes:
          'Criado em 23/11/2026, sem audiência. Início em 24/11. Publique 1x/semana e convide pelo Instagram @figaroxp até atingir ~30 guests.',
      },
      {
        nome: 'IT',
        titulo: 'Figaro XP • Esperienze per te',
        idioma: 'it',
        tipo: 'geral',
        tem_audiencia: false,
        observacoes:
          'Criado em 23/11/2026, sem audiência. Início em 24/11. Ponte natural: OperaLife Magazine (54k, nicho ópera).',
      },
      {
        nome: 'MEDNESP',
        titulo: 'MEDNESP 2027 | Sua viagem a Recife — Figaro XP',
        idioma: 'pt-BR',
        tipo: 'evento',
        tem_audiencia: true,
        observacoes:
          'Canal de fechamento, não de audiência. Contratos vendidos desde nov/2026. Evento 27–29/05/2027, Mar Hotel Conventiones, Recife. Organização: AME-Brasil.',
      },
    ]
    for (let i = 0; i < canalData.length; i++) {
      try {
        app.findFirstRecordByData('canais', 'nome', canalData[i].nome)
      } catch (_) {
        const r = new Record(canais)
        r.set('nome', canalData[i].nome)
        r.set('titulo', canalData[i].titulo)
        r.set('idioma', canalData[i].idioma)
        r.set('tipo', canalData[i].tipo)
        r.set('tem_audiencia', canalData[i].tem_audiencia)
        r.set('observacoes', canalData[i].observacoes)
        app.save(r)
      }
    }

    // ---------------------------------------------------------------
    // DECISOES — as tomadas em 23/11/2026
    // ---------------------------------------------------------------
    const decData = [
      {
        titulo: 'Três canais: PT, EN e IT',
        tema: 'Idioma',
        decisao:
          'PT, EN e IT. O prompt mestre previa ES no lugar de IT; Daniel confirmou IT. ES não existe.',
        motivo: 'Base de guests está em PT e IT (Brasil e Itália). Inglês é ponte internacional.',
        alternativas: 'PT · EN · ES (prompt mestre) — descartado.',
      },
      {
        titulo: '18h Roma é a atração principal; nicho em horário separado',
        tema: 'Horário',
        decisao:
          'Às 18h vai a oferta de maior alcance geográfico e categoria mais universal. Nicho (ópera, gastronomia) vai em outro horário ou em dia de afunilamento.',
        motivo:
          'Canal frio, funil começando. Abrir com nicho filtra antes de atrair: quem não gosta fecha na primeira linha e não volta.',
        alternativas: 'Abrir a semana com nicho — descartado.',
      },
      {
        titulo: 'Semana de Black Friday: geral na segunda, afunilando até sexta',
        tema: 'Pauta',
        decisao:
          'Ordem da semana: segunda geral (hotéis, carros, transfers), afunilando até sexta com nichos.',
        motivo: 'Aproveita o pico de atenção de sexta para ofertas específicas.',
        alternativas: '',
      },
      {
        titulo: 'Rota do clique: Concierge, não afiliado',
        tema: 'Estratégia',
        decisao:
          'Todos os posts levam ao Concierge no WhatsApp. Afiliado (Booking, GetYourGuide) só quando o Concierge não der conta do volume.',
        motivo:
          'Construir relação e margem própria primeiro. Risco assumido: sem afiliado, todo clique vira conversa humana.',
        alternativas: 'Link de afiliado como padrão — reservado para quando o volume estourar.',
      },
      {
        titulo: 'Gift e Extra não entram no canal',
        tema: 'Oferta',
        decisao:
          'Extra e Gift são aditivos de contrato e só existem sobre contrato ativo. O canal apresenta ofertas de partner e convida ao Concierge — não oferece Gift.',
        motivo:
          'Gift tem custo interno e não é o que a semana faz. Prometer a guest novo seria promessa impossível.',
        alternativas: 'Mencionar Gift para quem já tem contrato — descartado nesta fase.',
      },
      {
        titulo: 'Oferta de terceiro pode ser divulgada com «estoque limitado»',
        tema: 'Oferta',
        decisao:
          'Pode divulgar qualquer oferta mesmo sem estar no sistema, sempre com «estoque limitado — confira a disponibilidade».',
        motivo:
          'A promessa passa a ser «eu te consigo isso», não «eu tenho isso». Elimina o risco de não honrar.',
        alternativas: '',
      },
      {
        titulo: 'Teste de horário do PT em duas semanas, fora da BF',
        tema: 'Horário',
        decisao:
          'Semana A: 01–07/12 às 18h Roma. Semana B: 08–14/12 às 22h Roma (18h Brasília). A semana da BF não entra no teste.',
        motivo:
          'A promoção de BF mascararia o efeito do horário. 18h Roma = 14h em São Paulo, meio da tarde de trabalho.',
        alternativas: 'Testar durante a BF — descartado por contaminar a leitura.',
      },
      {
        titulo: 'Convite 1:1 aos 184 guests do CRM',
        tema: 'Operação',
        decisao:
          'Convidar os 184 guests por mensagem 1:1, separados por idioma, com opção explícita de recusa.',
        motivo:
          'O caminho mais curto de aquisição. A recusa explícita evita denúncia e bloqueio do número.',
        alternativas: '',
      },
      {
        titulo: 'EN e IT: 1 peça por semana até 30 guests',
        tema: 'Operação',
        decisao:
          'Não publicar diariamente em canal vazio. Uma peça por semana, nascida no Instagram, até o canal atingir ~30 guests.',
        motivo:
          'Publicar para zero queima conteúdo bom sem retorno e faz parecer que a estratégia falhou quando o problema é distribuição.',
        alternativas: '',
      },
      {
        titulo: 'MEDNESP em canal próprio, separado dos três gerais',
        tema: 'Segmentação',
        decisao:
          'Canal MEDNESP separado. Nunca apresentar a Figaro como organizadora, patrocinadora ou representante do congresso.',
        motivo:
          'Misturar um congresso médico-espírita com «hotéis até 68%» afasta os dois públicos. A organização é da AME-Brasil.',
        alternativas: '',
      },
      {
        titulo: 'Frequência: 3x por semana fora de campanha',
        tema: 'Pauta',
        decisao:
          'Segunda (inspiração), quarta (valor/Concierge), sexta (oportunidade). Amplia em campanhas sazonais.',
        motivo:
          'Qualidade e consistência valem mais que quantidade. Sete ofertas em sete dias é catálogo, não canal.',
        alternativas: '',
      },
      {
        titulo: 'Formato de entrega AEC com 11 campos obrigatórios',
        tema: 'Operação',
        decisao:
          'Toda peça entregue com: canal, data, pilar, objetivo AEC, tema, por que faz sentido, post pronto, sugestão visual, CTA, fonte e status de validação, e como medir.',
        motivo:
          'Status de validação explícito (confirmado / em análise / pendente) impede publicar número não verificado.',
        alternativas: '',
      },
    ]
    for (let i = 0; i < decData.length; i++) {
      try {
        app.findFirstRecordByData('decisoes', 'titulo', decData[i].titulo)
      } catch (_) {
        const r = new Record(decisoes)
        r.set('titulo', decData[i].titulo)
        r.set('data', '2026-11-23 00:00:00.000Z')
        r.set('tema', decData[i].tema)
        r.set('decisao', decData[i].decisao)
        r.set('motivo', decData[i].motivo || '')
        r.set('alternativas', decData[i].alternativas || '')
        r.set('status', 'ativa')
        app.save(r)
      }
    }

    // ---------------------------------------------------------------
    // OFERTAS
    // ---------------------------------------------------------------
    const ofData = [
      {
        partner: 'RateHawk',
        produto: 'Hotéis selecionados (mundo)',
        desconto: 'até 68%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > accommodations > hotels',
        reserva_ate: '2026-12-01 00:00:00.000Z',
        restricoes:
          'Hotéis selecionados. Sem restrição de data de viagem nem destino. Sem limite de reservas.',
        origem: 'E-mail',
        status: 'usado',
      },
      {
        partner: 'RateHawk',
        produto: 'Aluguel de carros',
        desconto: '3%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > transport & mobility > car rental',
        reserva_ate: '2026-11-30 00:00:00.000Z',
        restricoes: 'Sem restrição de data de viagem ou destino. Sem limite de reservas.',
        origem: 'E-mail',
        status: 'novo',
      },
      {
        partner: 'Civitatis Pro',
        produto: 'Catálogo Nova York',
        desconto: '3% de comissão extra',
        tipo_beneficio: 'Comissão B2B',
        categoria: 'tourism-leisure > tours',
        reserva_ate: '2026-11-30 00:00:00.000Z',
        restricoes:
          'É comissão extra para a agência, não desconto ao guest. Exige login no painel Civitatis Pro antes de reservar.',
        origem: 'E-mail',
        status: 'novo',
      },
      {
        partner: 'Italo Treno',
        produto: 'Rota Florença–Veneza',
        desconto: 'até 35%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > transport & mobility > trains',
        reserva_ate: '2026-12-15 00:00:00.000Z',
        viagem_ate: '2027-03-15 00:00:00.000Z',
        restricoes: 'Oferta restrita à rota Florença–Veneza. Nicho geográfico.',
        origem: 'E-mail',
        status: 'novo',
      },
      {
        partner: 'Booking.com',
        produto: 'Estadias',
        desconto: 'até 40%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > accommodations > hotels',
        reserva_ate: '',
        restricoes: 'Newsletter de consumidor. Exige link de afiliado da Figaro para rastreio.',
        origem: 'E-mail',
        status: 'novo',
      },
      {
        partner: 'Booking.com',
        produto: 'Aluguel de carros',
        desconto: '25%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > transport & mobility > car rental',
        reserva_ate: '',
        restricoes: 'Informado por Daniel em 23/11. Não localizado em e-mail nem portal.',
        origem: 'Direto do partner',
        status: 'novo',
      },
      {
        partner: 'Booking.com',
        produto: 'Transfers',
        desconto: '15%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > transport & mobility > transfers',
        reserva_ate: '',
        restricoes: 'Informado por Daniel em 23/11. Não localizado em e-mail nem portal.',
        origem: 'Direto do partner',
        status: 'novo',
      },
      {
        partner: 'Teatro dell Opera di Roma',
        produto: 'Le Cenerentole — plateia e galeria',
        desconto: '50%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > shows > opera-classical',
        reserva_ate: '2026-11-30 00:00:00.000Z',
        restricoes: 'Promoção publicada pelo teatro. Reservada para determinadas récitas.',
        origem: 'Web',
        status: 'usado',
      },
      {
        partner: 'Hotel Universo (Roma)',
        produto: 'Estadia com café e welcome drink no VE.RO Rooftop',
        desconto: '25%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'transportation-travel > accommodations > hotels',
        reserva_ate: '2026-12-04 00:00:00.000Z',
        viagem_ate: '2027-04-04 00:00:00.000Z',
        restricoes:
          'Exclusivo para reservas no site oficial do hotel. Não cumulativo. Exclui 30/12–02/01, 12–13/02, 05–06/03 e 12–13/03/2027. City tax €7,50 por pessoa/noite não incluída.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Macerata Opera Festival',
        produto: 'Tosca, Elisir d amore, Traviata degli specchi',
        desconto: '2 ingressos pelo preço de 1',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > shows > opera-classical',
        reserva_ate: '2026-11-27 00:00:00.000Z',
        restricoes: 'Válido apenas em 27/11, das 10h às 19h30, na bilheteria e online.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Ticketmaster Brasil',
        produto: 'Foo Fighters — Belo Horizonte, 18/02/2027',
        desconto: '60% sobre inteira (Cadeira Superior)',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > concerts & music',
        reserva_ate: '2026-12-04 00:00:00.000Z',
        restricoes:
          'Código BLACKTM. Limite de 6 ingressos por CPF. Só no site e bilheteria oficial.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Ticketmaster Brasil',
        produto: 'A Perfect Circle + Puscifer — São Paulo, 27/11/2026',
        desconto: '60% sobre inteira (Pista e Pista Premium)',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > concerts & music',
        reserva_ate: '2026-12-04 00:00:00.000Z',
        restricoes: 'Código BLACKTM. Limite de 6 ingressos por CPF.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Fever',
        produto: 'Mais de 5.000 experiências',
        desconto: 'até 30%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'multi-categoria',
        reserva_ate: '2026-11-30 00:00:00.000Z',
        restricoes: 'Descontos limitados, sujeitos a disponibilidade por experiência.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Ingresso.com',
        produto: 'Teatros no Rio de Janeiro',
        desconto: 'a partir de 40%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > shows > theater-plays',
        reserva_ate: '2026-11-30 00:00:00.000Z',
        restricoes: 'Enquanto houver ingressos promocionais por espetáculo.',
        origem: 'Web',
        status: 'novo',
      },
      {
        partner: 'Beach Park (CE)',
        produto: 'Ingressos e hospedagem',
        desconto: 'até 50%',
        tipo_beneficio: 'Desconto ao guest',
        categoria: 'live > attractions > theme parks',
        reserva_ate: '2026-11-27 00:00:00.000Z',
        viagem_ate: '2027-11-20 00:00:00.000Z',
        restricoes: 'Exclusivo para cadastrados no site oficial da campanha.',
        origem: 'Web',
        status: 'novo',
      },
    ]
    for (let i = 0; i < ofData.length; i++) {
      const r = new Record(ofertas)
      const keys = Object.keys(ofData[i])
      for (let k = 0; k < keys.length; k++) {
        r.set(keys[k], ofData[i][keys[k]])
      }
      app.save(r)
    }

    // ---------------------------------------------------------------
    // MATERIAIS
    // ---------------------------------------------------------------
    const canalPT = app.findFirstRecordByData('canais', 'nome', 'PT').id
    const canalEN = app.findFirstRecordByData('canais', 'nome', 'EN').id
    const canalIT = app.findFirstRecordByData('canais', 'nome', 'IT').id
    const canalMED = app.findFirstRecordByData('canais', 'nome', 'MEDNESP').id

    const matData = [
      {
        titulo: 'BF D1 — Hotéis 68% / Carros 25% / Transfers 15%',
        canal: canalPT,
        data_prevista: '2026-11-23 17:00:00.000Z',
        pilar: 'D — Oportunidades selecionadas',
        objetivo_aec: 'Atrair',
        estagio_funil: 'Topo',
        categorias: 'hotels, car rental, transfers',
        destino_clique: 'Concierge',
        codigo_rastreio: 'BF26-PT-D1',
        status: 'publicado',
        validacao: 'confirmado',
        fonte:
          'Hotéis: e-mail RateHawk 20/11. Carros 25% e transfers 15%: informados por Daniel (pendentes de comprovação documental).',
        observacoes:
          'Único post publicado no dia 23/11 — só no canal PT, que é o único com audiência.',
      },
      {
        titulo: 'BF D1 — EN (adiado para 24/11)',
        canal: canalEN,
        data_prevista: '2026-11-24 17:00:00.000Z',
        pilar: 'D — Oportunidades selecionadas',
        objetivo_aec: 'Atrair',
        estagio_funil: 'Topo',
        categorias: 'hotels, car rental, transfers',
        destino_clique: 'Concierge',
        codigo_rastreio: 'BF26-EN-D1',
        status: 'aprovado',
        validacao: 'confirmado',
        fonte: 'Mesma base do PT.',
        observacoes:
          'Texto pronto em inglês. Adiado porque o canal não tem audiência. Publicar 1x/semana até ~30 guests.',
      },
      {
        titulo: 'BF D1 — IT (adiado para 24/11)',
        canal: canalIT,
        data_prevista: '2026-11-24 17:00:00.000Z',
        pilar: 'D — Oportunidades selecionadas',
        objetivo_aec: 'Atrair',
        estagio_funil: 'Topo',
        categorias: 'hotels, car rental, transfers',
        destino_clique: 'Concierge',
        codigo_rastreio: 'BF26-IT-D1',
        status: 'aprovado',
        validacao: 'confirmado',
        fonte: 'Mesma base do PT.',
        observacoes:
          'Texto pronto em italiano. Adiado porque o canal não tem audiência. Ponte de aquisição: OperaLife Magazine.',
      },
      {
        titulo: 'MEDNESP — últimas unidades no Mar Hotel',
        canal: canalMED,
        data_prevista: '2026-11-24 12:00:00.000Z',
        pilar: 'D — Oportunidades selecionadas',
        objetivo_aec: 'Converter',
        estagio_funil: 'Fechamento',
        categorias: 'hotels',
        destino_clique: 'Concierge',
        codigo_rastreio: 'MEDNESP-ED1',
        status: 'aprovado',
        validacao: 'confirmado',
        fonte:
          'Estoque próprio: pré-reserva em nome de FIGARO XP, menos de 10 unidades. Lotação oficial esgotada pela AME-Brasil.',
        observacoes:
          'Falta o número exato de unidades e o preço — sem isso o texto usa «menos de 10».',
      },
      {
        titulo: 'MEDNESP — quem voa de onde (TAP / Latam / Gol / Azul)',
        canal: canalMED,
        data_prevista: '2026-12-08 12:00:00.000Z',
        pilar: 'Logística',
        objetivo_aec: 'Atrair',
        estagio_funil: 'Meio',
        categorias: 'flights',
        destino_clique: 'Concierge',
        codigo_rastreio: 'MEDNESP-VOO',
        status: 'rascunho',
        validacao: 'confirmado',
        fonte: 'Cias aéreas informadas por Daniel.',
        observacoes: '',
      },
      {
        titulo: 'MEDNESP — o transfer que ninguém oferece',
        canal: canalMED,
        data_prevista: '2026-12-15 12:00:00.000Z',
        pilar: 'Serviço',
        objetivo_aec: 'Converter',
        estagio_funil: 'Fundo',
        categorias: 'transfers',
        destino_clique: 'Concierge',
        codigo_rastreio: 'MEDNESP-TRANSFER',
        status: 'rascunho',
        validacao: 'confirmado',
        fonte: 'Transfer com organização interna Figaro XP.',
        observacoes: 'Definir se o transfer é incluso ou cobrado à parte.',
      },
    ]
    for (let i = 0; i < matData.length; i++) {
      const r = new Record(materiais)
      const keys = Object.keys(matData[i])
      for (let k = 0; k < keys.length; k++) {
        r.set(keys[k], matData[i][keys[k]])
      }
      app.save(r)
    }
  },
  (app) => {
    const names = ['materiais', 'ofertas', 'decisoes', 'canais']
    for (let n = 0; n < names.length; n++) {
      const recs = app.findAllRecords(names[n])
      for (let i = 0; i < recs.length; i++) {
        app.delete(recs[i])
      }
    }
  },
)
