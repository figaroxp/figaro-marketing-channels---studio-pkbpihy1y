// 0117_diag_catalogos_ligados.js
// Conta temporária para provar por HTTP que formato e link ligam na peça, e
// que a categoria deixou de ser obrigatória. Removida na 0118.

migrate(
  (app) => {
    const email = 'diag.cat@figaro.invalid'
    const senha = 'DiagCat2026!'
    const users = app.findCollectionByNameOrId('users')

    let antigas = []
    try {
      antigas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      antigas = []
    }
    for (const u of antigas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag cat (apagar)')
    app.save(conta)

    console.log('[0117] conta criada')
  },
  (app) => {},
)
