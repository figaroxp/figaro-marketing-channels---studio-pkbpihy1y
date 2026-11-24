// 0005 — Estúdio Figaro Gossip: amplia selects existentes, cria 8 coleções novas
// e acrescenta 2 campos em materiais. Nenhuma coleção existente é apagada ou recriada.

migrate(
  (app) => {
    // ---- PARTE 1: ampliar selects existentes (sem perder dados) ----

    // canais.nome: mantém PT, EN, IT, MEDNESP, Outro; acrescenta DE, FR, Gossip, Newsletter
    const canais = app.findCollectionByNameOrId('canais')
    const nomeField = canais.fields.getByName('nome')
    nomeField.values = ['PT', 'EN', 'IT', 'MEDNESP', 'Outro', 'DE', 'FR', 'Gossip', 'Newsletter']
    app.save(canais)

    // decisoes.tema: mantém as 9 opções; acrescenta Conteúdo, Tradução, SEO
    const decisoes = app.findCollectionByNameOrId('decisoes')
    const temaField = decisoes.fields.getByName('tema')
    temaField.values = [
      'Estratégia',
      'Pauta',
      'Horário',
      'Idioma',
      'Oferta',
      'Tom de voz',
      'Segmentação',
      'Operação',
      'Ferramenta',
      'Conteúdo',
      'Tradução',
      'SEO',
    ]
    app.save(decisoes)

    // ---- PARTE 2: oito novas coleções ----
    // Regra comum: list/view públicas; create/update/delete para autenticados.
    const REGRAS = {
      listRule: '',
      viewRule: '',
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
    }
    const AUTODATE = [
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ]
    // Resolve IDs das coleções existentes para as relations
    const decisoesId = app.findCollectionByNameOrId('decisoes').id

    // 2.1) fontes
    const fontes = new Collection(
      Object.assign({}, REGRAS, {
        name: 'fontes',
        type: 'base',
        fields: [
          { name: 'titulo', type: 'text', required: true },
          { name: 'url', type: 'url', required: true },
          {
            name: 'tipo',
            type: 'select',
            maxSelect: 1,
            values: ['venue', 'festival', 'teatro', 'agenda', 'veículo', 'API', 'oficial'],
          },
          {
            name: 'mercado',
            type: 'select',
            maxSelect: 6,
            values: ['BR', 'IT', 'ES', 'FR', 'DE', 'Global'],
          },
          {
            name: 'categoria',
            type: 'select',
            maxSelect: 1,
            values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
          },
          {
            name: 'confiabilidade',
            type: 'select',
            maxSelect: 1,
            values: ['alta', 'média', 'a confirmar'],
          },
          { name: 'ultima_verificacao', type: 'date' },
          { name: 'status', type: 'select', maxSelect: 1, values: ['ativa', 'instável', 'morta'] },
          { name: 'observacoes', type: 'text' },
        ].concat(AUTODATE),
      }),
    )
    app.save(fontes)
    const fontesId = fontes.id

    // 2.2) pautas
    const pautas = new Collection(
      Object.assign({}, REGRAS, {
        name: 'pautas',
        type: 'base',
        fields: [
          { name: 'tema', type: 'text', required: true },
          { name: 'angulo', type: 'text' },
          {
            name: 'categoria',
            type: 'select',
            maxSelect: 2,
            values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
          },
          {
            name: 'lente',
            type: 'select',
            maxSelect: 1,
            values: ['passado', 'presente', 'futuro'],
          },
          {
            name: 'mercados',
            type: 'select',
            maxSelect: 6,
            values: ['BR', 'IT', 'ES', 'FR', 'DE', 'Global'],
          },
          { name: 'personagem', type: 'text' },
          { name: 'expansao', type: 'text' },
          { name: 'fontes', type: 'relation', collectionId: fontesId, maxSelect: 10 },
          { name: 'criterios_ok', type: 'number' },
          {
            name: 'sinal_origem',
            type: 'select',
            maxSelect: 1,
            values: ['figaro_trend', 'engajamento', 'fonte', 'manual'],
          },
          { name: 'sinal_detalhe', type: 'text' },
          {
            name: 'status',
            type: 'select',
            maxSelect: 1,
            required: true,
            values: ['sugerida', 'aprovada', 'em teste', 'aprovada Core', 'descartada'],
          },
          { name: 'semana', type: 'date' },
          { name: 'motivo_descarte', type: 'text' },
        ].concat(AUTODATE),
      }),
    )
    app.save(pautas)
    const pautasId = pautas.id

    // 2.3) artigos
    const artigos = new Collection(
      Object.assign({}, REGRAS, {
        name: 'artigos',
        type: 'base',
        fields: [
          { name: 'titulo', type: 'text', required: true },
          { name: 'subtitulo', type: 'text' },
          { name: 'meta_description', type: 'text' },
          {
            name: 'formato',
            type: 'select',
            maxSelect: 1,
            values: ['news', 'guide', 'interview', 'list', 'opinion', 'review'],
          },
          {
            name: 'categoria',
            type: 'select',
            maxSelect: 1,
            required: true,
            values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
          },
          { name: 'subcategoria', type: 'text' },
          { name: 'autor', type: 'text' },
          {
            name: 'lente',
            type: 'select',
            maxSelect: 1,
            values: ['passado', 'presente', 'futuro'],
          },
          { name: 'pais', type: 'text' },
          { name: 'cidade', type: 'text' },
          { name: 'tags', type: 'text' },
          { name: 'slug_proposto', type: 'text', required: true },
          { name: 'slug_core', type: 'text' },
          { name: 'corpo', type: 'text' },
          { name: 'tempo_leitura', type: 'number' },
          { name: 'evergreen', type: 'bool' },
          { name: 'patrocinado', type: 'bool' },
          { name: 'has_cta', type: 'bool' },
          { name: 'core_article_id', type: 'text' },
          {
            name: 'core_status',
            type: 'select',
            maxSelect: 1,
            values: ['draft', 'scheduled', 'published', 'archived'],
          },
          {
            name: 'status',
            type: 'select',
            maxSelect: 1,
            required: true,
            values: ['pauta', 'rascunho', 'em teste', 'pronto Core', 'publicado', 'arquivado'],
          },
          { name: 'pauta', type: 'relation', collectionId: pautasId, maxSelect: 1 },
          { name: 'publicado_em', type: 'date' },
          { name: 'url', type: 'url' },
          { name: 'observacoes', type: 'text' },
        ].concat(AUTODATE),
      }),
    )
    app.save(artigos)
    const artigosId = artigos.id

    // 2.4) prontidao_core
    app.save(
      new Collection(
        Object.assign({}, REGRAS, {
          name: 'prontidao_core',
          type: 'base',
          fields: [
            {
              name: 'artigo',
              type: 'relation',
              collectionId: artigosId,
              maxSelect: 1,
              required: true,
            },
            { name: 'titulo_ok', type: 'bool' },
            { name: 'subtitulo_ok', type: 'bool' },
            { name: 'meta_ok', type: 'bool' },
            { name: 'categoria_ok', type: 'bool' },
            { name: 'autor_ok', type: 'bool' },
            { name: 'imagem_direitos_ok', type: 'bool' },
            { name: 'slug_en_ok', type: 'bool' },
            { name: 'slug_unico_ok', type: 'bool' },
            { name: 'pais_cidade_ok', type: 'bool' },
            { name: 'formato_ok', type: 'bool' },
            { name: 'tags_normalizadas_ok', type: 'bool' },
            { name: 'blocos_validos_ok', type: 'bool' },
            { name: 'score', type: 'number' },
            { name: 'status', type: 'select', maxSelect: 1, values: ['pronto', 'pendente'] },
            { name: 'bloqueios', type: 'text' },
          ].concat(AUTODATE),
        }),
      ),
    )

    // 2.5) traducoes
    app.save(
      new Collection(
        Object.assign({}, REGRAS, {
          name: 'traducoes',
          type: 'base',
          fields: [
            {
              name: 'artigo',
              type: 'relation',
              collectionId: artigosId,
              maxSelect: 1,
              required: true,
            },
            {
              name: 'locale',
              type: 'select',
              maxSelect: 1,
              required: true,
              values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
            },
            { name: 'titulo', type: 'text' },
            { name: 'subtitulo', type: 'text' },
            { name: 'meta_description', type: 'text' },
            { name: 'corpo', type: 'text' },
            { name: 'slug_localizado', type: 'text' },
            {
              name: 'origem',
              type: 'select',
              maxSelect: 1,
              values: ['deepl', 'humano', 'deepl+revisão'],
            },
            {
              name: 'status',
              type: 'select',
              maxSelect: 1,
              required: true,
              values: ['machine', 'revisado', 'aprovado', 'com problema'],
            },
            { name: 'ajustes', type: 'text' },
            { name: 'revisado_em', type: 'date' },
          ].concat(AUTODATE),
        }),
      ),
    )

    // 2.6) auditoria_seo
    app.save(
      new Collection(
        Object.assign({}, REGRAS, {
          name: 'auditoria_seo',
          type: 'base',
          fields: [
            {
              name: 'artigo',
              type: 'relation',
              collectionId: artigosId,
              maxSelect: 1,
              required: true,
            },
            {
              name: 'locale',
              type: 'select',
              maxSelect: 1,
              required: true,
              values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
            },
            { name: 'rodada', type: 'date', required: true },
            { name: 'publicado', type: 'bool' },
            { name: 'titulo_proprio', type: 'bool' },
            { name: 'vocabulario_ok', type: 'bool' },
            { name: 'strings_fixas_ok', type: 'bool' },
            { name: 'tags_ok', type: 'bool' },
            { name: 'cta_ok', type: 'bool' },
            { name: 'hreflang_ok', type: 'bool' },
            { name: 'slug_idioma_ok', type: 'bool' },
            { name: 'meta_len_ok', type: 'bool' },
            { name: 'lang_attr_ok', type: 'bool' },
            { name: 'score', type: 'number' },
            { name: 'sugestoes', type: 'text' },
            {
              name: 'status',
              type: 'select',
              maxSelect: 1,
              values: ['ok', 'corrigir', 'corrigido'],
            },
          ].concat(AUTODATE),
        }),
      ),
    )

    // 2.7) midias
    app.save(
      new Collection(
        Object.assign({}, REGRAS, {
          name: 'midias',
          type: 'base',
          fields: [
            { name: 'artigo', type: 'relation', collectionId: artigosId, maxSelect: 1 },
            { name: 'url', type: 'url', required: true },
            {
              name: 'tipo',
              type: 'select',
              maxSelect: 1,
              values: ['capa', 'corpo', 'cta', 'avatar'],
            },
            {
              name: 'licenca',
              type: 'select',
              maxSelect: 1,
              values: [
                'própria Figaro',
                'licenciada',
                'cortesia press kit',
                'cortesia do autor',
                'CC BY',
                'CC BY-SA',
                'CC0',
              ],
            },
            { name: 'credito', type: 'text' },
            { name: 'licenca_url', type: 'url' },
            { name: 'ia_gerada', type: 'bool' },
            { name: 'ferramenta_ia', type: 'text' },
            { name: 'alt', type: 'text' },
            { name: 'legenda', type: 'text' },
          ].concat(AUTODATE),
        }),
      ),
    )

    // 2.8) glossario
    app.save(
      new Collection(
        Object.assign({}, REGRAS, {
          name: 'glossario',
          type: 'base',
          fields: [
            { name: 'termo', type: 'text', required: true },
            {
              name: 'tipo',
              type: 'select',
              maxSelect: 1,
              required: true,
              values: ['não-traduzir', 'canônico', 'proibido', 'título oficial'],
            },
            { name: 'equivalente', type: 'text' },
            {
              name: 'idioma',
              type: 'select',
              maxSelect: 1,
              values: ['pt-BR', 'en', 'it', 'es', 'fr', 'de'],
            },
            { name: 'definicao', type: 'text' },
            { name: 'regra', type: 'text' },
            { name: 'origem_decisao', type: 'relation', collectionId: decisoesId, maxSelect: 1 },
          ].concat(AUTODATE),
        }),
      ),
    )

    // ---- PARTE 3: dois campos novos em materiais (apenas acrescentar) ----
    const materiais = app.findCollectionByNameOrId('materiais')
    if (!materiais.fields.getByName('artigo')) {
      materiais.fields.add(
        new RelationField({
          name: 'artigo',
          collectionId: artigosId,
          maxSelect: 1,
        }),
      )
    }
    if (!materiais.fields.getByName('pilar_gossip')) {
      materiais.fields.add(
        new SelectField({
          name: 'pilar_gossip',
          maxSelect: 1,
          values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
        }),
      )
    }
    app.save(materiais)
  },
  (app) => {
    // down: remove apenas o que esta migração acrescentou
    const nomes = [
      'glossario',
      'midias',
      'auditoria_seo',
      'traducoes',
      'prontidao_core',
      'artigos',
      'pautas',
      'fontes',
    ]
    for (const nome of nomes) {
      try {
        app.delete(app.findCollectionByNameOrId(nome))
      } catch (_) {}
    }

    try {
      const canais = app.findCollectionByNameOrId('canais')
      const nomeField = canais.fields.getByName('nome')
      nomeField.values = ['PT', 'EN', 'IT', 'MEDNESP', 'Outro']
      app.save(canais)
    } catch (_) {}

    try {
      const decisoes = app.findCollectionByNameOrId('decisoes')
      const temaField = decisoes.fields.getByName('tema')
      temaField.values = [
        'Estratégia',
        'Pauta',
        'Horário',
        'Idioma',
        'Oferta',
        'Tom de voz',
        'Segmentação',
        'Operação',
        'Ferramenta',
      ]
      app.save(decisoes)
    } catch (_) {}

    try {
      const materiais = app.findCollectionByNameOrId('materiais')
      const artigoField = materiais.fields.getByName('artigo')
      if (artigoField) materiais.fields.removeByName('artigo')
      const pilarField = materiais.fields.getByName('pilar_gossip')
      if (pilarField) materiais.fields.removeByName('pilar_gossip')
      app.save(materiais)
    } catch (_) {}
  },
)
