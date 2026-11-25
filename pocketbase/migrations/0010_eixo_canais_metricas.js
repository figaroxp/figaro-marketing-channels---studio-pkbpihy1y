// Migração 0010 — eixo de identidade dos canais, vínculos com canal, métricas
// e ajustes do estúdio. Só ACRESCENTA: nenhum campo, valor de select ou
// registro existente é apagado ou reescrito.
migrate(
  (app) => {
    const usersId = '_pb_users_auth_'
    const canaisId = app.findCollectionByNameOrId('canais').id
    const artigosId = app.findCollectionByNameOrId('artigos').id
    const materiaisId = app.findCollectionByNameOrId('materiais').id

    // ---------------------------------------------------------------
    // 1) CANAIS — campos novos + backfill + índice único + required.
    //    Ordem importa: campos → backfill → índice → required.
    // ---------------------------------------------------------------
    const canais = app.findCollectionByNameOrId('canais')

    // 1a. `nome` deixa de ser obrigatório (campo e opções continuam iguais).
    const nome = canais.fields.getByName('nome')
    nome.required = false

    // 1b. Campos novos.
    canais.fields.add(
      new SelectField({
        name: 'plataforma',
        maxSelect: 1,
        values: [
          'WhatsApp',
          'Instagram',
          'Facebook',
          'X',
          'TikTok',
          'LinkedIn',
          'Newsletter',
          'DEM',
          'Blog/Site',
        ],
      }),
    )
    canais.fields.add(
      new SelectField({
        name: 'linha_editorial',
        maxSelect: 1,
        values: ['Figaro XP', 'MEDNESP 2027', 'Gossip', 'Bottega 15'],
      }),
    )
    canais.fields.add(new TextField({ name: 'handle' }))
    canais.fields.add(new URLField({ name: 'url' }))

    // 1c. `idioma` ganha fr e de (mantendo pt-BR, en, it, es).
    canais.fields.getByName('idioma').values = ['pt-BR', 'en', 'it', 'es', 'fr', 'de']

    app.save(canais)

    // 1d. Backfill dos 4 registros, pelos ids informados.
    const backfill = [
      {
        id: 'e9xqpo7zhqh26dv',
        plataforma: 'WhatsApp',
        linha_editorial: 'Figaro XP',
        idioma: 'pt-BR',
      },
      { id: 'vxbhtsljcthjj3o', plataforma: 'WhatsApp', linha_editorial: 'Figaro XP', idioma: 'en' },
      { id: '54j0dzya8kszsqb', plataforma: 'WhatsApp', linha_editorial: 'Figaro XP', idioma: 'it' },
      {
        id: 'aedcwb6ixopmqs3',
        plataforma: 'WhatsApp',
        linha_editorial: 'MEDNESP 2027',
        idioma: 'pt-BR',
      },
    ]
    for (const b of backfill) {
      const r = app.findRecordById('canais', b.id)
      r.set('plataforma', b.plataforma)
      r.set('linha_editorial', b.linha_editorial)
      r.set('idioma', b.idioma)
      app.save(r)
    }

    // 1e. Só depois do backfill: índice único (plataforma, linha_editorial, idioma).
    const canais2 = app.findCollectionByNameOrId('canais')
    canais2.addIndex('idx_canais_eixo', true, 'plataforma, linha_editorial, idioma', '')
    app.save(canais2)

    // 1f. Por fim, os três viram obrigatórios.
    const canais3 = app.findCollectionByNameOrId('canais')
    canais3.fields.getByName('plataforma').required = true
    canais3.fields.getByName('linha_editorial').required = true
    canais3.fields.getByName('idioma').required = true
    app.save(canais3)

    // ---------------------------------------------------------------
    // 2) Vínculos com canal.
    // ---------------------------------------------------------------
    const pautas = app.findCollectionByNameOrId('pautas')
    pautas.fields.add(
      new RelationField({
        name: 'canais',
        collectionId: canaisId,
        maxSelect: 20,
      }),
    )
    app.save(pautas)

    const artigos = app.findCollectionByNameOrId('artigos')
    artigos.fields.add(
      new RelationField({
        name: 'canais',
        collectionId: canaisId,
        maxSelect: 20,
      }),
    )
    app.save(artigos)

    const midias = app.findCollectionByNameOrId('midias')
    midias.fields.add(
      new RelationField({
        name: 'canal',
        collectionId: canaisId,
        maxSelect: 1,
      }),
    )
    app.save(midias)

    // ---------------------------------------------------------------
    // 3) MATERIAIS — data de publicação, números, aprovação;
    //    `pilar` vira TEXT (valores atuais preservados, sem backfill de
    //    pilar_gossip).
    // ---------------------------------------------------------------
    const materiais = app.findCollectionByNameOrId('materiais')
    materiais.fields.add(new DateField({ name: 'publicado_em' }))
    materiais.fields.add(new NumberField({ name: 'visualizacoes' }))
    materiais.fields.add(new NumberField({ name: 'reacoes' }))
    materiais.fields.add(new NumberField({ name: 'cliques' }))
    materiais.fields.add(new NumberField({ name: 'conversas_geradas' }))
    materiais.fields.add(new TextField({ name: 'aprovado_por' }))
    materiais.fields.add(new DateField({ name: 'aprovado_em' }))
    app.save(materiais)

    // Conversão de pilar: select → text. O PocketBase não muda o tipo de um
    // campo existente, então criamos "pilar_txt", copiamos os valores com SQL
    // e renomeamos a coluna no lugar do select. Os valores atuais são só
    // movidos — nada é reescrito.
    app.db().newQuery('ALTER TABLE materiais ADD COLUMN pilar_txt TEXT').execute()
    app.db().newQuery('UPDATE materiais SET pilar_txt = pilar WHERE pilar IS NOT NULL').execute()
    app.db().newQuery('ALTER TABLE materiais DROP COLUMN pilar').execute()
    app.db().newQuery('ALTER TABLE materiais RENAME COLUMN pilar_txt TO pilar').execute()

    const materiais2 = app.findCollectionByNameOrId('materiais')
    materiais2.fields.removeByName('pilar')
    materiais2.fields.add(new TextField({ name: 'pilar' }))
    app.save(materiais2)

    // ---------------------------------------------------------------
    // 4) GLOSSARIO — novo tipo "pilar".
    // ---------------------------------------------------------------
    const glossario = app.findCollectionByNameOrId('glossario')
    glossario.fields.getByName('tipo').values = [
      'não-traduzir',
      'canônico',
      'proibido',
      'título oficial',
      'pilar',
    ]
    app.save(glossario)

    // ---------------------------------------------------------------
    // 5) ARTIGOS — blocos, CTA e índice de slug (0 registros hoje).
    // ---------------------------------------------------------------
    artigos.fields.add(new JSONField({ name: 'corpo_blocos', maxSize: 2000000 }))
    artigos.fields.add(new TextField({ name: 'cta_tipo' }))
    artigos.fields.add(new TextField({ name: 'cta_chave' }))
    artigos.fields.add(new URLField({ name: 'cta_destino' }))
    artigos.addIndex('idx_artigos_slug_proposto', true, 'slug_proposto', '')
    app.save(artigos)

    // ---------------------------------------------------------------
    // 6) TRADUCOES — blocos, publicação e unicidade (0 registros hoje).
    // ---------------------------------------------------------------
    const traducoes = app.findCollectionByNameOrId('traducoes')
    traducoes.fields.add(new JSONField({ name: 'corpo_blocos', maxSize: 2000000 }))
    traducoes.fields.add(new DateField({ name: 'publicado_em' }))
    traducoes.addIndex('idx_traducoes_artigo_locale', true, 'artigo, locale', '')
    app.save(traducoes)

    // ---------------------------------------------------------------
    // 7) PRONTIDAO_CORE — carimbo de execução.
    // ---------------------------------------------------------------
    const prontidao = app.findCollectionByNameOrId('prontidao_core')
    prontidao.fields.add(new DateField({ name: 'executado_em' }))
    app.save(prontidao)

    // ---------------------------------------------------------------
    // 8) AUDITORIA_SEO — índice único (artigo, locale, rodada).
    // ---------------------------------------------------------------
    const auditoria = app.findCollectionByNameOrId('auditoria_seo')
    auditoria.addIndex('idx_auditoria_seo_rodada', true, 'artigo, locale, rodada', '')
    app.save(auditoria)

    // ---------------------------------------------------------------
    // 9) MÍDIAS — impressão digital e peça curta.
    // ---------------------------------------------------------------
    midias.fields.add(new TextField({ name: 'hash_sha256' }))
    midias.fields.add(
      new RelationField({
        name: 'material',
        collectionId: materiaisId,
        maxSelect: 1,
      }),
    )
    app.save(midias)

    // ---------------------------------------------------------------
    // 10) Coleção nova `metricas` (list/view públicos, escrita autenticada,
    //     SEM regra de dono nesta rodada — o hook de autoria não enumera
    //     metricas e não foi alterado).
    // ---------------------------------------------------------------
    const metricas = new Collection({
      name: 'metricas',
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'material',
          type: 'relation',
          required: true,
          collectionId: materiaisId,
          maxSelect: 1,
        },
        { name: 'data', type: 'date', required: true },
        { name: 'visualizacoes', type: 'number' },
        { name: 'reacoes', type: 'number' },
        { name: 'cliques', type: 'number' },
        { name: 'conversas_geradas', type: 'number' },
        { name: 'observacoes', type: 'text' },
        { name: 'responsavel', type: 'relation', collectionId: usersId, maxSelect: 1 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_metricas_material_data ON metricas (material, data)'],
    })
    app.save(metricas)
  },
  (app) => {
    // down: desfaz na ordem inversa, sem tocar em registros que existiam antes.
    try {
      const metricas = app.findCollectionByNameOrId('metricas')
      app.delete(metricas)
    } catch (_) {}

    try {
      const midias = app.findCollectionByNameOrId('midias')
      midias.fields.removeByName('material')
      midias.fields.removeByName('hash_sha256')
      midias.fields.removeByName('canal')
      app.save(midias)
    } catch (_) {}

    try {
      const auditoria = app.findCollectionByNameOrId('auditoria_seo')
      auditoria.removeIndex('idx_auditoria_seo_rodada')
      app.save(auditoria)
    } catch (_) {}

    try {
      const prontidao = app.findCollectionByNameOrId('prontidao_core')
      prontidao.fields.removeByName('executado_em')
      app.save(prontidao)
    } catch (_) {}

    try {
      const traducoes = app.findCollectionByNameOrId('traducoes')
      traducoes.removeIndex('idx_traducoes_artigo_locale')
      traducoes.fields.removeByName('publicado_em')
      traducoes.fields.removeByName('corpo_blocos')
      app.save(traducoes)
    } catch (_) {}

    try {
      const artigos = app.findCollectionByNameOrId('artigos')
      artigos.removeIndex('idx_artigos_slug_proposto')
      artigos.fields.removeByName('cta_destino')
      artigos.fields.removeByName('cta_chave')
      artigos.fields.removeByName('cta_tipo')
      artigos.fields.removeByName('corpo_blocos')
      artigos.fields.removeByName('canais')
      app.save(artigos)
    } catch (_) {}

    try {
      const glossario = app.findCollectionByNameOrId('glossario')
      glossario.fields.getByName('tipo').values = [
        'não-traduzir',
        'canônico',
        'proibido',
        'título oficial',
      ]
      app.save(glossario)
    } catch (_) {}

    // pilar volta a select com os valores que tinha (os dados atuais são
    // strings da própria lista, então continuam válidos).
    try {
      const materiais = app.findCollectionByNameOrId('materiais')
      materiais.fields.removeByName('aprovado_em')
      materiais.fields.removeByName('aprovado_por')
      materiais.fields.removeByName('conversas_geradas')
      materiais.fields.removeByName('cliques')
      materiais.fields.removeByName('reacoes')
      materiais.fields.removeByName('visualizacoes')
      materiais.fields.removeByName('publicado_em')
      materiais.fields.removeByName('pilar')
      materiais.fields.add(
        new SelectField({
          name: 'pilar',
          maxSelect: 1,
          values: [
            'A — Inspiração',
            'B — Cultura e entretenimento',
            'C — Concierge explica',
            'D — Oportunidades selecionadas',
            'E — Figaro XP por dentro',
            'Logística',
            'Hospedagem',
            'Destino',
            'Serviço',
          ],
        }),
      )
      app.save(materiais)
    } catch (_) {}

    try {
      const artigos2 = app.findCollectionByNameOrId('artigos')
      artigos2.fields.removeByName('canais')
      app.save(artigos2)
    } catch (_) {}

    try {
      const pautas = app.findCollectionByNameOrId('pautas')
      pautas.fields.removeByName('canais')
      app.save(pautas)
    } catch (_) {}

    try {
      const canais = app.findCollectionByNameOrId('canais')
      canais.removeIndex('idx_canais_eixo')
      canais.fields.getByName('plataforma').required = false
      canais.fields.getByName('linha_editorial').required = false
      canais.fields.getByName('idioma').required = false
      const idioma = canais.fields.getByName('idioma')
      idioma.values = ['pt-BR', 'en', 'it', 'es']
      canais.fields.removeByName('url')
      canais.fields.removeByName('handle')
      canais.fields.removeByName('linha_editorial')
      canais.fields.removeByName('plataforma')
      const nome = canais.fields.getByName('nome')
      nome.required = true
      app.save(canais)
    } catch (_) {}
  },
)
