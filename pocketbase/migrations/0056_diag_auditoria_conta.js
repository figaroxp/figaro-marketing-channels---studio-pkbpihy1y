// 0056_diag_auditoria_conta.js
//
// TEMPORÁRIO — apagar junto com a 0057.
//
// A auditoria de Frankenstein/gaps encontrou dois suspeitos que só a API
// confirma:
//   1) `offers` NÃO tem campo `title`, mas a tela de Ofertas exige título
//      (campoTitulo: 'title', campo obrigatório). Se for isso, criar oferta
//      pela tela falha com validation_invalid_value.
//   2) `glossary` NÃO tem campo `owner`, mas o hook autoria_responsavel.pb.js
//      está com `glossary` na lista e faz e.record.set('owner', ...) — setar
//      campo inexistente pode estourar a criação do termo.
//
// Cria a conta de serviço para eu testar os dois na API autenticada.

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
