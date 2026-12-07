// 0097_diag_licenca.js
// Conta temporária para provar pela API que license_type e kind têm os
// valores do Core e recusam o resto. Removida na 0098.

migrate(
  (app) => {
    const problemas = []
    const users = app.findCollectionByNameOrId('users')

    // ── conta ──────────────────────────────────────────────────────────
    const email = 'diag.licenca@figaro.invalid'
    const senha = 'DiagLicenca2026!'
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    for (const u of contas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag licenca (apagar)')
    app.save(conta)

    // ── confere o enum pela coleção ────────────────────────────────────
    const media = app.findCollectionByNameOrId('media')
    const lic = media.fields.getByName('license_type')
    const kind = media.fields.getByName('kind')

    const ESPERADO_LIC = [
      'copyright',
      'CC_BY',
      'CC_BY_SA',
      'CC0',
      'figaro_commercial',
      'guest_consent',
    ]
    const ESPERADO_TIPO = ['image', 'video', 'document', 'audio', 'embed']

    if (!lic || !kind) {
      problemas.push('license_type ou kind ausente')
    } else {
      for (const v of ESPERADO_LIC) {
        if (lic.values.indexOf(v) < 0) problemas.push('license_type sem ' + v)
      }
      for (const v of ['licensed', 'press_kit', 'courtesy']) {
        if (lic.values.indexOf(v) >= 0) problemas.push('license_type ainda tem ' + v)
      }
      for (const v of ESPERADO_TIPO) {
        if (kind.values.indexOf(v) < 0) problemas.push('kind sem ' + v)
      }
      if (kind.values.indexOf('photo') >= 0) problemas.push('kind ainda tem photo')
    }

    if (problemas.length) throw new Error('[0097] ' + problemas.join(' | '))
    console.log('[0097] conta de teste criada; enum confere')
  },
  (app) => {},
)
