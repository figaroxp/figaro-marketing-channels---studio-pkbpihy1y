// 0055_remove_diag_conta.js
//
// Remove a conta de serviço usada para inspecionar a tela no navegador e
// confirmar, no DOM, que:
//   · a coluna voltou a se chamar "Categoria";
//   · o Pilar AEC mostra "D — Oportunidades selecionadas" (gravado
//     'opportunities' no banco);
//   · os botões de canal mostram "PT · WhatsApp", "EN · WhatsApp" etc.
// Conferido no navegador logado, não só no build. Conta encerrada.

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
