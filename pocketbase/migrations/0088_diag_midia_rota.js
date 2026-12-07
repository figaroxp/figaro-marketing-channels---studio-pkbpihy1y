// 0088_diag_midia_rota.js
// Conta temporária para testar a rota de mídia (removida na 0089).

migrate(
  (app) => {
    const email = 'diag.rota@figaro.invalid'
    const senha = 'DiagRota2026!'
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
    r.set('name', 'diag rota (apagar)')
    app.save(r)

    if (app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length !== 1) {
      throw new Error('[0088] conta nao criada')
    }
  },
  (app) => {},
)
