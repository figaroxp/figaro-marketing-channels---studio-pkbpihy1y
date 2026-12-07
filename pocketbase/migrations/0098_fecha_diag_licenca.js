// 0098_fecha_diag_licenca.js
//
// Fecha o diagnóstico da licença: apaga a conta temporária e confirma que o
// espelho do Core ficou de pé e que nada mais mudou.

migrate(
  (app) => {
    const problemas = []

    // ── apaga a conta de diagnóstico ───────────────────────────────────
    const email = 'diag.licenca@figaro.invalid'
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

    // ── o espelho do Core ──────────────────────────────────────────────
    const media = app.findCollectionByNameOrId('media')

    const lic = media.fields.getByName('license_type')
    if (!lic) {
      problemas.push('license_type ausente')
    } else {
      if (lic.type() !== 'select') problemas.push('license_type tipo=' + lic.type())
      if (!lic.required) problemas.push('license_type nao e obrigatorio')
      const core = ['copyright', 'CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'guest_consent']
      if (!lic.values || lic.values.length !== 6) {
        problemas.push('license_type com ' + (lic.values ? lic.values.length : 0) + ' valores')
      }
      for (const v of core) {
        if (!lic.values || lic.values.indexOf(v) < 0) problemas.push('falta ' + v)
      }
      for (const v of ['licensed', 'press_kit', 'courtesy']) {
        if (lic.values && lic.values.indexOf(v) >= 0)
          problemas.push('inventado ' + v + ' ainda existe')
      }
    }

    const kind = media.fields.getByName('kind')
    if (!kind) {
      problemas.push('kind ausente')
    } else {
      const tipos = ['image', 'video', 'document', 'audio', 'embed']
      if (!kind.values || kind.values.length !== 5) {
        problemas.push('kind com ' + (kind.values ? kind.values.length : 0) + ' valores')
      }
      for (const t of tipos) {
        if (!kind.values || kind.values.indexOf(t) < 0) problemas.push('kind falta ' + t)
      }
      if (kind.values && kind.values.indexOf('photo') >= 0) problemas.push('kind ainda tem photo')
    }

    const crs = media.fields.getByName('consent_review_status')
    if (!crs || !crs.values || crs.values.length !== 4) {
      problemas.push('consent_review_status com ' + (crs && crs.values ? crs.values.length : 0))
    }

    // os campos que vieram do Core
    const devem = [
      'attribution',
      'disclaimer',
      'original_url',
      'embed_url',
      'is_cover',
      'consent_at',
      'consent_expires_at',
      'consent_review_status',
    ]
    const faltam = []
    for (const n of devem) if (!media.fields.getByName(n)) faltam.push(n)
    if (faltam.length) problemas.push('FALTAM: ' + faltam.join(','))

    // ── nada mais mudou ────────────────────────────────────────────────
    const esperadas = {
      media: 0,
      assets: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
    }
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0098] ' + problemas.join(' | '))

    console.log(
      '[0098] ok — media espelha o Core: ' +
        media.fields.length +
        ' campos, ' +
        'license_type 6 valores, kind 5 tipos, 0 midias de teste',
    )
  },
  (app) => {},
)
