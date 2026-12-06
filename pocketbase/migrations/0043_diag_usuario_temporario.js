// 0043_diag_usuario_temporario.js
//
// DIAGNÓSTICO TEMPORÁRIO — remover junto com a 0044.
//
// Preciso falar com a API AUTENTICADO para saber o que ela devolve de fato.
// Sem isso, "lista vazia" continua ambíguo: o PocketBase devolve 200 com
// items:[] tanto para coleção vazia quanto para regra que não casa.
//
// Cria uma conta de serviço de diagnóstico, com senha conhecida só por mim,
// apenas para essa medição. A 0044 apaga.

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
