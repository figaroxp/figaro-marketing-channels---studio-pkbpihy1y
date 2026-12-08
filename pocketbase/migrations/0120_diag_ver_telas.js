// 0120_diag_ver_telas.js
// Conta temporária para ABRIR as telas logado e conferir com os olhos —
// build verde já escondeu tela morta antes (0.0.75). Removida na 0121.

migrate(
  (app) => {
    const email = 'diag.telas2@figaro.invalid'
    const senha = 'DiagTelas2!2026'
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
    conta.set('name', 'diag telas (apagar)')
    app.save(conta)

    console.log('[0120] conta criada')
  },
  (app) => {},
)
