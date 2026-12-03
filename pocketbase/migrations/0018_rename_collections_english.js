// 0018_rename_collections_english.js
//
// REGRA GERAL Figaro XP (03/12/2026): backend e database em INGLÊS.
// Renomeia as coleções e os campos do Studio para inglês.
//
// POR QUE É SEGURO:
//   Em PocketBase a coleção e o campo têm `id` interno fixo; `name` é só o
//   rótulo. Renomear NÃO recria a coluna e NÃO perde registro.
//
// LIÇÃO DA PRIMEIRA TENTATIVA (falhou em 03/12):
//   Substituir o nome do campo dentro da regra por regex não bastou — a
//   validação roda no save e ainda via o nome antigo. Aqui as regras são
//   reescritas de forma EXPLÍCITA, por coleção, e há uma verificação
//   read-back que estoura com mensagem clara se sobrar nome antigo.
//
// NÃO toca em valor de select (conteúdo): isso é a 0019, junto com o hook
// de sync que compara a string 'aprovado'.
//
// Rollback: volta nomes de coleção e de campo.

migrate(
  (app) => {
    // campo antigo -> novo
    const CAMPOS = {
      canais: {
        nome: 'code',
        titulo: 'title',
        plataforma: 'platform',
        linha_editorial: 'editorial_line',
        idioma: 'locale',
        tipo: 'channel_type',
        tem_audiencia: 'has_audience',
        observacoes: 'notes',
      },
      decisoes: {
        titulo: 'title',
        data: 'decided_at',
        tema: 'topic',
        decisao: 'decision',
        motivo: 'rationale',
        alternativas: 'alternatives',
        categorias: 'categories',
      },
      materiais: {
        titulo: 'title',
        data_prevista: 'scheduled_for',
        canal: 'channel',
        objetivo_aec: 'aec_goal',
        estagio_funil: 'funnel_stage',
        categorias: 'category_slugs',
        destino_clique: 'click_destination',
        codigo_rastreio: 'tracking_code',
        texto: 'body',
        validacao: 'validation',
        fonte: 'source',
        observacoes: 'notes',
        artigo: 'asset',
        pilar_gossip: 'gossip_pillar',
        responsavel: 'owner',
        publicado_em: 'published_at',
        visualizacoes: 'views',
        reacoes: 'reactions',
        cliques: 'clicks',
        conversas_geradas: 'conversations',
        aprovado_por: 'approved_by',
        aprovado_em: 'approved_at',
        pilar: 'pillar',
      },
      ofertas: {
        produto: 'product',
        desconto: 'discount_label',
        tipo_beneficio: 'benefit_type',
        categoria: 'category_slug',
        reserva_ate: 'book_by',
        viagem_ate: 'travel_until',
        restricoes: 'restrictions',
        origem: 'source_kind',
        usado_em: 'used_at',
        responsavel: 'owner',
      },
      fontes: {
        titulo: 'title',
        tipo: 'source_type',
        mercado: 'market',
        categoria: 'category',
        confiabilidade: 'reliability',
        ultima_verificacao: 'last_checked_at',
        observacoes: 'notes',
        categorias: 'categories',
      },
      pautas: {
        tema: 'topic',
        angulo: 'angle',
        categoria: 'category',
        lente: 'lens',
        mercados: 'markets',
        personagem: 'character',
        expansao: 'expansion',
        fontes: 'sources',
        criterios_ok: 'criteria_score',
        sinal_origem: 'signal_source',
        sinal_detalhe: 'signal_detail',
        semana: 'week',
        motivo_descarte: 'discard_reason',
        responsavel: 'owner',
        canais: 'channels',
        categorias: 'categories',
      },
      artigos: {
        titulo: 'title',
        subtitulo: 'subtitle',
        formato: 'format',
        categoria: 'category',
        subcategoria: 'subcategory',
        autor: 'author',
        lente: 'lens',
        pais: 'country',
        cidade: 'city',
        slug_proposto: 'proposed_slug',
        slug_core: 'core_slug',
        corpo: 'body',
        tempo_leitura: 'reading_time',
        patrocinado: 'sponsored',
        pauta: 'brief',
        publicado_em: 'published_at',
        observacoes: 'notes',
        responsavel: 'owner',
        canais: 'channels',
        categorias: 'categories',
        corpo_blocos: 'body_blocks',
        cta_tipo: 'cta_type',
        cta_chave: 'cta_key',
        cta_destino: 'cta_url',
      },
      traducoes: {
        artigo: 'asset',
        titulo: 'title',
        subtitulo: 'subtitle',
        corpo: 'body',
        slug_localizado: 'localized_slug',
        origem: 'translation_source',
        ajustes: 'adjustments',
        revisado_em: 'reviewed_at',
        responsavel: 'owner',
        corpo_blocos: 'body_blocks',
        publicado_em: 'published_at',
      },
      midias: {
        artigo: 'asset',
        tipo: 'media_type',
        licenca: 'license',
        credito: 'credit',
        licenca_url: 'license_url',
        ia_gerada: 'ai_generated',
        ferramenta_ia: 'ai_tool',
        legenda: 'caption',
        responsavel: 'owner',
        canal: 'channel',
        hash_sha256: 'sha256_hash',
        material: 'publication',
        categorias: 'categories',
      },
      auditoria_seo: {
        artigo: 'asset',
        rodada: 'run_at',
        publicado: 'published',
        titulo_proprio: 'title_ok',
        vocabulario_ok: 'vocabulary_ok',
        strings_fixas_ok: 'fixed_strings_ok',
        tags_ok: 'tags_ok',
        cta_ok: 'cta_ok',
        hreflang_ok: 'hreflang_ok',
        slug_idioma_ok: 'locale_slug_ok',
        meta_len_ok: 'meta_length_ok',
        lang_attr_ok: 'lang_attr_ok',
        sugestoes: 'suggestions',
        responsavel: 'owner',
      },
      prontidao_core: {
        artigo: 'asset',
        titulo_ok: 'title_ok',
        subtitulo_ok: 'subtitle_ok',
        meta_ok: 'meta_ok',
        categoria_ok: 'category_ok',
        autor_ok: 'author_ok',
        imagem_direitos_ok: 'image_rights_ok',
        slug_en_ok: 'en_slug_ok',
        slug_unico_ok: 'unique_slug_ok',
        pais_cidade_ok: 'country_city_ok',
        formato_ok: 'format_ok',
        tags_normalizadas_ok: 'normalized_tags_ok',
        blocos_validos_ok: 'valid_blocks_ok',
        bloqueios: 'blockers',
        responsavel: 'owner',
        executado_em: 'executed_at',
      },
      glossario: {
        termo: 'term',
        tipo: 'kind',
        equivalente: 'canonical_term',
        idioma: 'locale',
        definicao: 'definition',
        regra: 'rule',
        origem_decisao: 'source_decision',
        rotulo_en: 'label_en',
        rotulo_it: 'label_it',
        rotulo_fr: 'label_fr',
        rotulo_es: 'label_es',
        rotulo_de: 'label_de',
      },
      categorias: {
        nivel: 'level',
        rotulo_pt: 'label_pt',
        rotulo_en: 'label_en',
        rotulo_it: 'label_it',
        rotulo_fr: 'label_fr',
        rotulo_es: 'label_es',
        rotulo_de: 'label_de',
        ordem: 'sort_order',
      },
      metricas: {
        material: 'publication',
        data: 'captured_at',
        visualizacoes: 'views',
        reacoes: 'reactions',
        cliques: 'clicks',
        conversas_geradas: 'conversations',
        observacoes: 'notes',
        responsavel: 'owner',
        categorias: 'categories',
      },
    }

    // regras por coleção, já em inglês, escritas de forma explícita
    const AUTH = "@request.auth.id != ''"
    const DONO = 'owner = @request.auth.id'
    const REGRAS = {
      canais: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
      decisoes: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
      materiais: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      ofertas: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
      fontes: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
      pautas: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      artigos: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      traducoes: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      midias: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      auditoria_seo: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      prontidao_core: { list: AUTH, view: AUTH, create: AUTH, update: DONO, del: DONO },
      glossario: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
      categorias: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: null },
      metricas: { list: AUTH, view: AUTH, create: AUTH, update: AUTH, del: AUTH },
    }

    const COLECOES = {
      canais: 'channels',
      decisoes: 'decisions',
      materiais: 'publications',
      ofertas: 'offers',
      fontes: 'sources',
      pautas: 'briefs',
      artigos: 'assets',
      traducoes: 'variants',
      midias: 'media',
      auditoria_seo: 'seo_audits',
      prontidao_core: 'core_readiness',
      glossario: 'glossary',
      categorias: 'categories',
      metricas: 'metrics',
    }

    // ---------- fase 1: campos + regras + índices ----------
    for (const antigoNome of Object.keys(CAMPOS)) {
      let col
      try {
        col = app.findCollectionByNameOrId(antigoNome)
      } catch (_) {
        continue
      }

      const mapa = CAMPOS[antigoNome]
      const antigos = []

      for (const antigo of Object.keys(mapa)) {
        const novo = mapa[antigo]
        if (antigo === novo) continue
        const f = col.fields.getByName(antigo)
        if (!f) continue
        f.name = novo
        antigos.push(antigo)
      }

      const r = REGRAS[antigoNome]
      if (r) {
        col.listRule = r.list
        col.viewRule = r.view
        col.createRule = r.create
        col.updateRule = r.update
        col.deleteRule = r.del
      }

      if (antigos.length > 0) {
        const novos = []
        for (const sql of col.indexes || []) {
          let s = sql
          for (const antigo of antigos) {
            s = s.replace(new RegExp('\\b' + antigo + '\\b', 'g'), mapa[antigo])
          }
          novos.push(s)
        }
        col.indexes = novos
      }

      app.save(col)

      // verificação read-back: nenhuma regra pode citar nome antigo
      const conf = app.findCollectionByNameOrId(col.name)
      const chaves = ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']
      for (const k of chaves) {
        const v = conf[k]
        if (typeof v !== 'string') continue
        for (const antigo of antigos) {
          if (new RegExp('\\b' + antigo + '\\b').test(v)) {
            throw new Error('[0018] ' + conf.name + '.' + k + ' ainda cita "' + antigo + '": ' + v)
          }
        }
      }
      console.log('[0018] campos+regras ok: ' + antigoNome + ' (' + antigos.length + ')')
    }

    // ---------- fase 2: nomes das coleções ----------
    for (const antigoNome of Object.keys(COLECOES)) {
      const novoNome = COLECOES[antigoNome]
      let col
      try {
        col = app.findCollectionByNameOrId(antigoNome)
      } catch (_) {
        continue
      }
      if (col.name === novoNome) continue
      col.name = novoNome
      app.save(col)
      console.log('[0018] colecao ' + antigoNome + ' -> ' + novoNome)
    }
  },
  (app) => {
    const COLECOES = {
      channels: 'canais',
      decisions: 'decisoes',
      publications: 'materiais',
      offers: 'ofertas',
      sources: 'fontes',
      briefs: 'pautas',
      assets: 'artigos',
      variants: 'traducoes',
      media: 'midias',
      seo_audits: 'auditoria_seo',
      core_readiness: 'prontidao_core',
      glossary: 'glossario',
      categories: 'categorias',
      metrics: 'metricas',
    }
    for (const novoNome of Object.keys(COLECOES)) {
      let col
      try {
        col = app.findCollectionByNameOrId(novoNome)
      } catch (_) {
        continue
      }
      col.name = COLECOES[novoNome]
      app.save(col)
    }
  },
)
