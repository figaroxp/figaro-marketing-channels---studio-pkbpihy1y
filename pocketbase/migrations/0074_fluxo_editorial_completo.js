// 0074_fluxo_editorial_completo.js
//
// O QUE O FIGARO GOSSIP PRECISA (documento dele, 06/12/2026:
// artifacts/task-6948c0e2-...-a2944cc7ecb29de8.md). Ele levantou o contrato
// do Core lendo o código de produção (editor e render de artigo) e 168 blocos
// de 16 artigos reais. Isso é fonte primária, vale mais que o meu desenho.
//
// ─────────────────────────────────────────────────────────────────────
// ERRO MEU QUE ELE PEGOU — `meta_description`
// ─────────────────────────────────────────────────────────────────────
// Na 0069 eu removi `assets.meta_description` e `variants.meta_description`
// como "campos mortos", porque tinham ZERO preenchimento. O raciocínio estava
// errado: `assets` e `variants` estavam VAZIAS. Zero preenchimento em coleção
// vazia não prova campo morto — prova apenas que não havia dado. O
// `meta_description` é obrigatório no Core (≤160) e é o que falta para o
// artigo sair de rascunho. **Recriados aqui, com o limite de 160.**
// Lição: "provado morto" exige coleção COM dados. Em coleção vazia, o
// critério tem de ser outro (o campo é exigido por algum contrato?).
//
// ─────────────────────────────────────────────────────────────────────
// QUATRO AFIRMAÇÕES DELE QUE NÃO BATEM COM O BANCO (conferidas campo a campo)
// ─────────────────────────────────────────────────────────────────────
// Ele sondou de fora, autenticado como `commercial@`, e concluiu:
//  1. "readiness não existe / prontidao_core desapareceu"
//     → EXISTE: `core_readiness` (13 checagens booleanas, score, status,
//       blockers, executed_at). Ele procurou o nome antigo `prontidao_core`.
//       Não crio coleção nova; a que existe já cobre o checklist.
//  2. "briefs tem só topic, angle, status, sources, owner, created"
//     → TEM `markets` (6 mercados), `categories` (relação com os 711 nós!),
//       `category`, `lens`, `channels`, `criteria_score`, `signal_source`.
//       O que falta mesmo: `pillar` (AEC), `locale`, janela e prazo.
//  3. "media não tem slot"
//     → TEM `media_type` com capa|corpo|cta|avatar. Falta ordenação,
//       fotógrafo, referência da licença e hash (o crédito CC do Core exige
//       `photographer` + `license` + `license_ref` — só `credit` não basta).
//  4. "seo_audits não guarda quando foi checado"
//     → TEM `run_at` (obrigatório) com índice único (asset, locale, run_at):
//       já é série histórica. Falta a variante e o detalhe do problema.
//
// Isso não diminui o trabalho dele — o contrato dos blocos é a parte mais
// valiosa e está certa. Mas eu não vou criar coleção duplicada nem campo que
// já existe: "não vejo" ≠ "não existe" (a lição de 03/12 com as contas).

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

    const addText = (c, nome, opts) => {
      if (!c || tem(c, nome)) return
      const o = opts || {}
      const f = new TextField({ name: nome, max: o.max || 0 })
      if (o.required) f.required = true
      c.fields.add(f)
    }

    const addDate = (c, nome) => {
      if (!c || tem(c, nome)) return
      c.fields.add(new DateField({ name: nome }))
    }

    const addNumber = (c, nome) => {
      if (!c || tem(c, nome)) return
      c.fields.add(new NumberField({ name: nome }))
    }

    const addJson = (c, nome, maxSize) => {
      if (!c || tem(c, nome)) return
      c.fields.add(new JSONField({ name: nome, maxSize: maxSize || 2000000 }))
    }

    const addSelect = (c, nome, valores, maxSelect) => {
      if (!c || tem(c, nome)) return
      c.fields.add(new SelectField({ name: nome, values: valores, maxSelect: maxSelect || 1 }))
    }

    const addRel = (c, nome, colecaoId, maxSelect) => {
      if (!c || tem(c, nome)) return
      c.fields.add(
        new RelationField({
          name: nome,
          collectionId: colecaoId,
          maxSelect: maxSelect || 1,
          cascadeDelete: false,
        }),
      )
    }

    const idDe = (nome) => {
      try {
        return app.findCollectionByNameOrId(nome).id
      } catch (e) {
        problemas.push('nao resolvi o id de ' + nome)
        return ''
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // 1. assets — meta_description (RESTAURADO) + linhagem de autor
    // ═══════════════════════════════════════════════════════════════
    const assets = col('assets')
    if (assets) {
      // o Core exige ≤160; o campo nasce com esse limite para não publicar
      // meta que o Core trunca.
      if (!tem(assets, 'meta_description')) {
        assets.fields.add(new TextField({ name: 'meta_description', max: 160 }))
      }
      // `author` é texto livre e o Core usa author_id (FK de gossip.members).
      // Em vez de trocar por relação (quebraria o que já existe), um valor
      // fechado que o Worker consegue mapear sem adivinhar.
      addSelect(assets, 'author_key', ['figaro', 'figaro-ai'])
      // ligação com a peça: é ela que diz de onde o artigo nasceu
      addRel(assets, 'piece', idDe('content_pieces'), 1)
      addText(assets, 'country_code', { max: 2 })
      addText(assets, 'city_slug')
      app.save(assets)
    }

    // ═══════════════════════════════════════════════════════════════
    // 2. variants — meta, slug por idioma, ferramenta, autor da revisão
    // ═══════════════════════════════════════════════════════════════
    const variants = col('variants')
    if (variants) {
      if (!tem(variants, 'meta_description')) {
        variants.fields.add(new TextField({ name: 'meta_description', max: 160 }))
      }
      addText(variants, 'proposed_slug')
      addSelect(variants, 'translation_tool', ['deepl', 'humano', 'deepl+revisao'])
      addRel(variants, 'reviewed_by', idDe('users'), 1)
      addNumber(variants, 'reading_time')
      addText(variants, 'tags')
      // status precisa de degraus de verdade. Os valores atuais
      // (machine/revisado/aprovado/com problema) ficam; nada é removido.
      app.save(variants)
    }

    // ═══════════════════════════════════════════════════════════════
    // 3. media — crédito CC do Core e auditoria de direitos
    // ═══════════════════════════════════════════════════════════════
    const media = col('media')
    if (media) {
      addSelect(media, 'slot', ['capa', 'corpo', 'cta', 'avatar'])
      addNumber(media, 'sort_order')
      addText(media, 'photographer')
      addText(media, 'license_ref')
      addText(media, 'source_url')
      addText(media, 'hash')
      addNumber(media, 'width')
      addNumber(media, 'height')

      // `license` tem valores em português, mas o Core usa um conjunto
      // FECHADO e grava o valor final: CC_BY · CC_BY_SA · CC0 ·
      // figaro_commercial · copyright. A regra do Daniel (03/12) é enum em
      // inglês e só STATUS em português — licença não é status. E `media`
      // tem 0 registros, então trocar não perde dado. (Armadilha conhecida:
      // alterar `values` de SelectField não persiste; tem de recriar.)
      if (tem(media, 'license')) {
        media.fields.removeByName('license')
        media.fields.add(
          new SelectField({
            name: 'license',
            maxSelect: 1,
            values: ['CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'copyright'],
          }),
        )
      } else {
        addSelect(media, 'license', ['CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'copyright'])
      }
      app.save(media)
    }

    // ═══════════════════════════════════════════════════════════════
    // 4. briefs — o que decide se a pauta vale
    // ═══════════════════════════════════════════════════════════════
    const briefs = col('briefs')
    if (briefs) {
      // `markets` e `categories` JÁ EXISTEM (o Gossip não viu). Falta o pilar
      // AEC, o idioma, a janela do evento, o prazo e a prioridade.
      addSelect(briefs, 'pillar', [
        'inspiration',
        'culture',
        'concierge',
        'opportunities',
        'inside',
      ])
      addSelect(briefs, 'locale', ['pt-BR', 'en', 'it', 'es', 'fr', 'de'])
      addDate(briefs, 'window_start')
      addDate(briefs, 'window_end')
      addDate(briefs, 'due_at')
      addSelect(briefs, 'priority', ['alta', 'média', 'baixa'])
      addText(briefs, 'keywords')
      app.save(briefs)
    }

    // ═══════════════════════════════════════════════════════════════
    // 5. seo_audits — qual variante e o que está errado
    // ═══════════════════════════════════════════════════════════════
    const seo = col('seo_audits')
    if (seo) {
      addRel(seo, 'variant', idDe('variants'), 1)
      addJson(seo, 'issues', 200000)
      app.save(seo)
    }

    // ═══════════════════════════════════════════════════════════════
    // 6. publications — em que idioma saiu e para onde aponta no Core
    // ═══════════════════════════════════════════════════════════════
    const pubs = col('publications')
    if (pubs) {
      addRel(pubs, 'variant', idDe('variants'), 1)
      addSelect(pubs, 'locale', ['pt-BR', 'en', 'it', 'es', 'fr', 'de'])
      addText(pubs, 'core_article_id')
      addText(pubs, 'core_url')
      app.save(pubs)
    }

    // ═══════════════════════════════════════════════════════════════
    // 7. content_pieces — de qual pauta a peça nasceu
    // ═══════════════════════════════════════════════════════════════
    // O Gossip recomendou (a): peça multicanal e pauta têm ciclos de vida
    // diferentes, e "BF26-D1" é claramente peça, não pauta. Concordo. Isto é
    // ADITIVO: não funde nada, não move a peça de lugar. Se o Daniel preferir
    // o caminho (b), basta desfazer a relação.
    const pieces = col('content_pieces')
    if (pieces) {
      addRel(pieces, 'brief', idDe('briefs'), 1)
      app.save(pieces)
    }

    // ═══════════════════════════════════════════════════════════════
    // VERIFICAÇÃO — cada campo pedido tem de existir no fim
    // ═══════════════════════════════════════════════════════════════
    const esperado = {
      assets: [
        'meta_description',
        'author_key',
        'piece',
        'country_code',
        'city_slug',
        'skill',
        'prompt_version',
      ],
      variants: [
        'meta_description',
        'proposed_slug',
        'translation_tool',
        'reviewed_by',
        'reading_time',
        'tags',
      ],
      media: [
        'slot',
        'sort_order',
        'photographer',
        'license_ref',
        'source_url',
        'hash',
        'width',
        'height',
        'license',
      ],
      briefs: ['pillar', 'locale', 'window_start', 'window_end', 'due_at', 'priority', 'keywords'],
      seo_audits: ['variant', 'issues', 'run_at'],
      publications: ['variant', 'locale', 'core_article_id', 'core_url'],
      content_pieces: ['brief'],
      core_readiness: ['valid_blocks_ok', 'blockers', 'executed_at'],
    }

    for (const nome in esperado) {
      let c = null
      try {
        c = app.findCollectionByNameOrId(nome)
      } catch (e) {
        problemas.push(nome + ' ilegivel no fim')
        continue
      }
      for (const campo of esperado[nome]) {
        if (!c.fields.getByName(campo)) {
          problemas.push(nome + '.' + campo + ' NAO FOI CRIADO')
        }
      }
    }

    // o meta_description tem de ter o limite de 160 (é o do Core)
    let a2 = null
    try {
      a2 = app.findCollectionByNameOrId('assets')
      const m = a2.fields.getByName('meta_description')
      if (m && m.type() === 'text' && m.max !== 160) {
        problemas.push('assets.meta_description com max=' + m.max + ' (esperava 160)')
      }
    } catch (e) {
      problemas.push('assets ilegivel para conferir max')
    }

    // a licença de media tem de ser o conjunto do Core
    try {
      const m2 = app.findCollectionByNameOrId('media')
      const lic = m2.fields.getByName('license')
      if (lic) {
        const valores = lic.values
        const esperados = ['CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'copyright']
        if (!valores || valores.length !== esperados.length) {
          problemas.push('media.license nao tem os 5 valores do Core: ' + JSON.stringify(valores))
        }
      }
    } catch (e) {
      problemas.push('media ilegivel para conferir license')
    }

    // as publicações existentes não podem se perder
    let totalPubs = -1
    try {
      totalPubs = app.findRecordsByFilter('publications', '', '', 200, 0).length
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (totalPubs !== 3) {
      problemas.push('publications tem ' + totalPubs + ', esperava 3')
    }

    if (problemas.length) {
      throw new Error('[0074] ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
