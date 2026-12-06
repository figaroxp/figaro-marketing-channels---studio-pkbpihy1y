// 0066_diag_revisao.js
//
// Conta de diagnóstico TEMPORÁRIA para abrir o painel de revisão logado e
// conferir com os próprios olhos o que o Daniel pediu em 06/12:
//   1. o conteúdo aparece no painel (e a tela DIZ quando está vazio);
//   2. o botão "Não aprovar" existe e exige motivo;
//   3. o passo a passo do canal aparece;
//   4. a hora sugerida aparece junto do dia;
//   5. o realizado tem sua própria ação.
//
// A 0067 remove esta conta na MESMA entrega (regra de 06/12).

migrate(
  (app) => {
    const email = 'diag.revisao@figaro.invalid'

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
      r.set('name', 'Diagnostico Revisao')
      r.set('role', 'membro')
      r.set('verified', true)
      r.setPassword('DiagRev#2026x')
      app.save(r)
    }

    const conta = app.findAuthRecordByEmail('users', email)
    if (!conta) {
      throw new Error('[0066] conta de diagnostico nao foi criada')
    }
  },
  (app) => {
    try {
      const conta = app.findAuthRecordByEmail('users', 'diag.revisao@figaro.invalid')
      if (conta) app.delete(conta)
    } catch (e) {
      // já não existe
    }
  },
)
