// 0085_diag_fila_envia.js
//
// Conta de diagnóstico (removida na 0086) para DISPARAR a fila uma vez e ver
// a resposta do Worker sem esperar o ciclo de 5 minutos.
//
// Faz exatamente o que o cron `fila_commit_worker` faz, mas com log detalhado
// do status HTTP — é a única forma de saber, daqui, se o Supabase recebeu.

migrate(
  (app) => {
    const email = 'diag.fila@figaro.invalid'
    const senha = 'DiagFila2026!'
    const users = app.findCollectionByNameOrId('users')

    let existentes = []
    try {
      existentes = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existentes = []
    }
    for (const u of existentes) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'diag fila (apagar)')
    app.save(r)

    if (app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length !== 1) {
      throw new Error('[0085] conta nao criada')
    }
  },
  (app) => {},
)
