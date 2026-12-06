// 0053_remove_diag_conta.js
//
// Remove a conta de serviço usada só para ler os canais cadastrados e
// responder se Peças atende apenas o WhatsApp. Leitura feita:
//   · 4 canais, TODOS platform=WhatsApp (PT, EN, IT, MEDNESP);
//   · as 7 peças estão com 0 canais previstos marcados.
// Conta encerrada.

migrate(
  (app) => {
    try {
      const diag = app.findAuthRecordByEmail('_pb_users_auth_', 'diag.navegador@figaro.invalid')
      app.delete(diag)
    } catch (e) {
      return
    }
  },
  (app) => {},
)
