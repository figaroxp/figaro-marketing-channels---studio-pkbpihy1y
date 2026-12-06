// 0075_diag_blocos_core.js
//
// Conta de diagnóstico — criada aqui, removida na 0076, na MESMA leva.
// Testa o hook contra os 6 tipos reais do Core e contra os erros que o
// Figaro Gossip avisou que existem.

migrate(
  (app) => {
    const email = 'diag.blocos@figaro.invalid'
    const senha = 'DiagBlocos2026!'
    const users = app.findCollectionByNameOrId('users')

    let existente = []
    try {
      existente = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existente = []
    }
    for (const u of existente) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'diag blocos (apagar)')
    app.save(r)

    const conf = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    if (conf.length !== 1) throw new Error('[0075] conta nao criada')
  },
  (app) => {},
)
