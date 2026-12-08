// 0122_diag_captura_criacao.js
// Conta temporária para capturar a requisição que a tela dispara ao criar
// matéria. Removida na 0123, na mesma entrega.

migrate(
  (app) => {
    const email = 'diag.captura@figaro.invalid'
    const senha = 'DiagCaptura!2026'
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
    conta.set('name', 'diag captura (apagar)')
    app.save(conta)

    console.log('[0122] conta criada')
  },
  (app) => {},
)
