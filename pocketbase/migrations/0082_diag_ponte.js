// 0082_diag_ponte.js
// Conta temporária (removida na 0083) para medir o estado REAL da ponte:
// sync_pending e synced_at de cada publicação. É a única forma de saber se o
// hook já tentou enviar e o que voltou.

migrate(
  (app) => {
    const email = 'diag.ponte@figaro.invalid'
    const senha = 'DiagPonte2026!'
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
    r.set('name', 'diag ponte (apagar)')
    app.save(r)

    if (app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length !== 1) {
      throw new Error('[0082] conta nao criada')
    }
  },
  (app) => {},
)
