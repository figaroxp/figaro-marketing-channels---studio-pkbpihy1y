// 0077_media_direitos_e_formatos.js
//
// PEDIDO DO DANIEL (07/12/2026):
//   "precisamos ter espaço de imagens e vídeos, sejam em upload ou URL (aceitar
//    as duas versões para vídeos; para fotos sempre upload sem URL) com
//    informação sobre formato de imagens (enum com todos os formatos de
//    imagens e vídeos que as redes sociais aceitam hoje, mais os que o Core
//    aceita hoje). Veja como o Core faz isso hoje: [especificação completa]"
//
// Ele mandou a especificação canônica do Core — formulário de direitos, o que
// vai ao banco, como se divulga ao público e a biblioteca de superfícies. Isso
// é AUTORIDADE (mesmo padrão da especificação de Experiences & Offers), então
// o desenho segue o dele, não o meu.
//
// ─────────────────────────────────────────────────────────────────────
// O QUE MUDA EM `media` (0 registros — nada se perde)
// ─────────────────────────────────────────────────────────────────────
// 1. FOTO É UPLOAD, NUNCA URL. `url` sai (era obrigatório e aceitava link).
//    Entra `file` (upload) e `video_url` (só para vídeo). É regra dele:
//    "para fotos sempre upload sem URL". Por que faz sentido: foto por URL
//    escapa do controle de direitos — o arquivo pode sumir, mudar ou nunca
//    ter sido licenciado. Upload força o registro de licença junto.
// 2. `kind` = photo | video. `media_type` sai: duplicava `slot` (capa, corpo,
//    cta, avatar), que já diz o papel na peça.
// 3. DIREITOS, no vocabulário do Core (sete licenças, `license_type`):
//      figaro_commercial (própria) · licensed · press_kit · courtesy ·
//      CC_BY · CC_BY_SA · CC0
//    CC-BY-NC e CC-BY-ND são PROIBIDOS por política (Lei 9.610/98): a Figaro
//    comercializa experiências, então licença não-comercial não serve. Elas
//    não entram no enum — o que não está na lista não pode ser escolhido.
// 4. `rights_guaranteed` (declaração de responsabilidade) e `consent` no
//    sentido do Core: sem isso a publicação é bloqueada lá. Aqui é dado.
// 5. `sha256` para desduplicação (o Core reusa a mídia em vez de duplicar).
// 6. `surface` (relação) em vez de dimensões soltas: o gabarito técnico vive
//    em `image_surface_specs`, que eu semeio com as 25 superfícies do Core e
//    as redes sociais. Assim uma foto 800×600 não é aprovada para Story.
//
// ─────────────────────────────────────────────────────────────────────
// `image_surface_specs` — a biblioteca
// ─────────────────────────────────────────────────────────────────────
// É ESPELHO, não fonte de verdade: a tabela original é
// `public.image_surface_specs` no Core. Se o Core mudar, isso aqui precisa
// ser re-semeado. Está no Studio porque é aqui que a peça é conferida antes
// de publicar — sem o gabarito, "formato certo" é opinião.
//
// ─────────────────────────────────────────────────────────────────────
// `media_consents` — imagem de guest (LGPD/GDPR)
// ─────────────────────────────────────────────────────────────────────
// Consentimento com finalidade segregada, anonimato opcional e validade de
// 2 anos com expiração automática. A imagem de pessoa é um dos "nunca faço
// sozinho" do meu mandato; esta coleção é o que registra a autorização.

migrate(
  (app) => {
    const problemas = []

    const col = (nome) => {
      try {
        return app.findCollectionByNameOrId(nome)
      } catch (e) {
        problemas.push('colecao ' + nome + ' nao existe')
        return null
      }
    }
    const tem = (c, campo) => !!(c && c.fields.getByName(campo))

    // ═══════════════════════════════════════════════════════════════
    // 1. image_surface_specs — criar e semear
    // ═══════════════════════════════════════════════════════════════
    let specs = null
    try {
      specs = app.findCollectionByNameOrId('image_surface_specs')
    } catch (e) {
      specs = new Collection({
        name: 'image_surface_specs',
        type: 'base',
      })
      specs.fields.add(new TextField({ name: 'surface_key', required: true }))
      specs.fields.add(new TextField({ name: 'label', required: true }))
      specs.fields.add(
        new SelectField({
          name: 'context',
          maxSelect: 1,
          values: [
            'core',
            'instagram',
            'whatsapp',
            'tiktok',
            'youtube',
            'linkedin',
            'x',
            'facebook',
          ],
        }),
      )
      specs.fields.add(
        new SelectField({ name: 'media_kind', maxSelect: 1, values: ['image', 'video'] }),
      )
      specs.fields.add(new TextField({ name: 'aspect_desktop' }))
      specs.fields.add(new TextField({ name: 'aspect_mobile' }))
      specs.fields.add(new NumberField({ name: 'min_width_desktop', onlyInt: true }))
      specs.fields.add(new NumberField({ name: 'min_height_desktop', onlyInt: true }))
      specs.fields.add(new NumberField({ name: 'min_width_mobile', onlyInt: true }))
      specs.fields.add(new NumberField({ name: 'min_height_mobile', onlyInt: true }))
      specs.fields.add(
        new SelectField({
          name: 'fit',
          maxSelect: 1,
          values: ['cover', 'contain', 'crop_smart', 'embed'],
        }),
      )
      specs.fields.add(new TextField({ name: 'notes' }))
      specs.indexes = [
        'CREATE UNIQUE INDEX `idx_surface_key` ON `image_surface_specs` (`surface_key`)',
      ]
      // REGRAS depois dos campos: o PocketBase valida a regra contra os
      // campos no momento do save, e `owner` ainda não existia acima.
      specs.listRule = "@request.auth.id != ''"
      specs.viewRule = "@request.auth.id != ''"
      specs.createRule = "@request.auth.role = 'admin'"
      specs.updateRule = "@request.auth.role = 'admin'"
      specs.deleteRule = "@request.auth.role = 'admin'"
      app.save(specs)
    }

    if (specs) {
      // As 25 superfícies do Core + as redes que o Studio entrega.
      // Formato: [chave, rótulo, contexto, kind, aspecto, aspecto_mobile,
      //           largura, altura, largura_mob, altura_mob, ajuste]
      const SUPERFICIES = [
        [
          'home_banner_editorial',
          'Banner Home / Vitrine',
          'core',
          'image',
          '3:1',
          '16:10',
          1600,
          533,
          800,
          500,
          'crop_smart',
        ],
        [
          'home_banner_slim',
          'Slim Banner (faixas)',
          'core',
          'image',
          '10:1',
          '6:1',
          1600,
          160,
          750,
          125,
          'cover',
        ],
        [
          'city_banner',
          'Banner de Cidade',
          'core',
          'image',
          '21:9',
          '16:9',
          1600,
          685,
          900,
          506,
          'crop_smart',
        ],
        ['city_card', 'Card de Cidade', 'core', 'image', '4:3', '', 800, 600, 0, 0, 'cover'],
        [
          'city_campaign_art',
          'Arte de Campanha (Cidades)',
          'core',
          'image',
          '800:912',
          '',
          800,
          912,
          0,
          0,
          'contain',
        ],
        [
          'gossip_hero',
          'Gossip — Capa / Destaque',
          'core',
          'image',
          '16:10',
          '',
          1200,
          750,
          0,
          0,
          'cover',
        ],
        [
          'gossip_article_card',
          'Gossip — Card de Matéria',
          'core',
          'image',
          '4:3',
          '',
          800,
          600,
          0,
          0,
          'cover',
        ],
        [
          'gossip_video_embed',
          'Gossip — Vídeo / Embed',
          'core',
          'video',
          '16:9',
          '',
          1280,
          720,
          0,
          0,
          'embed',
        ],
        [
          'gossip_video_short',
          'Gossip — Short / Reel',
          'core',
          'video',
          '9:16',
          '',
          720,
          1280,
          0,
          0,
          'contain',
        ],
        [
          'gossip_cta_card',
          'Gossip — CTA no Artigo',
          'core',
          'image',
          '1:1',
          '16:9',
          400,
          400,
          640,
          360,
          'cover',
        ],
        [
          'experience_card_primary',
          'Experiência — Card Primário',
          'core',
          'image',
          '4:5',
          '4:5',
          1000,
          1250,
          800,
          1000,
          'cover',
        ],
        [
          'experience_card_secondary',
          'Experiência — Card Secundário',
          'core',
          'image',
          '4:3',
          '',
          800,
          600,
          0,
          0,
          'cover',
        ],
        [
          'poster_portrait',
          'Pôster Cultural (cinema, teatro, show)',
          'core',
          'image',
          '2:3',
          '',
          800,
          1200,
          0,
          0,
          'contain',
        ],
        [
          'experience_hero',
          'Experiência — Hero',
          'core',
          'image',
          '21:9',
          '4:5',
          1600,
          685,
          1080,
          1350,
          'crop_smart',
        ],
        [
          'experience_gallery_widescreen',
          'Experiência — Galeria',
          'core',
          'image',
          '16:9',
          '4:3',
          1600,
          900,
          0,
          0,
          'cover',
        ],
        [
          'offer_card',
          'Oferta — Card no Detalhe',
          'core',
          'image',
          '4:3',
          '',
          800,
          600,
          0,
          0,
          'cover',
        ],
        [
          'offer_thumb',
          'Thumbnail (carrinho / checkout)',
          'core',
          'image',
          '1:1',
          '',
          400,
          400,
          0,
          0,
          'cover',
        ],
        [
          'partner_card',
          'Partner — Card no Marketplace',
          'core',
          'image',
          '4:5',
          '1:1',
          600,
          750,
          600,
          600,
          'cover',
        ],
        [
          'partner_logo',
          'Partner — Logo oficial',
          'core',
          'image',
          '1:1',
          '',
          300,
          300,
          0,
          0,
          'contain',
        ],
        [
          'logo_negative_mono',
          'Partner — Logo fundo escuro',
          'core',
          'image',
          '1:1',
          '',
          300,
          300,
          0,
          0,
          'contain',
        ],
        [
          'partner_hero',
          'Partner — Capa panorâmica',
          'core',
          'image',
          '16:9',
          '',
          1600,
          900,
          0,
          0,
          'cover',
        ],
        [
          'bottega_product_card',
          'Bottega 15 — Card de Produto',
          'core',
          'image',
          '1:1',
          '',
          800,
          800,
          0,
          0,
          'contain',
        ],
        [
          'bottega_product_hero',
          'Bottega 15 — Foto de Detalhe',
          'core',
          'image',
          '1:1',
          '',
          1200,
          1200,
          0,
          0,
          'contain',
        ],
        [
          'vibe_card',
          'Vibe Discovery (Wallet)',
          'core',
          'image',
          '4:5',
          '',
          800,
          1000,
          0,
          0,
          'cover',
        ],
        [
          'wallet_voucher_hero',
          'Voucher na Wallet',
          'core',
          'video',
          '16:9',
          '',
          1200,
          675,
          0,
          0,
          'cover',
        ],

        // ── Redes que o Studio entrega ─────────────────────────────
        [
          'instagram_feed_portrait',
          'Instagram — Feed retrato',
          'instagram',
          'image',
          '4:5',
          '',
          1080,
          1350,
          0,
          0,
          'cover',
        ],
        [
          'instagram_feed_square',
          'Instagram — Feed quadrado',
          'instagram',
          'image',
          '1:1',
          '',
          1080,
          1080,
          0,
          0,
          'cover',
        ],
        [
          'instagram_carousel',
          'Instagram — Carrossel (slide)',
          'instagram',
          'image',
          '4:5',
          '',
          1080,
          1350,
          0,
          0,
          'cover',
        ],
        [
          'instagram_story',
          'Instagram — Story',
          'instagram',
          'image',
          '9:16',
          '',
          1080,
          1920,
          0,
          0,
          'cover',
        ],
        [
          'instagram_reels',
          'Instagram — Reels',
          'instagram',
          'video',
          '9:16',
          '',
          1080,
          1920,
          0,
          0,
          'cover',
        ],
        [
          'instagram_profile',
          'Instagram — Foto de perfil',
          'instagram',
          'image',
          '1:1',
          '',
          320,
          320,
          0,
          0,
          'cover',
        ],
        [
          'tiktok_video',
          'TikTok — Vídeo',
          'tiktok',
          'video',
          '9:16',
          '',
          1080,
          1920,
          0,
          0,
          'cover',
        ],
        ['tiktok_cover', 'TikTok — Capa', 'tiktok', 'image', '9:16', '', 1080, 1920, 0, 0, 'cover'],
        [
          'youtube_thumb',
          'YouTube — Thumbnail',
          'youtube',
          'image',
          '16:9',
          '',
          1280,
          720,
          0,
          0,
          'cover',
        ],
        [
          'youtube_video',
          'YouTube — Vídeo',
          'youtube',
          'video',
          '16:9',
          '',
          1920,
          1080,
          0,
          0,
          'cover',
        ],
        [
          'youtube_short',
          'YouTube — Short',
          'youtube',
          'video',
          '9:16',
          '',
          1080,
          1920,
          0,
          0,
          'cover',
        ],
        [
          'whatsapp_image',
          'WhatsApp — Imagem no canal',
          'whatsapp',
          'image',
          '1:1',
          '',
          1080,
          1080,
          0,
          0,
          'cover',
        ],
        [
          'whatsapp_status',
          'WhatsApp — Status',
          'whatsapp',
          'image',
          '9:16',
          '',
          1080,
          1920,
          0,
          0,
          'cover',
        ],
        [
          'whatsapp_video',
          'WhatsApp — Vídeo no canal',
          'whatsapp',
          'video',
          '16:9',
          '',
          1280,
          720,
          0,
          0,
          'cover',
        ],
        [
          'linkedin_post',
          'LinkedIn — Post',
          'linkedin',
          'image',
          '1.91:1',
          '',
          1200,
          627,
          0,
          0,
          'cover',
        ],
        ['x_post', 'X — Post', 'x', 'image', '16:9', '', 1600, 900, 0, 0, 'cover'],
        [
          'facebook_post',
          'Facebook — Post',
          'facebook',
          'image',
          '1.91:1',
          '',
          1200,
          630,
          0,
          0,
          'cover',
        ],
      ]

      let criadas = 0
      for (const s of SUPERFICIES) {
        let existentes = []
        try {
          existentes = app.findRecordsByFilter(
            'image_surface_specs',
            "surface_key = '" + s[0] + "'",
            '',
            1,
            0,
          )
        } catch (e) {
          existentes = []
        }
        if (existentes.length > 0) continue

        const r = new Record(specs)
        r.set('surface_key', s[0])
        r.set('label', s[1])
        r.set('context', s[2])
        r.set('media_kind', s[3])
        r.set('aspect_desktop', s[4])
        r.set('aspect_mobile', s[5])
        r.set('min_width_desktop', s[6])
        r.set('min_height_desktop', s[7])
        r.set('min_width_mobile', s[8])
        r.set('min_height_mobile', s[9])
        r.set('fit', s[10])
        app.save(r)
        criadas++
      }

      // recontagem: seed que "aplica" sem gravar é o erro clássico da 0015
      let total = 0
      try {
        total = app.findRecordsByFilter('image_surface_specs', '', '', 500, 0).length
      } catch (e) {
        problemas.push('image_surface_specs ilegivel: ' + e)
      }
      if (total < SUPERFICIES.length) {
        problemas.push(
          'image_surface_specs tem ' +
            total +
            ' de ' +
            SUPERFICIES.length +
            ' (criei ' +
            criadas +
            ' agora)',
        )
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // 2. media — reestruturar
    // ═══════════════════════════════════════════════════════════════
    const media = col('media')
    if (media) {
      const specsId = (() => {
        try {
          return app.findCollectionByNameOrId('image_surface_specs').id
        } catch (e) {
          problemas.push('nao resolvi image_surface_specs')
          return ''
        }
      })()

      // `url` obrigatória sai: foto é upload, vídeo pode ser link no campo
      // próprio. `media_type` sai: duplicava `slot`.
      if (tem(media, 'url')) media.fields.removeByName('url')
      if (tem(media, 'media_type')) media.fields.removeByName('media_type')
      if (tem(media, 'license')) media.fields.removeByName('license')
      if (tem(media, 'hash')) media.fields.removeByName('hash')

      // ── arquivo ────────────────────────────────────────────────
      if (!tem(media, 'file')) {
        media.fields.add(
          new FileField({
            name: 'file',
            maxSelect: 1,
            maxSize: 52428800, // 50 MB — vídeo de Reels cabe
            mimeTypes: [
              'image/jpeg',
              'image/png',
              'image/webp',
              'image/gif',
              'image/avif',
              'image/heic',
              'image/tiff',
              'video/mp4',
              'video/quicktime',
              'video/webm',
              'video/x-msvideo',
              'video/x-matroska',
            ],
          }),
        )
      }

      if (!tem(media, 'kind')) {
        media.fields.add(
          new SelectField({ name: 'kind', maxSelect: 1, values: ['photo', 'video'] }),
        )
      }

      // vídeo por URL é aceito; foto não tem este campo por decisão
      if (!tem(media, 'video_url')) media.fields.add(new URLField({ name: 'video_url' }))

      // ── formato ────────────────────────────────────────────────
      // Um enum só, com o que as redes aceitam hoje + o que o Core aceita.
      // Image: JPG PNG WebP GIF AVIF HEIC TIFF BMP
      // Vídeo: MP4 MOV WebM AVI MKV MPEG WMV FLV 3GP
      if (!tem(media, 'format')) {
        media.fields.add(
          new SelectField({
            name: 'format',
            maxSelect: 1,
            values: [
              'JPG',
              'PNG',
              'WebP',
              'GIF',
              'AVIF',
              'HEIC',
              'TIFF',
              'BMP',
              'MP4',
              'MOV',
              'WebM',
              'AVI',
              'MKV',
              'MPEG',
              'WMV',
              'FLV',
              '3GP',
            ],
          }),
        )
      }

      // ── gabarito técnico ───────────────────────────────────────
      if (!tem(media, 'surface') && specsId) {
        media.fields.add(
          new RelationField({
            name: 'surface',
            collectionId: specsId,
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
      }
      if (!tem(media, 'aspect_ratio')) media.fields.add(new TextField({ name: 'aspect_ratio' }))
      if (!tem(media, 'fit')) {
        media.fields.add(
          new SelectField({
            name: 'fit',
            maxSelect: 1,
            values: ['cover', 'contain', 'crop_smart', 'embed'],
          }),
        )
      }

      // ── direitos (vocabulário do Core) ─────────────────────────
      if (!tem(media, 'license_type')) {
        media.fields.add(
          new SelectField({
            name: 'license_type',
            maxSelect: 1,
            required: true,
            values: [
              'figaro_commercial',
              'licensed',
              'press_kit',
              'courtesy',
              'CC_BY',
              'CC_BY_SA',
              'CC0',
            ],
          }),
        )
      }
      if (!tem(media, 'rights_guaranteed')) {
        media.fields.add(new BoolField({ name: 'rights_guaranteed' }))
      }
      if (!tem(media, 'sha256')) media.fields.add(new TextField({ name: 'sha256' }))

      media.indexes = (media.indexes || []).concat([
        'CREATE INDEX `idx_media_sha256` ON `media` (`sha256`)',
        'CREATE INDEX `idx_media_kind` ON `media` (`kind`)',
      ])
      app.save(media)
    }

    // ═══════════════════════════════════════════════════════════════
    // 3. media_consents — imagem de guest
    // ═══════════════════════════════════════════════════════════════
    let consents = null
    try {
      consents = app.findCollectionByNameOrId('media_consents')
    } catch (e) {
      consents = new Collection({
        name: 'media_consents',
        type: 'base',
      })
      consents.fields.add(new TextField({ name: 'guest_name' }))
      consents.fields.add(new TextField({ name: 'guest_email' }))
      consents.fields.add(
        new SelectField({
          name: 'purpose',
          maxSelect: 3,
          values: ['site', 'redes sociais', 'marketing'],
        }),
      )
      consents.fields.add(new BoolField({ name: 'anonymous' }))
      consents.fields.add(new DateField({ name: 'consent_granted_at' }))
      consents.fields.add(new DateField({ name: 'consent_expires_at' }))
      consents.fields.add(new DateField({ name: 'revoked_at' }))
      consents.fields.add(new TextField({ name: 'notes' }))
      const mediaId = (() => {
        try {
          return app.findCollectionByNameOrId('media').id
        } catch (e) {
          return ''
        }
      })()
      if (mediaId) {
        consents.fields.add(
          new RelationField({
            name: 'media',
            collectionId: mediaId,
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
      }
      consents.fields.add(
        new RelationField({
          name: 'owner',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
      // REGRAS depois dos campos (a regra cita `owner`, que precisa existir).
      consents.listRule = "@request.auth.id != ''"
      consents.viewRule = "@request.auth.id != ''"
      consents.createRule = "@request.auth.id != ''"
      consents.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
      consents.deleteRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
      app.save(consents)
    }

    // ═══════════════════════════════════════════════════════════════
    // VERIFICAÇÃO
    // ═══════════════════════════════════════════════════════════════
    const m2 = col('media')
    if (m2) {
      const exigidos = [
        'file',
        'kind',
        'video_url',
        'format',
        'surface',
        'aspect_ratio',
        'fit',
        'license_type',
        'rights_guaranteed',
        'sha256',
        'photographer',
        'license_ref',
        'source_url',
        'credit',
        'slot',
        'ai_generated',
        'ai_tool',
        'alt',
        'caption',
        'width',
        'height',
      ]
      for (const nome of exigidos) {
        if (!m2.fields.getByName(nome)) problemas.push('media.' + nome + ' nao existe')
      }
      for (const proibido of ['url', 'media_type', 'license', 'hash']) {
        if (m2.fields.getByName(proibido)) {
          problemas.push('media.' + proibido + ' devia ter saido')
        }
      }

      // licença: os 7 do Core, e NENHUMA NC/ND
      const lic = m2.fields.getByName('license_type')
      if (lic) {
        const v = lic.values || []
        if (v.length !== 7) problemas.push('license_type tem ' + v.length + ' valores (esperava 7)')
        for (const mau of ['CC_BY_NC', 'CC_BY_ND', 'CC_BY_NC_SA']) {
          if (v.indexOf(mau) >= 0) problemas.push('license_type aceita ' + mau + ' (proibido)')
        }
      }
    }

    const c2 = col('media_consents')
    if (c2) {
      for (const nome of ['media', 'purpose', 'consent_expires_at', 'anonymous']) {
        if (!c2.fields.getByName(nome)) problemas.push('media_consents.' + nome + ' nao existe')
      }
    }

    // as outras coleções não foram tocadas
    const intocadas = { publications: 3, content_pieces: 7, offers: 16, channels: 4, glossary: 42 }
    for (const nome in intocadas) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
        continue
      }
      if (n !== intocadas[nome])
        problemas.push(nome + ' tem ' + n + ', esperava ' + intocadas[nome])
    }

    if (problemas.length) {
      throw new Error('[0077] ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
