// 0018_rename_collections_english.js
//
// REGRA GERAL Figaro XP (03/12/2026): backend e database em INGLÊS.
// Esta migração renomeia as coleções e os campos para inglês.
//
// POR QUE RENOMEAR É SEGURO:
//   Em PocketBase a coleção e o campo têm um `id` interno fixo; o `name` é
//   só o rótulo. Renomear NÃO recria a coluna, não copia dado e não perde
//   registro — as linhas continuam presas ao mesmo id. O único risco é uma
//   referência em texto (relação, índice, regra de acesso) apontando para o
//   nome antigo.
//
// O QUE ESTA MIGRAÇÃO FAZ, NA ORDEM CERTA:
//   1. renomeia os CAMPOS primeiro (inclusive dentro das regras e índices);
//   2. renomeia as COLEÇÕES depois (relações usam collectionId, não nome,
//      então a ordem coleção/campo não quebra vínculo);
//   3. reescreve regras e índices que citavam nome de campo antigo.
//
// Não toca em valor de select. Os valores de select são CONTEÚDO e ficam
// para a migração 0019, junto com o hook de sync que compara a string.
//
// Rollback: volta cada nome ao original.

migrate(
  (app) => {
    // ---------- mapa campo antigo -> novo, por coleção ----------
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
        status: 'status',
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
        status: 'status',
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
        status: 'status',
        semana: 'week',
        motivo_descarte: 'discard_reason',
        responsavel: 'owner',
        canais: 'channels',
        categorias: 'categories',
      },
      artigos: {
        titulo: 'title',
        subtitulo: 'subtitle',
        meta_description: 'meta_description',
        formato: 'format',
        categoria: 'category',
        subcategoria: 'subcategory',
        autor: 'author',
        lente: 'lens',
        pais: 'country',
        cidade: 'city',
        tags: 'tags',
        slug_proposto: 'proposed_slug',
        slug_core: 'core_slug',
        corpo: 'body',
        tempo_leitura: 'reading_time',
        evergreen: 'evergreen',
        patrocinado: 'sponsored',
        has_cta: 'has_cta',
        core_article_id: 'core_article_id',
        core_status: 'core_status',
        status: 'status',
        pauta: 'brief',
        publicado_em: 'published_at',
        url: 'url',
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
        locale: 'locale',
        titulo: 'title',
        subtitulo: 'subtitle',
        meta_description: 'meta_description',
        corpo: 'body',
        slug_localizado: 'localized_slug',
        origem: 'translation_source',
        status: 'status',
        ajustes: 'adjustments',
        revisado_em: 'reviewed_at',
        responsavel: 'owner',
        corpo_blocos: 'body_blocks',
        publicado_em: 'published_at',
      },
      midias: {
        artigo: 'asset',
        url: 'url',
        tipo: 'media_type',
        licenca: 'license',
        credito: 'credit',
        licenca_url: 'license_url',
        ia_gerada: 'ai_generated',
        ferramenta_ia: 'ai_tool',
        alt: 'alt',
        legenda: 'caption',
        responsavel: 'owner',
        canal: 'channel',
        hash_sha256: 'sha256_hash',
        material: 'publication',
        categorias: 'categories',
      },
      auditoria_seo: {
        artigo: 'asset',
        locale: 'locale',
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
        score: 'score',
        sugestoes: 'suggestions',
        status: 'status',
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
        score: 'score',
        status: 'status',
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
        slug: 'slug',
        nivel: 'level',
        rotulo_pt: 'label_pt',
        rotulo_en: 'label_en',
        rotulo_it: 'label_it',
        rotulo_fr: 'label_fr',
        rotulo_es: 'label_es',
        rotulo_de: 'label_de',
        ordem: 'sort_order',
        parent: 'parent',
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

    // ---------- 1. campos: renomeia e reescreve regras/índices ----------
    for (const [colecao, mapa] of Object.entries(CAMPOS)) {
      let col
      try {
        col = app.findCollectionByNameOrId(colecao)
      } catch (_) {
        continue // coleção não existe neste ambiente
      }

      const renomeados = []

      for (const [antigo, novo] of Object.entries(mapa)) {
        if (antigo === novo) continue
        const f = col.fields.getByName(antigo)
        if (!f) continue // já renomeado ou nunca existiu
        f.name = novo
        renomeados.push([antigo, novo])
      }

      if (renomeados.length === 0) continue

      // regras de acesso citam nome de campo: reescrever antes de salvar
      const regras = ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']
      for (const r of regras) {
        let v = col[r]
        if (typeof v !== 'string' || v === '') continue
        for (const [antigo, novo] of renomeados) {
          v = v.replace(new RegExp('\\b' + antigo + '\\b', 'g'), novo)
        }
        col[r] = v
      }

      // índices citam nome de campo: reescrever mantendo nome e unicidade
      const idxAntes = (col.indexes || []).slice()
      const idxNovos = []
      for (const sql of idxAntes) {
        let s = sql
        for (const [antigo, novo] of renomeados) {
          s = s.replace(new RegExp('\\b' + antigo + '\\b', 'g'), novo)
        }
        idxNovos.push(s)
      }
      col.indexes = idxNovos

      const lista = renomeados.map(([a, b]) => a + '->' + b).join(', ')
      console.log('[0018] ' + colecao + ': campos ' + lista)

      app.save(col)
    }

    // ---------- 2. nomes das coleções ----------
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

    for (const [antigo, novo] of Object.entries(COLECOES)) {
      let col
      try {
        col = app.findCollectionByNameOrId(antigo)
      } catch (_) {
        continue
      }
      if (col.name === novo) continue
      col.name = novo
      app.save(col)
      console.log('[0018] colecao ' + antigo + ' -> ' + novo)
    }
  },
  (app) => {
    // ---------- rollback: nomes de coleção ----------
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
    for (const [antigo, novo] of Object.entries(COLECOES)) {
      let col
      try {
        col = app.findCollectionByNameOrId(antigo)
      } catch (_) {
        continue
      }
      col.name = novo
      app.save(col)
    }
    // os nomes de campo do rollback ficam na 0019_revert (não automatizados
    // aqui para não reverter por engano um campo já corrigido à mão)
  },
)
