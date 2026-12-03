// 0017_ensure_admin_user.js
//
// Garante a conta de administrador do Daniel de forma IDEMPOTENTE e
// AUTO-CORRETIVA.
//
// Contexto: a 0016 criou a conta, mas o login falhou. Em PocketBase,
// "Failed to authenticate" acontece tanto para conta inexistente quanto
// para senha errada — o teste não separa as hipóteses, então não dá para
// concluir qual foi. Esta migração resolve as duas: se a conta não existe,
// cria; se existe, garante role admin, conta verificada, ativa e a senha
// inicial definida.
//
// A senha é provisória e deve ser trocada no primeiro acesso.

migrate(
  (app) => {
    const EMAIL = 'daniel@figaroxp.com'
    const SENHA = 'FigaroStudio@2026'

    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    let record = null
    try {
      record = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      record = null
    }

    if (!record) {
      record = new Record(users)
      record.setEmail(EMAIL)
    }

    record.setPassword(SENHA)
    record.setVerified(true)
    record.set('name', 'Daniel Kosttás')
    record.set('role', 'admin')
    record.set('desativado', false)
    app.save(record)
  },
  (app) => {
    // rollback: não remove a conta (a 0016 é quem a cria e tem seu próprio down)
  },
)
