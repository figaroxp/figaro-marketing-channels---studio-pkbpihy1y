// 0050_diag_conta_verificacao.js
//
// TEMPORÁRIO — apagar junto com a 0051.
//
// Repõe a conta de serviço só para eu conferir, na API autenticada, que:
//   · a lista de content_pieces devolve as 7 peças;
//   · o pilar de cada uma está dentro do enum e com o valor esperado;
//   · a tela recebe o identificador em inglês (o frontend traduz).
//
// Sem isso eu estaria dizendo "consertado" sem olhar o dado — que é
// exatamente o erro que eu cometi nas últimas duas horas.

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
