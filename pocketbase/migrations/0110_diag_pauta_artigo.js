// 0110_diag_pauta_artigo.js
//
// Conta de diagnóstico temporária para testar criação real de briefs e assets
// por HTTP. Removida na 0111, na mesma entrega.
//
// ⚠ NÃO usar `throw` para relatar aqui: migração que lança erro tem a
// transação DESFEITA — a conta não existe depois. `throw` serve para relatar
// leitura, não para gravar. Aqui só console.log.

migrate(
  (app) => {
    const email = 'diag.pauta@figaro.invalid'
    const senha = 'DiagPauta2026!'
    const users = app.findCollectionByNameOrId('users')

    let antigas = []
    try {
      antigas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      antigas = []
    }
    for (const u of antigas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag pauta (apagar)')
    app.save(conta)

    // uma categoria de folha, para testar a relação dos 711 nós
    let catId = ''
    try {
      const cats = app.findRecordsByFilter('categories', '', '', 1, 0)
      if (cats.length) catId = cats[0].id
    } catch (e) {
      catId = ''
    }

    console.log('[0110] conta criada | categoria de teste: ' + catId)
  },
  (app) => {},
)
