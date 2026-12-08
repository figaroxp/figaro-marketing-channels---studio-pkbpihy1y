// 0108_fecha_diag_gossip.js
//
// Fecha o diagnóstico da auditoria do Gossip: apaga a conta temporária, os 2
// registros de teste que ficaram em `media_consents` (a API devolve 404 por
// rule de dono — por migração passa) e confere o estado final.

migrate(
  (app) => {
    const problemas = []

    // ── conta de diagnóstico ───────────────────────────────────────────
    const email = 'diag.gossip@figaro.invalid'
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('a conta AINDA existe')

    // ── os 2 registros de teste em media_consents ──────────────────────
    // A API devolve 404 (updateRule = owner ou admin, e owner está vazio).
    // Por migração passa: aqui não há rule.
    const ids = ['tq9n6au8don3pxy', 'dxnsmy23wyki3cn']
    let apagados = 0
    for (const id of ids) {
      try {
        const rec = app.findRecordById('media_consents', id)
        app.delete(rec)
        apagados++
      } catch (e) {
        console.log('[0108] ' + id + ' nao existe mais ou falhou: ' + e)
      }
    }

    let consents = -1
    try {
      consents = app.findRecordsByFilter('media_consents', '', '', 200, 0).length
    } catch (e) {
      problemas.push('media_consents ilegivel: ' + e)
    }
    if (consents !== 0) problemas.push('media_consents tem ' + consents + ', esperava 0')

    // ── as correções da 0107 continuam de pé ───────────────────────────
    const variants = app.findCollectionByNameOrId('variants')
    if (!variants.fields.getByName('revision')) problemas.push('variants.revision sumiu')
    if (!variants.fields.getByName('review_note')) problemas.push('variants.review_note sumiu')

    const briefs = app.findCollectionByNameOrId('briefs')
    const cr = briefs.fields.getByName('category_refs')
    if (!cr) problemas.push('briefs.category_refs sumiu')
    else if (cr.type() !== 'relation') problemas.push('briefs.category_refs nao e relacao')

    const core = app.findCollectionByNameOrId('core_readiness')
    if (!core.fields.getByName('variant')) problemas.push('core_readiness.variant sumiu')

    // ── o estado de produção ───────────────────────────────────────────
    const esperadas = {
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
      categories: 711,
      glossary: 42,
      image_surface_specs: 42,
      sources: 1,
      assets: 0,
      variants: 0,
      media: 0,
      briefs: 0,
      seo_audits: 0,
      core_readiness: 0,
    }
    const contagens = {}
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 1000, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      contagens[nome] = n
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0108] ' + problemas.join(' | '))

    console.log(
      '[0108] ok — conta removida, ' +
        apagados +
        ' registros de teste de media_consents apagados | ' +
        JSON.stringify(contagens),
    )
  },
  (app) => {},
)
