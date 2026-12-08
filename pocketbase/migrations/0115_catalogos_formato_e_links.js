// 0115_catalogos_formato_e_links.js
//
// DOIS CATÁLOGOS que faltavam. Nomeá-los bem é o ponto: eu tinha chamado duas
// coisas diferentes de "formato", e por isso a base parecia pronta quando não
// estava.
//
//   1. `media.format` (já existe) = FORMATO DE ARQUIVO: JPG, PNG, WebP, MP4…
//      É técnico, e o Core já o define. Não muda.
//
//   2. `post_formats` (NOVA) = FORMATO DE PUBLICAÇÃO: carrossel, reel, story,
//      feed, shorts, thread, matéria, newsletter. Cada um tem regra PRÓPRIA de
//      proporção, pixel, duração, número de itens e limite de arquivo — e a
//      mesma peça muda de regra de uma plataforma para outra. Fica em catálogo
//      porque essas regras mudam todo ano: quando mudarem, muda-se a LINHA,
//      não o schema. Esse é o motivo de não usar enum: enum exige migração
//      para cada mudança de limite da Meta.
//
//   3. `link_targets` (NOVA) = CATÁLOGO DE LINKS: destinos que já existem e não
//      se inventam — Concierge no WhatsApp, figaroxp.com, biz.figaroxp.com —
//      e os links de afiliado, gerais (Booking.com) e por experiência
//      (Coliseu pela Viator). Serve para a pauta apontar para um link que já é
//      conhecido, em vez de alguém colar um link novo em cada peça.
//
// REGRA DO SLUG (Daniel, 08/12): "crie o campo, que precisa ser preenchido,
// não criado". O slug não é gerado pelo Studio — a pessoa preenche. O campo
// já existe em `assets` e continua OBRIGATÓRIO. O que faltava era estar na
// tela; isso vai com as telas, quando chegarem os prints do Core.
// Não inventar slug em lugar nenhum: o fallback `a.id` do hook de sync sai.

migrate(
  (app) => {
    // ── 1. catálogo de formatos de publicação ──────────────────────
    if (!app.hasTable('post_formats')) {
      const formatos = new Collection({
        type: 'base',
        name: 'post_formats',
        fields: [
          { name: 'format_key', type: 'text', required: true, max: 60 },
          { name: 'label', type: 'text', required: true },
          {
            name: 'platform',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: [
              'Instagram',
              'Facebook',
              'TikTok',
              'YouTube',
              'LinkedIn',
              'X',
              'WhatsApp',
              'Newsletter',
              'Gossip',
              'Site',
            ],
          },
          {
            name: 'placement',
            type: 'select',
            maxSelect: 1,
            values: [
              'feed',
              'carrossel',
              'story',
              'reels',
              'shorts',
              'video',
              'texto',
              'matéria',
              'e-mail',
              'dm',
              'status',
              'thread',
            ],
          },
          {
            name: 'media_kind',
            type: 'select',
            maxSelect: 1,
            values: ['image', 'video', 'mixed', 'text'],
          },
          { name: 'aspect_ratio', type: 'text' },
          { name: 'width_px', type: 'number', onlyInt: true },
          { name: 'height_px', type: 'number', onlyInt: true },
          { name: 'min_items', type: 'number', onlyInt: true },
          { name: 'max_items', type: 'number', onlyInt: true },
          { name: 'max_duration_s', type: 'number', onlyInt: true },
          { name: 'max_file_mb', type: 'number' },
          { name: 'file_types', type: 'text' },
          { name: 'text_limit', type: 'number', onlyInt: true },
          { name: 'safe_zone', type: 'text' },
          { name: 'notes', type: 'text', max: 600 },
          { name: 'source', type: 'text', max: 300 },
          { name: 'checked_at', type: 'date' },
          { name: 'active', type: 'bool' },
          { name: 'sort_order', type: 'number', onlyInt: true },
        ],
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
      })
      app.save(formatos)
    }
    try {
      app
        .db()
        .newQuery(
          'CREATE UNIQUE INDEX IF NOT EXISTS idx_post_formats_key ON post_formats (format_key)',
        )
        .execute()
    } catch (e) {
      console.log('[0115] indice post_formats: ' + e)
    }

    // ── 2. catálogo de links ───────────────────────────────────────
    if (!app.hasTable('link_targets')) {
      const links = new Collection({
        type: 'base',
        name: 'link_targets',
        fields: [
          { name: 'link_key', type: 'text', required: true, max: 60 },
          { name: 'label', type: 'text', required: true },
          {
            name: 'kind',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['Figaro', 'Afiliado', 'Partner', 'Social', 'Rastreio'],
          },
          // `escopo`: link geral do programa (Booking.com em geral) ou de uma
          // experiência específica (Coliseu pela Viator).
          {
            name: 'scope',
            type: 'select',
            maxSelect: 1,
            values: ['geral', 'experiencia'],
          },
          { name: 'url', type: 'url', required: true },
          { name: 'partner', type: 'text' },
          { name: 'experience_label', type: 'text' },
          {
            name: 'locale',
            type: 'select',
            maxSelect: 1,
            values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de', 'todos'],
          },
          { name: 'tracking_code', type: 'text' },
          { name: 'requires_login', type: 'bool' },
          { name: 'active', type: 'bool' },
          { name: 'notes', type: 'text', max: 600 },
          { name: 'last_checked_at', type: 'date' },
        ],
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.role = 'admin'",
        updateRule: "@request.auth.role = 'admin'",
        deleteRule: "@request.auth.role = 'admin'",
      })
      app.save(links)
    }
    try {
      app
        .db()
        .newQuery(
          'CREATE UNIQUE INDEX IF NOT EXISTS idx_link_targets_key ON link_targets (link_key)',
        )
        .execute()
    } catch (e) {
      console.log('[0115] indice link_targets: ' + e)
    }

    // ── 3. semente dos formatos de publicação ──────────────────────
    // FONTE de cada linha vai no campo `source`. Verificado em 08/12/2026.
    const IG = 'Instagram Help Center + Meta Ads Guide, conferido em 08/12/2026'
    const TT = 'TikTok / Sprout Social video specs 2026, conferido em 08/12/2026'
    const YT = 'YouTube Help (three-minute Shorts), conferido em 08/12/2026'
    const LI = 'LinkedIn Help + Sprout Social 2026, conferido em 08/12/2026'
    const XX = 'X media best practices + Sprout Social 2026, conferido em 08/12/2026'
    const WA = 'WhatsApp Help Center (status) + guias de tamanho 2026, conferido em 08/12/2026'
    const FB = 'Meta Ads Guide + Sprout Social 2026, conferido em 08/12/2026'

    const F = [
      // key, label, platform, placement, media, ratio, w, h, minIt, maxIt, maxDur, maxMB, types, textLimit, safezone, notes, source
      [
        'instagram-feed-retrato',
        'Feed — retrato 4:5',
        'Instagram',
        'feed',
        'image',
        '4:5',
        1080,
        1350,
        null,
        1,
        null,
        8,
        'JPG,PNG',
        2200,
        null,
        'Formato mais usado no feed; o que a Meta recomenda para anúncio também.',
        IG,
      ],
      [
        'instagram-feed-alto',
        'Feed — retrato alto 3:4',
        'Instagram',
        'feed',
        'image',
        '3:4',
        1080,
        1440,
        null,
        1,
        null,
        8,
        'JPG,PNG',
        2200,
        null,
        'Maior área no feed orgânico sem corte. É o que a grade do perfil mostra.',
        IG,
      ],
      [
        'instagram-feed-quadrado',
        'Feed — quadrado 1:1',
        'Instagram',
        'feed',
        'image',
        '1:1',
        1080,
        1080,
        null,
        1,
        null,
        8,
        'JPG,PNG',
        2200,
        null,
        'Bom para produto e citação.',
        IG,
      ],
      [
        'instagram-feed-paisagem',
        'Feed — paisagem 1.91:1',
        'Instagram',
        'feed',
        'image',
        '1.91:1',
        1080,
        566,
        null,
        1,
        null,
        8,
        'JPG,PNG',
        2200,
        null,
        'Ocupa pouca altura no feed.',
        IG,
      ],
      [
        'instagram-carrossel',
        'Carrossel',
        'Instagram',
        'carrossel',
        'mixed',
        null,
        1080,
        null,
        2,
        20,
        120,
        30,
        'JPG,PNG,MP4,MOV',
        2200,
        null,
        'Até 20 itens. TODOS os slides na MESMA proporção — não dá para misturar. Anúncio de vídeo exige 1:1.',
        IG,
      ],
      [
        'instagram-story',
        'Story',
        'Instagram',
        'story',
        'mixed',
        '9:16',
        1080,
        1920,
        null,
        20,
        60,
        null,
        'JPG,PNG,MP4,MOV',
        null,
        'topo ~14% e base ~35% cobertos pela interface',
        'Story orgânico: 60s por peça. Safe zone da Meta para anúncio.',
        IG,
      ],
      [
        'instagram-reels',
        'Reels',
        'Instagram',
        'reels',
        'video',
        '9:16',
        1080,
        1920,
        null,
        1,
        180,
        null,
        'MP4,MOV',
        2200,
        null,
        'Aceita de 1.91:1 a 9:16; acima de 3 min só alcança quem já segue. Capa 420x654.',
        IG,
      ],
      [
        'facebook-feed',
        'Feed',
        'Facebook',
        'feed',
        'image',
        '4:5',
        1080,
        1350,
        null,
        1,
        null,
        null,
        'JPG,PNG',
        63206,
        null,
        '4:5 recomendado; 1.91:1 aceito.',
        FB,
      ],
      [
        'facebook-story',
        'Story',
        'Facebook',
        'story',
        'mixed',
        '9:16',
        1080,
        1920,
        null,
        null,
        60,
        null,
        'JPG,PNG,MP4,MOV',
        null,
        null,
        '60s por story.',
        FB,
      ],
      [
        'facebook-reels',
        'Reels',
        'Facebook',
        'reels',
        'video',
        '9:16',
        1080,
        1920,
        null,
        1,
        90,
        4096,
        'MP4,MOV',
        null,
        null,
        '3 a 90 segundos quando agendado por ferramenta.',
        FB,
      ],
      [
        'tiktok-video',
        'Vídeo',
        'TikTok',
        'video',
        'video',
        '9:16',
        1080,
        1920,
        null,
        1,
        600,
        4096,
        'MP4,MOV,WebM',
        2200,
        null,
        '10 min gravando no app, até 60 min por upload. 23–60 fps.',
        TT,
      ],
      [
        'tiktok-carrossel-fotos',
        'Carrossel de fotos',
        'TikTok',
        'carrossel',
        'image',
        '9:16',
        1080,
        1920,
        2,
        35,
        null,
        20,
        'JPG,WebP',
        2200,
        null,
        'Foto por API: JPEG ou WebP, até 20 MB cada.',
        TT,
      ],
      [
        'youtube-video',
        'Vídeo longo',
        'YouTube',
        'video',
        'video',
        '16:9',
        1920,
        1080,
        null,
        1,
        null,
        262144,
        'MP4,MOV,WebM,AVI',
        5000,
        null,
        '1080p a 8K. Canal não verificado: 15 min por vídeo.',
        YT,
      ],
      [
        'youtube-shorts',
        'Shorts',
        'YouTube',
        'shorts',
        'video',
        '9:16',
        1080,
        1920,
        null,
        1,
        180,
        262144,
        'MP4,MOV,WebM,AVI',
        5000,
        null,
        'Quadrado ou vertical até 3 min vira Short automaticamente.',
        YT,
      ],
      [
        'linkedin-post',
        'Post',
        'LinkedIn',
        'feed',
        'image',
        '4:5',
        1080,
        1350,
        null,
        20,
        null,
        5,
        'JPG,PNG',
        3000,
        null,
        'Imagem de 3:1 a 4:5, até 5 MB.',
        LI,
      ],
      [
        'linkedin-video',
        'Vídeo',
        'LinkedIn',
        'video',
        'video',
        null,
        null,
        null,
        null,
        1,
        600,
        5120,
        'MP4',
        3000,
        null,
        'Proporção de 1:2.4 a 2.4:1, 3 s a 10 min. MOV não é aceito.',
        LI,
      ],
      [
        'x-post-imagem',
        'Post com imagem',
        'X',
        'feed',
        'image',
        '4:5',
        1080,
        1350,
        null,
        4,
        null,
        5,
        'JPG,PNG,GIF,WebP',
        280,
        null,
        'Imagem até 5 MB; proporção de 1:3 a 3:1.',
        XX,
      ],
      [
        'x-video',
        'Vídeo',
        'X',
        'video',
        'video',
        '16:9',
        1280,
        720,
        null,
        1,
        140,
        512,
        'MP4,MOV',
        280,
        null,
        '140 s sem Premium. Exportar 720x1280 na vertical.',
        XX,
      ],
      [
        'x-thread',
        'Thread',
        'X',
        'thread',
        'text',
        null,
        null,
        null,
        2,
        25,
        null,
        null,
        null,
        280,
        null,
        'Cada post da thread tem 280 caracteres.',
        XX,
      ],
      [
        'whatsapp-canal-texto',
        'Canal — texto',
        'WhatsApp',
        'texto',
        'text',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        65536,
        null,
        'É o formato dos 3 canais PT/EN/IT hoje: texto colado às 18h de Roma.',
        WA,
      ],
      [
        'whatsapp-canal-imagem',
        'Canal — imagem',
        'WhatsApp',
        'texto',
        'image',
        '4:5',
        1080,
        1350,
        null,
        1,
        null,
        5,
        'JPG,PNG',
        1024,
        null,
        'Uma imagem por atualização, com legenda curta.',
        WA,
      ],
      [
        'whatsapp-status',
        'Status',
        'WhatsApp',
        'status',
        'mixed',
        '9:16',
        1080,
        1920,
        null,
        null,
        90,
        null,
        'JPG,PNG,MP4,3GP',
        null,
        'topo ~250 px e base ~400 px cobertos; manter na faixa central',
        'Vídeo até 90 s. HD não existe no status: sempre comprime.',
        WA,
      ],
      [
        'whatsapp-dm',
        'Mensagem 1:1',
        'WhatsApp',
        'dm',
        'text',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        65536,
        null,
        'Convite ao guest, resposta do Concierge.',
        WA,
      ],
      [
        'newsletter-email',
        'E-mail',
        'Newsletter',
        'e-mail',
        'mixed',
        '2:1',
        1200,
        600,
        null,
        null,
        null,
        5,
        'JPG,PNG',
        null,
        null,
        'Assunto e preheader têm limite próprio de caracteres, não de imagem.',
        'Prática de e-mail (1200x600), a validar com o provedor',
      ],
      [
        'gossip-materia',
        'Matéria',
        'Gossip',
        'matéria',
        'mixed',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        'JPG,PNG,MP4',
        null,
        null,
        'Corpo em body_blocks (6 tipos). Não é blog: é matéria de portal.',
        'Core (contrato do Figaro Gossip)',
      ],
    ]

    const agora = new Date().toISOString()
    let nF = 0
    for (let i = 0; i < F.length; i++) {
      const r = F[i]
      let reg = null
      try {
        const achou = app.findRecordsByFilter(
          'post_formats',
          "format_key = '" + r[0] + "'",
          '',
          1,
          0,
        )
        if (achou.length) reg = achou[0]
      } catch (e) {
        reg = null
      }
      if (!reg) {
        reg = new Record(app.findCollectionByNameOrId('post_formats'))
        reg.set('format_key', r[0])
      }
      reg.set('label', r[1])
      reg.set('platform', r[2])
      reg.set('placement', r[3])
      reg.set('media_kind', r[4])
      reg.set('aspect_ratio', r[5] || '')
      reg.set('width_px', r[6])
      reg.set('height_px', r[7])
      reg.set('min_items', r[8])
      reg.set('max_items', r[9])
      reg.set('max_duration_s', r[10])
      reg.set('max_file_mb', r[11])
      reg.set('file_types', r[12] || '')
      reg.set('text_limit', r[13])
      reg.set('safe_zone', r[14] || '')
      reg.set('notes', r[15] || '')
      reg.set('source', r[16] || '')
      reg.set('checked_at', agora)
      reg.set('active', true)
      reg.set('sort_order', i + 1)
      app.save(reg)
      nF++
    }

    // ── 4. semente dos links que já existem ────────────────────────
    // Só entra o que o Daniel deu. Link de afiliado NÃO se inventa: entra
    // quando ele mandar o link real.
    const L = [
      [
        'concierge-whatsapp',
        'Figaro Concierge — WhatsApp',
        'Figaro',
        'geral',
        'https://wa.me/393271793227',
        '',
        '',
        'todos',
        '',
        false,
        true,
        'Destino principal dos 3 canais PT/EN/IT. Não aceita UTM: o rastreio vai por ?text=CODIGO.',
        'Daniel, 23/11/2026',
      ],
      [
        'figaro-site',
        'Figaro XP — site',
        'Figaro',
        'geral',
        'https://figaroxp.com',
        '',
        '',
        'todos',
        '',
        false,
        true,
        'Página oficial institucional.',
        'Daniel, 08/12/2026',
      ],
      [
        'figaro-biz',
        'Figaro Biz',
        'Figaro',
        'geral',
        'https://biz.figaroxp.com',
        '',
        '',
        'todos',
        '',
        true,
        true,
        'Superfície B2B. Requer login.',
        'Daniel, 08/12/2026',
      ],
    ]

    let nL = 0
    for (let i = 0; i < L.length; i++) {
      const r = L[i]
      let reg = null
      try {
        const achou = app.findRecordsByFilter('link_targets', "link_key = '" + r[0] + "'", '', 1, 0)
        if (achou.length) reg = achou[0]
      } catch (e) {
        reg = null
      }
      if (!reg) {
        reg = new Record(app.findCollectionByNameOrId('link_targets'))
        reg.set('link_key', r[0])
      }
      reg.set('label', r[1])
      reg.set('kind', r[2])
      reg.set('scope', r[3])
      reg.set('url', r[4])
      reg.set('partner', r[5] || '')
      reg.set('experience_label', r[6] || '')
      reg.set('locale', r[7])
      reg.set('tracking_code', r[8] || '')
      reg.set('requires_login', r[9])
      reg.set('active', r[10])
      reg.set('notes', r[11] || '')
      reg.set('last_checked_at', agora)
      app.save(reg)
      nL++
    }

    console.log('[0115] formatos de publicacao: ' + nF + ' | links: ' + nL)
  },
  (app) => {},
)
