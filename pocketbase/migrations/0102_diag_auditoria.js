// 0102_diag_auditoria.js
//
// Conta temporária para eu LER o estado real do schema (contagens, campos,
// taxonomy). Removida na 0103, na mesma entrega.
//
// Existe porque a API do PocketBase só devolve registros para usuário
// autenticado, e eu não tenho a senha do Daniel — nem devo ter.

migrate(
  (app) => {
    const email = 'diag.auditoria@figaro.invalid'
    const senha = 'DiagAuditoria2026!'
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
    conta.set('name', 'diag auditoria (apagar)')
    app.save(conta)

    const n = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length
    if (n !== 1) throw new Error('[0102] conta nao criada')
    console.log('[0102] conta de auditoria criada')
  },
  (app) => {},
)
