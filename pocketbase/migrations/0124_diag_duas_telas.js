// 0124_diag_duas_telas.js
// Conta temporária para abrir Traduções e Prontidão Core e ver o que quebrou,
// em vez de adivinhar pelo schema. Removida na 0125, na mesma entrega.

migrate(
  (app) => {
    const email = 'diag.duas@figaro.invalid'
    const senha = 'DiagDuas!2026'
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
    conta.set('name', 'diag duas telas (apagar)')
    app.save(conta)

    console.log('[0124] conta criada')
  },
  (app) => {},
)
