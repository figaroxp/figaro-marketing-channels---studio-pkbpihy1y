// 0113_diag_tela_banco.js
// Conta temporária para testar o payload EXATO que a tela envia.
// Removida na 0114. Sem throw (desfaria a criação da conta).

migrate(
  (app) => {
    const email = 'diag.tela@figaro.invalid'
    const senha = 'DiagTela2026!'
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
    conta.set('name', 'diag tela (apagar)')
    app.save(conta)

    console.log('[0113] conta criada')
  },
  (app) => {},
)
