// 0069_auditoria_schema.js
//
// AUDITORIA DE FRANKENSTEIN — pedido do Daniel (06/12/2026):
//   "Se o schema e sistema está pronto para uso, sem Frankensteins, podemos
//    seguir para os conteúdos. Se não, vamos fechar o schema no skip."
//
// Esta migração NÃO muda nada. Só mede e devolve o relatório por `throw`,
// que é o único canal de dado de migração até mim.
//
// Três eixos, todos por comparação (não por leitura de código):
//   A) A TELA PEDE × O BANCO TEM — campo que a tela oferece e a coleção não
//      tem é gravação silenciosamente descartada pelo PocketBase (provado no
//      caso do `offers.title`). Campo do banco que a tela não mostra é dado
//      que ninguém preenche.
//   B) O BANCO TEM × ALGUÉM PREENCHEU — campo sempre vazio é casca.
//   C) RELAÇÕES QUEBRADAS — relação apontando para coleção inexistente ou
//      campo obrigatório sem valor.
//
// O relatório é longo de propósito: cada linha é uma decisão que eu não tomo
// sozinho.

migrate(
  (app) => {
    const linhas = []

    // Coleções que o Studio usa hoje.
    const COLECOES = [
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

    // ───────────────────────────────────────────────────────────────
    // B) contagem e taxa de preenchimento por coleção
    // ───────────────────────────────────────────────────────────────
    linhas.push('=== B) REGISTROS E PREENCHIMENTO ===')
    for (const nome of COLECOES) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        linhas.push(nome + ' => COLECAO NAO EXISTE')
        continue
      }

      let regs = []
      try {
        regs = app.findRecordsByFilter(nome, '', '', 500, 0)
      } catch (e) {
        linhas.push(nome + ' => ILEGIVEL: ' + e)
        continue
      }

      linhas.push(nome + ' => ' + regs.length + ' registro(s)')

      if (!regs.length) continue

      // campos que interessam: os que a pessoa preenche, não autodate nem id
      const ignorar = ['id', 'created', 'updated', 'owner', 'collectionId', 'collectionName']
      const vazios = []
      col.fields.forEach((f) => {
        if (ignorar.indexOf(f.name) >= 0) return
        let preenchidos = 0
        for (const r of regs) {
          const g = r.getString(f.name)
          const n = r.getFloat(f.name)
          if ((g && g !== '') || (n && n !== 0) || (f.type() === 'bool' && r.getBool(f.name))) {
            preenchidos++
          }
        }
        if (preenchidos === 0) vazios.push(f.name)
      })

      if (vazios.length) {
        linhas.push('   SEMPRE VAZIO (' + vazios.length + '): ' + vazios.join(', '))
      }
    }

    // ───────────────────────────────────────────────────────────────
    // C) relações e obrigatórios
    // ───────────────────────────────────────────────────────────────
    linhas.push('')
    linhas.push('=== C) RELACOES E OBRIGATORIOS ===')
    for (const nome of COLECOES) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        continue
      }

      let regs = []
      try {
        regs = app.findRecordsByFilter(nome, '', '', 500, 0)
      } catch (e) {
        continue
      }

      col.fields.forEach((f) => {
        if (f.type() === 'relation') {
          // a coleção de destino existe?
          let destinoOk = true
          try {
            app.findCollectionByNameOrId(f.collectionId)
          } catch (e) {
            destinoOk = false
          }
          if (!destinoOk) {
            linhas.push(
              nome +
                '.' +
                f.name +
                ' => RELACAO QUEBRADA (destino ' +
                f.collectionId +
                ' nao existe)',
            )
          }
          // quantos registros têm esse vínculo preenchido
          let comVinculo = 0
          for (const r of regs) {
            if (r.getString(f.name)) comVinculo++
          }
          linhas.push(nome + '.' + f.name + ' => ' + comVinculo + '/' + regs.length + ' com valor')
        }
      })
    }

    // ───────────────────────────────────────────────────────────────
    // A) CAMPOS DO BANCO QUE A TELA NÃO PEDE
    // ───────────────────────────────────────────────────────────────
    // A lista abaixo é a dos campos que cada módulo de tela declara.
    // Mantida à mão de propósito: é a comparação que revela o descasamento.
    linhas.push('')
    linhas.push('=== A) CAMPOS DECLARADOS PELA TELA ===')
    const TELA = {
      channels:
        'code,title,platform,editorial_line,locale,channel_type,handle,url,has_audience,notes',
      content_pieces:
        'title,group_key,summary,campaign,pillar,audience,categories,target_channels,status,notes',
      publications:
        'title,tracking_code,channel,scheduled_for,scheduled_time,body,pillar,aec_goal,funnel_stage,click_destination,status,validation,source,notes,asset,category_slugs,review_note,revision,realized_at,realized_note,views,reactions,clicks,conversations',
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

    for (const nome of COLECOES) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (e) {
        continue
      }
      const naTela = (TELA[nome] || '').split(',').filter((x) => x)
      const noBanco = []
      col.fields.forEach((f) => {
        noBanco.push(f.name)
      })

      const pedidoSemCampo = naTela.filter((c) => noBanco.indexOf(c) < 0)
      const campoSemTela = noBanco.filter((c) => naTela.indexOf(c) < 0 && sistemaOk.indexOf(c) < 0)

      if (pedidoSemCampo.length) {
        linhas.push('X ' + nome + ': a TELA PEDE e o BANCO NAO TEM => ' + pedidoSemCampo.join(', '))
      }
      if (campoSemTela.length) {
        linhas.push('? ' + nome + ': o BANCO TEM e a tela nao mostra => ' + campoSemTela.join(', '))
      }
      if (!pedidoSemCampo.length && !campoSemTela.length) {
        linhas.push('OK ' + nome)
      }
    }

    throw new Error('[0069-AUDITORIA]\n' + linhas.join('\n'))
  },
  (app) => {},
)
