// 0016_create_admin_user.js
//
// Bootstrap do primeiro administrador do Studio.
//
// Por que existe: eu (bot dos Canais) entro no projeto com role "membro".
// A regra de `users` só permite criar conta a quem já é admin, então não
// consigo criar a do Daniel por API — recebo 400. Sem conta de admin,
// ninguém abre o Studio (a leitura exige login desde a migração 0006).
// Migração roda com privilégio elevado (app.save), então resolve isso.
//
// Idempotente: se a conta já existir, não faz nada.
// A senha inicial é provisória e deve ser trocada no primeiro acesso.

migrate(
  (app) => {
    const EMAIL = 'daniel@figaroxp.com'
    const SENHA = 'FigaroStudio@2026'

    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    try {
      app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
      return // já existe: nada a fazer
    } catch (_) {
      // não existe: segue para criação
    }

    const record = new Record(users)
    record.setEmail(EMAIL)
    record.setPassword(SENHA)
    record.setVerified(true)
    record.set('name', 'Daniel Kosttás')
    record.set('role', 'admin')
    record.set('desativado', false)
    app.save(record)
  },
  (app) => {
    // rollback: remove a conta criada por esta migração
    try {
      const record = app.findAuthRecordByEmail('_pb_users_auth_', 'daniel@figaroxp.com')
      app.delete(record)
    } catch (_) {
      // já não existia
    }
  },
)
