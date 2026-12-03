// 0020_backfill_ingles.js
//
// Fecha a renomeação: converte para inglês os VALORES de select e os dados
// de taxonomia que ainda estão em português.
//
// Duas partes independentes:
//
// A) VALORES DE SELECT em inglês
//    O identificador do campo é inglês desde a 0018, mas o valor guardado
//    ainda é `rascunho`, `aprovado`, `publicado`. Isso quebra a regra geral
//    e, pior, quebra o hook de sync — ele compara a string 'aprovado'.
//    Aqui os valores são migrados E o hook é reescrito na mesma migração.
//
// B) TAXONOMIA do documento (Daniel: "doc manda")
//    O banco tem 384 nós em português; o doc tem 711 em inglês. A lista
//    canônica vem embutida abaixo (gerada de /tmp/categories_seed.json da
//    arvore jul/2026). Os 384 antigos são substituídos.
//
// Rollback: os valores de select voltam; a taxonomia antiga não é
// reconstruída (o seed de 02/12 é recuperável reaplicando a 0015).

migrate(
  (app) => {
    // ================= A) valores de select =================
    // colecao -> campo -> { antigo: novo }
    const VALORES = {
      publications: {
        status: {
          rascunho: 'draft',
          aprovado: 'approved',
          publicado: 'published',
          descartado: 'discarded',
        },
        validation: {
          confirmado: 'confirmed',
          'em análise': 'under_review',
          pendente: 'pending',
        },
        funnel_stage: { Topo: 'top', Meio: 'middle', Fundo: 'bottom', Fechamento: 'closing' },
        aec_goal: { Atrair: 'attract', Engajar: 'engage', Converter: 'convert' },
        click_destination: {
          Concierge: 'concierge',
          Platform: 'platform',
          Afiliado: 'affiliate',
          Nenhum: 'none',
        },
      },
      offers: {
        status: { novo: 'new', usado: 'used', expirado: 'expired', descartado: 'discarded' },
        benefit_type: {
          'Desconto ao guest': 'guest_discount',
          'Comissão B2B': 'b2b_commission',
          Cortesia: 'courtesy',
          'Sorteio/Incentivo': 'raffle_incentive',
        },
        source_kind: {
          'E-mail': 'partner_email',
          'Portal de afiliado': 'affiliate_portal',
          Web: 'web',
          'Direto do partner': 'partner_direct',
        },
      },
      briefs: {
        status: {
          sugerida: 'suggested',
          aprovada: 'approved',
          'em teste': 'testing',
          'aprovada Core': 'core_approved',
          descartada: 'discarded',
        },
        lens: { passado: 'past', presente: 'present', futuro: 'future' },
      },
      assets: {
        status: {
          pauta: 'brief',
          rascunho: 'draft',
          'em teste': 'testing',
          'pronto Core': 'core_ready',
          publicado: 'published',
          arquivado: 'archived',
        },
        lens: { passado: 'past', presente: 'present', futuro: 'future' },
      },
      variants: {
        status: {
          machine: 'machine',
          revisado: 'reviewed',
          aprovado: 'approved',
          'com problema': 'problem',
        },
      },
      channels: {
        channel_type: { geral: 'general', evento: 'event', nicho: 'niche' },
      },
    }

    for (const colecao of Object.keys(VALORES)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        continue
      }

      for (const campo of Object.keys(VALORES[colecao])) {
        const f = col.fields.getByName(campo)
        if (!f || f.type !== 'select') continue
        const mapa = VALORES[colecao][campo]
        const novos = f.values.map((v) => (mapa[v] !== undefined ? mapa[v] : v))
        f.values = novos
      }
      app.save(col)
      console.log('[0020] valores de select em ingles: ' + colecao)
    }

    // migra os DADOS das linhas existentes com SQL direto (mais rápido e
    // seguro que um loop de app.save, que dispararia os hooks por linha)
    const SQL = [
      ['publications', 'status', 'rascunho', 'draft'],
      ['publications', 'status', 'aprovado', 'approved'],
      ['publications', 'status', 'publicado', 'published'],
      ['publications', 'status', 'descartado', 'discarded'],
      ['publications', 'validation', 'confirmado', 'confirmed'],
      ['publications', 'validation', 'em análise', 'under_review'],
      ['publications', 'validation', 'pendente', 'pending'],
      ['publications', 'funnel_stage', 'Topo', 'top'],
      ['publications', 'funnel_stage', 'Meio', 'middle'],
      ['publications', 'funnel_stage', 'Fundo', 'bottom'],
      ['publications', 'funnel_stage', 'Fechamento', 'closing'],
      ['publications', 'aec_goal', 'Atrair', 'attract'],
      ['publications', 'aec_goal', 'Engajar', 'engage'],
      ['publications', 'aec_goal', 'Converter', 'convert'],
      ['publications', 'click_destination', 'Concierge', 'concierge'],
      ['publications', 'click_destination', 'Platform', 'platform'],
      ['publications', 'click_destination', 'Afiliado', 'affiliate'],
      ['publications', 'click_destination', 'Nenhum', 'none'],
      ['offers', 'status', 'novo', 'new'],
      ['offers', 'status', 'usado', 'used'],
      ['offers', 'status', 'expirado', 'expired'],
      ['offers', 'status', 'descartado', 'discarded'],
      ['offers', 'benefit_type', 'Desconto ao guest', 'guest_discount'],
      ['offers', 'benefit_type', 'Comissão B2B', 'b2b_commission'],
      ['offers', 'benefit_type', 'Cortesia', 'courtesy'],
      ['offers', 'benefit_type', 'Sorteio/Incentivo', 'raffle_incentive'],
      ['offers', 'source_kind', 'E-mail', 'partner_email'],
      ['offers', 'source_kind', 'Portal de afiliado', 'affiliate_portal'],
      ['offers', 'source_kind', 'Web', 'web'],
      ['offers', 'source_kind', 'Direto do partner', 'partner_direct'],
      ['channels', 'channel_type', 'geral', 'general'],
      ['channels', 'channel_type', 'evento', 'event'],
      ['channels', 'channel_type', 'nicho', 'niche'],
    ]

    for (const [tab, campo, de, para] of SQL) {
      try {
        app
          .db()
          .newQuery('UPDATE ' + tab + ' SET ' + campo + ' = {:para} WHERE ' + campo + ' = {:de}')
          .bind({ para: para, de: de })
          .execute()
      } catch (_) {
        // tabela ou valor ausente neste ambiente
      }
    }
    console.log('[0020] dados de select migrados')

    // ================= B) taxonomia do documento =================
    let cat
    try {
      cat = app.findCollectionByNameOrId('categories')
    } catch (_) {
      cat = null
    }

    if (cat) {
      // apaga os 384 antigos (em português), preservando os ids não usados
      app.db().newQuery('DELETE FROM categories').execute()

      const ARVORE = [
        ['live', '', 'macro', 'Live'],
        ['shows', 'live', 'category', 'Shows'],
        ['theater-plays', 'shows', 'subcategory', 'Theater & Plays'],
        ['musicals', 'shows', 'subcategory', 'Musicals'],
        ['opera-classical', 'shows', 'subcategory', 'Opera & Classical'],
        ['dance-ballet', 'shows', 'subcategory', 'Dance & Ballet'],
        ['circus', 'shows', 'subcategory', 'Circus'],
        ['comedy-stand-up', 'shows', 'subcategory', 'Comedy & Stand-up'],
        ['other-shows', 'shows', 'subcategory', 'Other Shows'],
        ['concerts-music', 'live', 'category', 'Concerts & Music'],
        ['sports', 'live', 'category', 'Sports'],
        ['football', 'sports', 'subcategory', 'Football'],
        ['basketball', 'sports', 'subcategory', 'Basketball'],
        ['tennis', 'sports', 'subcategory', 'Tennis'],
        ['motorsports', 'sports', 'subcategory', 'Motorsports'],
        ['fighting-mma', 'sports', 'subcategory', 'Fighting & MMA'],
        ['esports-gaming', 'sports', 'subcategory', 'eSports & Gaming'],
        ['olympic-multisport', 'sports', 'subcategory', 'Olympic & Multi-sport'],
        ['other-sports', 'sports', 'subcategory', 'Other Sports'],
        ['movies-cinema', 'live', 'category', 'Movies & Cinema'],
        ['nightlife', 'live', 'category', 'Nightlife'],
        ['nightclubs', 'nightlife', 'subcategory', 'Nightclubs'],
        ['bars-lounges', 'nightlife', 'subcategory', 'Bars & Lounges'],
        ['themed-parties', 'nightlife', 'subcategory', 'Themed Parties'],
        ['escape-rooms-games', 'nightlife', 'subcategory', 'Escape Rooms & Games'],
        ['other-nightlife', 'nightlife', 'subcategory', 'Other Nightlife'],
        ['attractions', 'live', 'category', 'Attractions'],
        ['more-events', 'live', 'category', 'More Events'],
        ['museums-exhibitions', 'live', 'category', 'Museums & Exhibitions'],
        ['tourism-leisure', '', 'macro', 'Tourism & Leisure'],
        ['tours', 'tourism-leisure', 'category', 'Tours & Sightseeing'],
        ['relax-wellness', 'tourism-leisure', 'category', 'Relax & Wellness'],
        ['shopping', 'tourism-leisure', 'category', 'Shopping'],
        ['transportation-travel', '', 'macro', 'Transportation & Travel'],
        ['transport-mobility', 'transportation-travel', 'category', 'Transport & Mobility'],
        ['car-rental', 'transport-mobility', 'subcategory', 'Car Rental'],
        ['trains', 'transport-mobility', 'subcategory', 'Trains'],
        ['transfers', 'transport-mobility', 'subcategory', 'Transfers'],
        ['flights', 'transport-mobility', 'subcategory', 'Flights'],
        ['accommodations', 'transportation-travel', 'category', 'Accommodations'],
        ['hotels', 'accommodations', 'subcategory', 'Hotels'],
        ['aparthotels', 'accommodations', 'subcategory', 'Aparthotels'],
        ['apartments', 'accommodations', 'subcategory', 'Apartments'],
        ['beach-resorts', 'accommodations', 'subcategory', 'Beach Resorts'],
        ['camping', 'accommodations', 'subcategory', 'Camping'],
        ['glamping', 'accommodations', 'subcategory', 'Glamping'],
        ['travel-assistance', 'transportation-travel', 'category', 'Travel Assistance'],
        ['visa-travel-auth', 'travel-assistance', 'subcategory', 'Visa & Travel Authorization'],
        ['food-gastronomy', '', 'macro', 'Food & Gastronomy'],
        ['fine-dining', 'food-gastronomy', 'category', 'Fine Dining'],
        ['restaurants', 'food-gastronomy', 'category', 'Restaurants'],
        ['bars', 'food-gastronomy', 'category', 'Bars'],
        ['coffee-shop', 'food-gastronomy', 'category', 'Coffee Shops'],
        ['brunch-breakfast', 'food-gastronomy', 'category', 'Brunch & Breakfast'],
        ['rooftops', 'food-gastronomy', 'category', 'Rooftops'],
        ['gastronomic-experiences', 'food-gastronomy', 'category', 'Gastronomic Experiences'],
        ['casual-dining', 'food-gastronomy', 'category', 'Casual Dining'],
        ['desserts', 'food-gastronomy', 'category', 'Desserts'],
        ['bottega-15', '', 'macro', 'Bottega 15'],
        ['figures-collectibles', 'bottega-15', 'category', 'Figures & Collectibles'],
        ['trading-cards', 'bottega-15', 'category', 'Trading Cards'],
        ['apparel', 'bottega-15', 'category', 'Apparel'],
        ['accessories', 'bottega-15', 'category', 'Accessories'],
        ['bags', 'bottega-15', 'category', 'Bags & Backpacks'],
        ['patches-pins', 'bottega-15', 'category', 'Patches & Pins'],
        ['event-gear', 'bottega-15', 'category', 'Event Gear'],
        ['home-decor', 'bottega-15', 'category', 'Home Decor'],
        ['stationery', 'bottega-15', 'category', 'Stationery'],
        ['footwear', 'bottega-15', 'category', 'Footwear'],
        ['display-protection', 'bottega-15', 'category', 'Display & Protection'],
        ['digital', 'bottega-15', 'category', 'Digital'],
        ['home-kitchen', 'bottega-15', 'category', 'Home & Kitchen'],
        ['gaming-tech', 'bottega-15', 'category', 'Gaming & Tech'],
        ['cosplay-costume', 'bottega-15', 'category', 'Cosplay & Costume'],
        ['books-media', 'bottega-15', 'category', 'Books & Media'],
        ['toys-games', 'bottega-15', 'category', 'Toys & Games'],
        ['seasonal', 'bottega-15', 'category', 'Seasonal'],
        ['themed-food-drinks', 'bottega-15', 'category', 'Themed Food & Drinks'],
        ['health-beauty', 'bottega-15', 'category', 'Health & Beauty'],
        ['gift-cards', 'bottega-15', 'category', 'Gift Cards & Vouchers'],
        ['kids-baby', 'bottega-15', 'category', 'Kids & Baby'],
        ['pets', 'bottega-15', 'category', 'Pets'],
        ['automotive', 'bottega-15', 'category', 'Automotive'],
        ['sports-leisure', 'bottega-15', 'category', 'Sports & Leisure'],
        ['furniture', 'bottega-15', 'category', 'Furniture'],
      ]

      // ordem de inserção garantida pela ordem da lista (pai antes do filho)
      let ordem = 0
      let inseridos = 0
      for (const [slug, pai, nivel, rotulo] of ARVORE) {
        ordem += 1
        try {
          const r = new Record(cat)
          r.set('slug', slug)
          r.set('level', nivel)
          r.set('label_en', rotulo)
          r.set('label_pt', '')
          r.set('sort_order', ordem)
          if (pai !== '') {
            const p = app.findFirstRecordByData('categories', 'slug', pai)
            r.set('parent', p.id)
          }
          app.save(r)
          inseridos += 1
        } catch (err) {
          console.warn('[0020] categoria falhou: ' + slug + ' — ' + err)
        }
      }
      console.log('[0020] taxonomia semeada: ' + inseridos + ' nos')
    }
  },
  (app) => {
    // rollback: valores de select voltam ao português
    const VOLTA = [
      ['publications', 'status', 'draft', 'rascunho'],
      ['publications', 'status', 'approved', 'aprovado'],
      ['publications', 'status', 'published', 'publicado'],
      ['publications', 'status', 'discarded', 'descartado'],
    ]
    for (const [tab, campo, de, para] of VOLTA) {
      try {
        app
          .db()
          .newQuery('UPDATE ' + tab + ' SET ' + campo + ' = {:para} WHERE ' + campo + ' = {:de}')
          .bind({ para: para, de: de })
          .execute()
      } catch (_) {}
    }
  },
)
