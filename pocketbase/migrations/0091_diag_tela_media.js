// 0091_diag_tela_media.js
// Sonda: a tela de Mídias (studio-schema.ts) usa nomes de campo que existem?
// Conta temporária, apagada na 0092.

migrate(
  (app) => {
    const email = 'diag.media@figaro.invalid'
    const senha = 'DiagMedia2026!'
    const users = app.findCollectionByNameOrId('users')

    let existentes = []
    try {
      existentes = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existentes = []
    }
    for (const u of existentes) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'diag media (apagar)')
    app.save(r)

    // relata os campos que a TELA usa contra os que a COLEÇÃO tem
    const media = app.findCollectionByNameOrId('media')
    const naColecao = []
    for (const f of media.fields) naColecao.push(f.name)

    const usadosPelaTela = [
      'asset',
      'publication',
      'channel',
      'url',
      'slot',
      'sort_order',
      'media_type',
      'license',
      'photographer',
      'credit',
      'license_ref',
      'source_url',
      'hash',
      'width',
      'height',
      'ai_generated',
      'ai_tool',
      'alt',
      'caption',
      'categories',
    ]

    const faltando = []
    for (const nome of usadosPelaTela) {
      if (naColecao.indexOf(nome) === -1) faltando.push(nome)
    }

    throw new Error(
      '[0091] TELA USA CAMPOS INEXISTENTES: ' +
        (faltando.join(', ') || 'nenhum') +
        ' || TOTAL colecao media: ' +
        naColecao.length +
        ' || CAMPOS: ' +
        naColecao.join(','),
    )
  },
  (app) => {},
)
