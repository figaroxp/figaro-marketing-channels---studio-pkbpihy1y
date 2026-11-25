// Acesso por convite: perfis (admin/membro), desativação de acesso e regras da
// coleção de usuários. Só acrescenta campos e troca regras — nada é apagado.
// Campo "desativado" vazio = acesso ativo, então não precisa de backfill.
// Conta do responsável vira admin (idempotente). Conteúdo (12 coleções) não muda.
const CONTA_ADMIN = 'daniel@figaroxp.com'

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    if (!users.fields.getByName('role')) {
      users.fields.add(new SelectField({ name: 'role', values: ['admin', 'membro'], maxSelect: 1 }))
    }
    if (!users.fields.getByName('desativado')) {
      users.fields.add(new BoolField({ name: 'desativado' }))
    }

    const adminLogado = "@request.auth.id != '' && @request.auth.role = 'admin'"
    users.listRule = 'id = @request.auth.id || (' + adminLogado + ')'
    users.viewRule = 'id = @request.auth.id || (' + adminLogado + ')'
    users.createRule = adminLogado
    users.updateRule =
      '(' +
      adminLogado +
      ') || (id = @request.auth.id && @request.body.role:changed = false && @request.body.desativado:changed = false)'
    users.deleteRule = adminLogado
    app.save(users)

    let admin = null
    try {
      admin = app.findAuthRecordByEmail('_pb_users_auth_', CONTA_ADMIN)
    } catch (_) {}
    if (admin && admin.getString('role') !== 'admin') {
      admin.set('role', 'admin')
      app.save(admin)
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('role')) users.fields.removeByName('role')
    if (users.fields.getByName('desativado')) users.fields.removeByName('desativado')
    users.listRule = 'id = @request.auth.id'
    users.viewRule = 'id = @request.auth.id'
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id'
    app.save(users)
  },
)
