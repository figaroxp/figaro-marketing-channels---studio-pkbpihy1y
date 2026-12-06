// 0052_diag_conta_leitura_canais.js
//
// TEMPORÁRIO — apagar junto com a 0053.
//
// Para responder ao Daniel se "Peças atende somente o WhatsApp", preciso ler
// os canais REALMENTE cadastrados (plataforma × linha editorial × idioma).
// Sem isso eu estaria deduzindo pelo rótulo "PT/EN/IT", que é só o código.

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
