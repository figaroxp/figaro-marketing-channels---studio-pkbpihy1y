// 0080_diag_cta_key.js
// Conta temporária (removida na 0081) para provar que o bloco cta aceita
// cta_key e continua recusando o bloco vazio.

migrate(
  (app) => {
    const email = 'diag.cta@figaro.invalid'
    const senha = 'DiagCta2026!'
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
    r.set('name', 'diag cta (apagar)')
    app.save(r)

    if (app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length !== 1) {
      throw new Error('[0080] conta nao criada')
    }
  },
  (app) => {},
)
