// 0054_diag_conta_verificacao_ui.js
//
// TEMPORÁRIO — apagar junto com a 0055.
//
// A 0.0.103 mudou o rótulo do enum e o rótulo do canal na tela. Build verde
// não prova que a tela mostra certo: o erro da versão anterior passou pelo
// build e nunca apareceu no formulário. Preciso abrir a tela logado e LER o
// que está escrito no Select do Pilar AEC e nos botões de canal.

migrate(
  (app) => {
    const EMAIL = 'diag.navegador@figaro.invalid'
    const SENHA = 'DiagNavegador#2026x'

    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    let record = null
    try {
      record = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (e) {
      record = null
    }

    if (!record) {
      record = new Record(users)
      record.setEmail(EMAIL)
    }

    record.setPassword(SENHA)
    record.setVerified(true)
    record.set('name', 'Diagnóstico (temporário)')
    record.set('role', 'membro')
    record.set('desativado', false)
    app.save(record)
  },
  (app) => {},
)
