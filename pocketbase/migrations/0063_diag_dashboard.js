// 0063_diag_dashboard.js
//
// Conta de diagnóstico TEMPORÁRIA — criada só para eu abrir o Dashboard
// logado no navegador e conferir com os próprios olhos que os cards de
// aprovação aparecem, que a linha tem scroll lateral e que o "Abrir" cai no
// registro certo. Build verde não prova que a tela abre.
//
// REGRA (06/12/2026): toda migração que cria conta de diagnóstico tem a
// remoção na MESMA entrega. A 0064 apaga esta conta.

migrate(
  (app) => {
    const email = 'diag.dashboard@figaro.invalid'

    // idempotente: se já existe, não duplica
    let existente = null
    try {
      existente = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      existente = null
    }

    if (!existente) {
      const usuarios = app.findCollectionByNameOrId('users')
      const r = new Record(usuarios)
      r.set('email', email)
      r.set('name', 'Diagnostico Dashboard')
      r.set('role', 'membro')
      r.set('verified', true)
      r.setPassword('DiagDash#2026x')
      app.save(r)
    }

    // confere que a conta existe e que o perfil é aceito
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      throw new Error('[0063] conta de diagnostico nao foi criada: ' + e)
    }
    if (!conta) {
      throw new Error('[0063] conta de diagnostico nao encontrada depois do save')
    }
  },
  (app) => {
    try {
      const conta = app.findAuthRecordByEmail('users', 'diag.dashboard@figaro.invalid')
      if (conta) app.delete(conta)
    } catch (e) {
      // já não existe
    }
  },
)
