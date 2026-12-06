// 0051_remove_diag_conta.js
//
// Remove a conta de serviço usada para verificar (na API autenticada) que os
// pilares restaurados pela 0049 estão dentro do enum. Verificado e encerrado.
//
// Idempotente: se a conta já não existir, não faz nada.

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
