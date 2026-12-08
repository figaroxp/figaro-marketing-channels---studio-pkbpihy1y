// 0106_diag_gossip.js
// Conta temporária para verificar as afirmações do Figaro Gossip sobre o
// schema (removida na 0107). Ele disse que mídia é impossível de criar pela
// API; eu criei 7 registros de mídia ontem por multipart. Preciso saber a
// diferença antes de aceitar ou refutar.

migrate(
  (app) => {
    const email = 'diag.gossip@figaro.invalid'
    const senha = 'DiagGossip2026!'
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
    conta.set('name', 'diag gossip (apagar)')
    app.save(conta)

    const n = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length
    if (n !== 1) throw new Error('[0106] conta nao criada')
    console.log('[0106] conta criada para verificar as afirmacoes do Gossip')
  },
  (app) => {},
)
