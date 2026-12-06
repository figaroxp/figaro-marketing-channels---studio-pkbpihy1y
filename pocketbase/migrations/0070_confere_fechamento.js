// 0070_confere_fechamento.js
//
// SONDA DE CONFIRMAÇÃO — só leitura, não muda nada.
//
// Depois da 0068 (limpeza das 6 sem texto) e da 0069 (remoção dos 5 campos
// mortos + hook de autoria em `offers`), confere que o estado bate com o
// combinado e que não sobrou descasamento entre tela e banco.
//
// Devolve o relatório por `throw`, único canal de dado de migração até mim.

migrate(
  (app) => {
    const linhas = []
    const problemas = []

    // ───────────────────────────────────────────────────────────────
    // 1. Publicações restantes: 3, todas com texto
    // ───────────────────────────────────────────────────────────────
    let pubs = []
    try {
      pubs = app.findRecordsByFilter('publications', '', 'tracking_code', 200, 0)
    } catch (e) {
      throw new Error('[0070] publications ilegivel: ' + e)
    }

    linhas.push('PUBLICACOES=' + pubs.length)
    for (const p of pubs) {
      const corpo = p.getString('body')
      linhas.push(
        '  ' +
          p.getString('tracking_code') +
          ' | status=' +
          p.getString('status') +
          ' | body=' +
          corpo.length +
          ' | revision=' +
          p.getFloat('revision') +
          ' | review_note=' +
          (p.getString('review_note') ? 'sim' : 'nao'),
      )
      if (!corpo || corpo.trim().length === 0) {
        problemas.push('publicacao sem texto: ' + p.getString('tracking_code'))
      }
    }
    if (pubs.length !== 3) problemas.push('esperava 3 publicacoes, achei ' + pubs.length)

    // ───────────────────────────────────────────────────────────────
    // 2. Campos mortos removidos
    // ───────────────────────────────────────────────────────────────
    const removidos = [
      ['experiences', 'slug'],
      ['assets', 'meta_description'],
      ['variants', 'meta_description'],
      ['media', 'sha256_hash'],
      ['glossary', 'source_decision'],
    ]
    for (const par of removidos) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(par[0])
      } catch (e) {
        problemas.push(par[0] + ' nao existe')
        continue
      }
      if (col.fields.getByName(par[1])) {
        problemas.push(par[0] + '.' + par[1] + ' AINDA EXISTE')
      }
    }
    linhas.push('CAMPOS MORTOS: ' + (problemas.length ? 'ver problemas' : 'todos removidos'))

    // ───────────────────────────────────────────────────────────────
    // 3. Descasamento tela × banco que sobrou (tem de ser só campo que a
    //    tela esconde de propósito: sistema)
    // ───────────────────────────────────────────────────────────────
    linhas.push('')
    linhas.push('CAMPOS NO BANCO SEM TELA (esperado: so sistema/oculto):')
    const TELA = {
      channels:
        'code,title,platform,editorial_line,locale,channel_type,handle,url,has_audience,notes',
      content_pieces:
        'title,group_key,summary,campaign,pillar,audience,categories,target_channels,status,notes',
      publications:
        'title,tracking_code,channel,scheduled_for,scheduled_time,body,pillar,aec_goal,funnel_stage,click_destination,status,validation,source,notes,asset,category_slugs,review_note,revision,realized_at,realized_note,views,reactions,clicks,conversations,approved_by,approved_at,reviewed_by,reviewed_at,realized_by',
      experiences: 'title,summary,partner,source,status,categories,notes',
      offers:
        'title,experience,partner,product,discount_label,benefit_type,category_slug,book_by,travel_until,restrictions,source_kind,status,used_at',
      assets:
        'title,subtitle,format,category,subcategory,categories,channels,author,lens,country,city,tags,proposed_slug,core_slug,body,body_blocks,reading_time,evergreen,sponsored,has_cta,cta_type,cta_key,cta_url,brief,status,core_status,core_article_id,published_at,url,notes',
      briefs:
        'topic,angle,category,categories,lens,markets,character,expansion,sources,channels,criteria_score,signal_source,signal_detail,status,week,discard_reason',
      variants:
        'asset,locale,title,subtitle,localized_slug,body,body_blocks,translation_source,status,adjustments,reviewed_at,published_at',
      media:
        'asset,publication,channel,url,media_type,license,credit,license_url,ai_generated,ai_tool,alt,caption,categories',
      seo_audits:
        'asset,locale,run_at,published,title_ok,vocabulary_ok,fixed_strings_ok,tags_ok,cta_ok,hreflang_ok,locale_slug_ok,meta_length_ok,lang_attr_ok,score,suggestions,status',
      core_readiness:
        'asset,title_ok,subtitle_ok,meta_ok,category_ok,author_ok,image_rights_ok,en_slug_ok,unique_slug_ok,country_city_ok,format_ok,normalized_tags_ok,valid_blocks_ok,score,status,blockers,executed_at',
      glossary:
        'term,kind,canonical_term,locale,definition,rule,label_en,label_it,label_fr,label_es,label_de',
      categories:
        'slug,level,parent,label_pt,label_en,label_it,label_fr,label_es,label_de,sort_order',
      sources:
        'title,url,source_type,market,category,categories,reliability,last_checked_at,status,notes',
      decisions: 'title,decided_at,topic,decision,rationale,alternatives,categories,status',
      metrics: 'publication,captured_at,views,reactions,clicks,conversations,categories,notes',
    }
    const sistemaOk = [
      'id',
      'created',
      'updated',
      'owner',
      'sync_pending',
      'idempotency_key',
      'synced_at',
    ]

    for (const nome in TELA) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        problemas.push('colecao ' + nome + ' nao existe')
        continue
      }
      const naTela = TELA[nome].split(',')
      const sobra = []
      col.fields.forEach((f) => {
        if (naTela.indexOf(f.name) < 0 && sistemaOk.indexOf(f.name) < 0) sobra.push(f.name)
      })
      if (sobra.length) {
        linhas.push('  ? ' + nome + ' => ' + sobra.join(', '))
        problemas.push(nome + ' tem campo sem tela: ' + sobra.join(','))
      }
    }

    // ───────────────────────────────────────────────────────────────
    // 4. Estado final das coleções
    // ───────────────────────────────────────────────────────────────
    linhas.push('')
    linhas.push('CONTAGEM:')
    const contar = [
      'channels',
      'content_pieces',
      'publications',
      'experiences',
      'offers',
      'assets',
      'briefs',
      'variants',
      'media',
      'seo_audits',
      'core_readiness',
      'glossary',
      'categories',
      'sources',
      'decisions',
      'metrics',
    ]
    for (const nome of contar) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 1000, 0).length
      } catch (e) {
        n = -1
      }
      linhas.push('  ' + nome + ' = ' + n)
    }

    if (problemas.length) {
      throw new Error(
        '[0070] PENDENCIAS:\n' +
          linhas.join('\n') +
          '\n\nPROBLEMAS:\n - ' +
          problemas.join('\n - '),
      )
    }

    throw new Error('[0070-OK] schema fechado\n' + linhas.join('\n'))
  },
  (app) => {},
)
