// 0045_diag_verificacao_final.js
//
// TEMPORÁRIO — REMOVER (junto com a 0046) assim que o teste fechar.
//
// Repõe a conta de serviço do diagnóstico por mais alguns minutos, agora para
// a verificação FINAL: com a 0.0.91 publicada, abrir a tela de Peças num
// navegador limpo, logado, e confirmar que a lista mostra os 7 registros e
// que a sessão é validada contra o servidor.
//
// A 0044 apagou esta conta antes de eu conseguir essa confirmação; esta
// migração recria exatamente a mesma, e a 0046 apaga de novo ao final.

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
