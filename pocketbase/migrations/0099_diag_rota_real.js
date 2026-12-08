// 0099_diag_rota_real.js
// Conta temporária para o teste ponta a ponta da rota de mídia (removida na 0100).

migrate(
  (app) => {
    const email = 'diag.rota.real@figaro.invalid'
    const senha = 'DiagRotaReal2026!'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    for (const u of contas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag rota real (apagar)')
    app.save(conta)

    const n = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length
    if (n !== 1) throw new Error('[0099] conta nao criada')
    console.log('[0099] conta de teste criada')
  },
  (app) => {},
)
