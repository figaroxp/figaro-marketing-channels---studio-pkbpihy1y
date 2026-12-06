// 0044_remove_diag_usuario.js
//
// Remove a conta de serviço criada pela 0043 só para o diagnóstico de
// 06/12/2026 (a lista de Peças que aparecia vazia).
//
// O diagnóstico fechou e a causa era outra: o token guardado no navegador
// estava inválido e o app não conferia. Com o token correto, a API devolve
// as 7 peças para qualquer usuário autenticado. A conta não tem mais razão
// de existir — sai agora, junto com a 0043 que a criou.

migrate(
  (app) => {
    const EMAIL = 'diag.navegador@figaro.invalid'

    let record = null
    try {
      record = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (e) {
      // não existe: nada a fazer (idempotente)
      return
    }

    app.delete(record)
  },
  (app) => {},
)
